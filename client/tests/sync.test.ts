import "fake-indexeddb/auto";
import { PURGED_SENTINEL_ISO, type SyncPullResponse, type SyncPushResponse } from "@studa/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiClientError } from "../src/lib/api/client";
import { studaDb } from "../src/lib/db/studa-db";
import {
  createSemester,
  createSubject,
  purgeEntityPermanently,
} from "../src/lib/repositories/hierarchy-repo";
import { createNote } from "../src/lib/repositories/note-repo";
import { runSyncCycle } from "../src/lib/sync/sync-engine";

function emptyPull(): SyncPullResponse {
  return {
    records: {
      semesters: [],
      subjects: [],
      chapters: [],
      notes: [],
      tags: [],
      noteTags: [],
      attachments: [],
      reminders: [],
    },
    nextCursor: "2026-12-29T10:00:00.000Z",
    hasMore: false,
  };
}

describe("S6 Client Sync Engine — TC-13 & TC-15", () => {
  beforeEach(async () => {
    await studaDb.delete();
    await studaDb.open();
  });

  it("TC-13: pushes queued outbox items, pulls remote notes, and clears outbox", async () => {
    const sem = await createSemester({ name: "HK1 2026-2027", isCurrent: true });
    const sub = await createSubject({ semesterId: sem.id, name: "CSDL" });
    await createNote({ subjectId: sub.id, title: "SQL Join" });
    await createNote({ subjectId: sub.id, title: "Chuẩn hóa BCNF" });

    expect(await studaDb.syncOutbox.count()).toBe(4);

    const remoteNoteId = crypto.randomUUID();
    const mockFetcher = vi.fn(async (path: string) => {
      if (path.startsWith("/api/v1/sync/push")) {
        return {
          appliedCount: 4,
          conflicts: [],
          serverTime: "2026-12-29T10:00:00.000Z",
        } satisfies SyncPushResponse;
      }
      return {
        ...emptyPull(),
        records: {
          ...emptyPull().records,
          notes: [
            {
              id: remoteNoteId,
              subjectId: sub.id,
              chapterId: null,
              title: "Ghi chú từ Android",
              contentJson: { type: "doc", content: [] },
              contentText: "Đồng bộ thành công",
              isPinned: false,
              isArchived: false,
              isConflictCopy: false,
              conflictSourceId: null,
              version: 1,
              createdAt: "2026-12-29T09:59:00.000Z",
              updatedAt: "2026-12-29T09:59:00.000Z",
              deletedAt: null,
            },
          ],
        },
      } satisfies SyncPullResponse;
    });

    const result = await runSyncCycle({
      fetcher: mockFetcher as unknown as typeof import("../src/lib/api/client").apiFetch,
      isOnline: true,
    });

    expect(result.status).toBe("synced");
    expect(result.pushedCount).toBe(4);
    expect(result.pulledCount).toBe(1);
    expect(await studaDb.syncOutbox.count()).toBe(0);
    expect((await studaDb.notes.get(remoteNoteId))?.title).toBe("Ghi chú từ Android");
    expect((await studaDb.appMeta.get("sync_cursor"))?.value).toBe("2026-12-29T10:00:00.000Z");
  });

  it("TC-15: preserves sync_outbox on 401 auth expiry and flushes after re-login", async () => {
    const sem = await createSemester({ name: "HK1 2026-2027", isCurrent: true });
    const sub = await createSubject({ semesterId: sem.id, name: "Kỹ thuật phần mềm" });
    await createNote({ subjectId: sub.id, title: "Scrum Notes" });
    const initialOutboxCount = await studaDb.syncOutbox.count();
    expect(initialOutboxCount).toBe(3);

    const expiredFetcher = vi.fn(async () => {
      throw new ApiClientError(401, "UNAUTHORIZED", "Phiên hết hạn.");
    });

    const expiredResult = await runSyncCycle({
      fetcher: expiredFetcher as unknown as typeof import("../src/lib/api/client").apiFetch,
      isOnline: true,
    });

    expect(expiredResult.status).toBe("auth_required");
    expect(expiredResult.authRequired).toBe(true);
    expect(await studaDb.syncOutbox.count()).toBe(initialOutboxCount);

    const recoveredFetcher = vi.fn(async (path: string) => {
      if (path.startsWith("/api/v1/sync/push")) {
        return {
          appliedCount: initialOutboxCount,
          conflicts: [],
          serverTime: "2026-12-29T10:05:00.000Z",
        } satisfies SyncPushResponse;
      }
      return emptyPull();
    });

    const recoveredResult = await runSyncCycle({
      fetcher: recoveredFetcher as unknown as typeof import("../src/lib/api/client").apiFetch,
      isOnline: true,
    });

    expect(recoveredResult.status).toBe("synced");
    expect(recoveredResult.pushedCount).toBe(initialOutboxCount);
    expect(await studaDb.syncOutbox.count()).toBe(0);
  });

  it("enqueues a purge op and deletes local notes pulled with the purged sentinel", async () => {
    const sem = await createSemester({ name: "HK Purge" });
    const sub = await createSubject({ semesterId: sem.id, name: "Môn Purge" });
    const note = await createNote({ subjectId: sub.id, title: "Ghi chú xóa vĩnh viễn" });

    await studaDb.syncOutbox.clear();
    await purgeEntityPermanently("notes", note.id);

    const outbox = await studaDb.syncOutbox.toArray();
    expect(outbox).toHaveLength(1);
    expect(outbox[0]?.operation).toBe("purge");
    expect(outbox[0]?.entity).toBe("notes");
    expect(outbox[0]?.entityId).toBe(note.id);
    expect(outbox[0]?.payload).toMatchObject({ deletedAt: PURGED_SENTINEL_ISO });
    expect(await studaDb.notes.get(note.id)).toBeUndefined();

    const localNoteId = crypto.randomUUID();
    await studaDb.notes.put({
      id: localNoteId,
      subjectId: sub.id,
      chapterId: null,
      title: "Sẽ bị xóa khi pull",
      contentJson: { type: "doc", content: [] },
      contentText: "x",
      isPinned: false,
      isArchived: false,
      isConflictCopy: false,
      conflictSourceId: null,
      version: 1,
      createdAt: "2026-12-29T09:00:00.000Z",
      updatedAt: "2026-12-29T09:00:00.000Z",
      deletedAt: null,
    });

    const mockFetcher = vi.fn(async (path: string) => {
      if (path.startsWith("/api/v1/sync/push")) {
        return {
          appliedCount: 1,
          conflicts: [],
          serverTime: "2026-12-29T10:00:00.000Z",
        } satisfies SyncPushResponse;
      }
      return {
        ...emptyPull(),
        records: {
          ...emptyPull().records,
          notes: [
            {
              id: localNoteId,
              subjectId: sub.id,
              chapterId: null,
              title: "",
              contentJson: { type: "doc", content: [] },
              contentText: "",
              isPinned: false,
              isArchived: false,
              isConflictCopy: false,
              conflictSourceId: null,
              version: 2,
              createdAt: "2026-12-29T09:00:00.000Z",
              updatedAt: "2026-12-29T10:00:00.000Z",
              deletedAt: PURGED_SENTINEL_ISO,
            },
          ],
        },
      } satisfies SyncPullResponse;
    });

    const result = await runSyncCycle({
      fetcher: mockFetcher as unknown as typeof import("../src/lib/api/client").apiFetch,
      isOnline: true,
    });

    expect(result.status).toBe("synced");
    expect(await studaDb.notes.get(localNoteId)).toBeUndefined();
  });
});
