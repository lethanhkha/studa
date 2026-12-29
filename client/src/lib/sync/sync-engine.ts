import type { SyncPullResponse, SyncPushResponse, SyncStatus } from "@studa/shared";
import { ApiClientError, apiFetch } from "../api/client";
import { studaDb } from "../db/studa-db";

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
        if (records.semesters.length > 0) await studaDb.semesters.bulkPut(records.semesters);
        if (records.subjects.length > 0) await studaDb.subjects.bulkPut(records.subjects);
        if (records.chapters.length > 0) await studaDb.chapters.bulkPut(records.chapters);
        if (records.notes.length > 0) await studaDb.notes.bulkPut(records.notes);
        if (records.tags.length > 0) await studaDb.tags.bulkPut(records.tags);
        if (records.noteTags.length > 0) await studaDb.noteTags.bulkPut(records.noteTags);
        if (records.attachments.length > 0) await studaDb.attachments.bulkPut(records.attachments);
        if (records.reminders.length > 0) await studaDb.reminders.bulkPut(records.reminders);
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
