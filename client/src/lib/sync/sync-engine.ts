import { isPurgedTimestamp, type SyncPullResponse, type SyncPushResponse, type SyncStatus } from "@studa/shared";
import { ApiClientError, apiFetch } from "../api/client";
import { studaDb } from "../db/studa-db";

function splitPurged<T extends { id: string; deletedAt: string | null }>(
  rows: T[],
): { toPut: T[]; toDeleteIds: string[] } {
  const toPut: T[] = [];
  const toDeleteIds: string[] = [];
  for (const row of rows) {
    if (isPurgedTimestamp(row.deletedAt)) {
      toDeleteIds.push(row.id);
    } else {
      toPut.push(row);
    }
  }
  return { toPut, toDeleteIds };
}

export interface SyncCycleResult {
  status: SyncStatus;
  pushedCount: number;
  pulledCount: number;
  conflictsCount: number;
  authRequired: boolean;
  lastSyncedAt: string | null;
  error: string | null;
}

export interface RunSyncOptions {
  fetcher?: typeof apiFetch;
  isOnline?: boolean;
}

const CURSOR_KEY = "sync_cursor";
const LAST_SYNCED_KEY = "last_synced_at";

export async function runSyncCycle(options: RunSyncOptions = {}): Promise<SyncCycleResult> {
  const fetcher = options.fetcher ?? apiFetch;
  const online =
    options.isOnline ?? (typeof navigator !== "undefined" ? navigator.onLine : true);

  if (!online) {
    return {
      status: "offline",
      pushedCount: 0,
      pulledCount: 0,
      conflictsCount: 0,
      authRequired: false,
      lastSyncedAt: (await studaDb.appMeta.get(LAST_SYNCED_KEY))?.value ?? null,
      error: null,
    };
  }

  let pushedCount = 0;
  let pulledCount = 0;
  let conflictsCount = 0;

  try {
    const outboxItems = await studaDb.syncOutbox.orderBy("opId").toArray();
    if (outboxItems.length > 0) {
      const pushBody = await fetcher<SyncPushResponse>("/api/v1/sync/push", {
        method: "POST",
        body: JSON.stringify({
          changes: outboxItems.map((item) => ({
            entity: item.entity,
            entityId: item.entityId,
            operation: item.operation,
            baseVersion: item.baseVersion,
            payload: item.payload,
          })),
        }),
      });

      const opIds = outboxItems
        .map((item) => item.opId)
        .filter((id): id is number => typeof id === "number");

      await studaDb.transaction("rw", studaDb.syncOutbox, studaDb.notes, async () => {
        if (opIds.length > 0) {
          await studaDb.syncOutbox.bulkDelete(opIds);
        }
        for (const conflict of pushBody.conflicts) {
          await studaDb.notes.put(conflict.winningNote);
          await studaDb.notes.put(conflict.conflictCopy);
        }
      });

      pushedCount = pushBody.appliedCount;
      conflictsCount = pushBody.conflicts.length;
    }

    const savedCursor = (await studaDb.appMeta.get(CURSOR_KEY))?.value ?? null;
    const pullUrl = savedCursor
      ? `/api/v1/sync/pull?cursor=${encodeURIComponent(savedCursor)}&limit=200`
      : "/api/v1/sync/pull?limit=200";
    const pullBody = await fetcher<SyncPullResponse>(pullUrl);

    const { records } = pullBody;
    pulledCount =
      records.semesters.length +
      records.subjects.length +
      records.chapters.length +
      records.notes.length +
      records.tags.length +
      records.noteTags.length +
      records.attachments.length +
      records.reminders.length;

    const syncedAt = new Date().toISOString();

    await studaDb.transaction(
      "rw",
      [
        studaDb.semesters,
        studaDb.subjects,
        studaDb.chapters,
        studaDb.notes,
        studaDb.tags,
        studaDb.noteTags,
        studaDb.attachments,
        studaDb.reminders,
        studaDb.appMeta,
      ],
      async () => {
        const semesters = splitPurged(records.semesters);
        if (semesters.toPut.length > 0) await studaDb.semesters.bulkPut(semesters.toPut);
        if (semesters.toDeleteIds.length > 0) await studaDb.semesters.bulkDelete(semesters.toDeleteIds);

        const subjects = splitPurged(records.subjects);
        if (subjects.toPut.length > 0) await studaDb.subjects.bulkPut(subjects.toPut);
        if (subjects.toDeleteIds.length > 0) await studaDb.subjects.bulkDelete(subjects.toDeleteIds);

        const chapters = splitPurged(records.chapters);
        if (chapters.toPut.length > 0) await studaDb.chapters.bulkPut(chapters.toPut);
        if (chapters.toDeleteIds.length > 0) await studaDb.chapters.bulkDelete(chapters.toDeleteIds);

        const notes = splitPurged(records.notes);
        if (notes.toPut.length > 0) await studaDb.notes.bulkPut(notes.toPut);
        if (notes.toDeleteIds.length > 0) await studaDb.notes.bulkDelete(notes.toDeleteIds);

        const tags = splitPurged(records.tags);
        if (tags.toPut.length > 0) await studaDb.tags.bulkPut(tags.toPut);
        if (tags.toDeleteIds.length > 0) await studaDb.tags.bulkDelete(tags.toDeleteIds);

        if (records.noteTags.length > 0) await studaDb.noteTags.bulkPut(records.noteTags);

        const attachments = splitPurged(records.attachments);
        if (attachments.toPut.length > 0) await studaDb.attachments.bulkPut(attachments.toPut);
        if (attachments.toDeleteIds.length > 0) await studaDb.attachments.bulkDelete(attachments.toDeleteIds);

        const reminders = splitPurged(records.reminders);
        if (reminders.toPut.length > 0) await studaDb.reminders.bulkPut(reminders.toPut);
        if (reminders.toDeleteIds.length > 0) await studaDb.reminders.bulkDelete(reminders.toDeleteIds);
        if (pullBody.nextCursor) {
          await studaDb.appMeta.put({ key: CURSOR_KEY, value: pullBody.nextCursor });
        }
        await studaDb.appMeta.put({ key: LAST_SYNCED_KEY, value: syncedAt });
      },
    );

    const activeConflicts = await studaDb.notes
      .filter((n) => n.isConflictCopy && !n.deletedAt)
      .count();

    return {
      status: activeConflicts > 0 ? "conflict" : "synced",
      pushedCount,
      pulledCount,
      conflictsCount,
      authRequired: false,
      lastSyncedAt: syncedAt,
      error: null,
    };
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 401) {
      return {
        status: "auth_required",
        pushedCount,
        pulledCount,
        conflictsCount,
        authRequired: true,
        lastSyncedAt: (await studaDb.appMeta.get(LAST_SYNCED_KEY))?.value ?? null,
        error: "Phiên đăng nhập đã hết hạn. Dữ liệu offline vẫn được giữ an toàn.",
      };
    }

    return {
      status: "offline",
      pushedCount,
      pulledCount,
      conflictsCount,
      authRequired: false,
      lastSyncedAt: (await studaDb.appMeta.get(LAST_SYNCED_KEY))?.value ?? null,
      error: error instanceof Error ? error.message : "Không thể đồng bộ lúc này.",
    };
  }
}
