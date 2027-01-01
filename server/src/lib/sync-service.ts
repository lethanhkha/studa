import crypto from "node:crypto";
import { asc, eq, gt, inArray } from "drizzle-orm";
import { PURGED_SENTINEL_ISO } from "@studa/shared";
import type {
  Attachment,
  Chapter,
  Note,
  NoteTag,
  Reminder,
  Semester,
  Subject,
  SubjectColorToken,
  SyncChange,
  SyncConflictRecord,
  SyncEntityName,
  SyncPullResponse,
  SyncPushResponse,
  Tag,
} from "@studa/shared";
import type { StudaDb } from "../db/client.js";
import {
  attachments,
  chapters,
  notes,
  noteTags,
  reminders,
  semesters,
  subjects,
  tags,
} from "../db/schema.js";

const ENTITY_ORDER: Record<SyncEntityName, number> = {
  semesters: 0,
  subjects: 1,
  chapters: 2,
  notes: 3,
  tags: 4,
  noteTags: 5,
  attachments: 6,
  reminders: 7,
};

function toDate(value: unknown, fallback: Date): Date {
  if (typeof value === "string" || typeof value === "number") {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return fallback;
}

function toNullableDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "string" || typeof value === "number") {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
}

function iso(date: Date | null): string | null {
  return date ? date.toISOString() : null;
}

function serializeNote(row: typeof notes.$inferSelect): Note {
  return {
    id: row.id,
    subjectId: row.subjectId,
    chapterId: row.chapterId,
    title: row.title,
    contentJson: (row.contentJson ?? { type: "doc", content: [] }) as Record<string, unknown>,
    contentText: row.contentText,
    isPinned: row.isPinned,
    isArchived: row.isArchived,
    isConflictCopy: row.isConflictCopy,
    conflictSourceId: row.conflictSourceId,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deletedAt: iso(row.deletedAt),
  };
}

function withConflictPrefix(title: string): string {
  const trimmed = title.trim() || "Ghi chú chưa đặt tên";
  return trimmed.startsWith("[Xung đột]") ? trimmed : `[Xung đột] ${trimmed}`;
}

export async function applySyncPush(
  db: StudaDb,
  changes: SyncChange[],
): Promise<SyncPushResponse> {
  const ordered = [...changes].sort(
    (a, b) => ENTITY_ORDER[a.entity] - ENTITY_ORDER[b.entity],
  );
  const serverNow = new Date();
  const purgedDate = new Date(PURGED_SENTINEL_ISO);
  const conflicts: SyncConflictRecord[] = [];
  let appliedCount = 0;

  for (const change of ordered) {
    const p = change.payload;
    const deletedAt =
      change.operation === "delete"
        ? toDate(p.deletedAt, serverNow)
        : toNullableDate(p.deletedAt);

    if (change.operation === "purge") {
      if (change.entity === "semesters") {
        const id = String(p.id ?? change.entityId);
        const existing = (await db.select().from(semesters).where(eq(semesters.id, id)).limit(1))[0];
        if (existing) {
          await db
            .update(semesters)
            .set({ deletedAt: purgedDate, updatedAt: serverNow, version: existing.version + 1 })
            .where(eq(semesters.id, id));
          const subjectRows = await db
            .select({ id: subjects.id })
            .from(subjects)
            .where(eq(subjects.semesterId, id));
          const subjectIds = subjectRows.map((s) => s.id);
          if (subjectIds.length > 0) {
            await db
              .update(subjects)
              .set({ deletedAt: purgedDate, updatedAt: serverNow })
              .where(inArray(subjects.id, subjectIds));
            await db
              .update(chapters)
              .set({ deletedAt: purgedDate, updatedAt: serverNow })
              .where(inArray(chapters.subjectId, subjectIds));
            await db
              .update(notes)
              .set({
                title: "",
                contentText: "",
                contentJson: { type: "doc", content: [] },
                deletedAt: purgedDate,
                updatedAt: serverNow,
              })
              .where(inArray(notes.subjectId, subjectIds));
          }
        }
        appliedCount += 1;
        continue;
      }

      if (change.entity === "subjects") {
        const id = String(p.id ?? change.entityId);
        const existing = (await db.select().from(subjects).where(eq(subjects.id, id)).limit(1))[0];
        if (existing) {
          await db
            .update(subjects)
            .set({ deletedAt: purgedDate, updatedAt: serverNow, version: existing.version + 1 })
            .where(eq(subjects.id, id));
          await db
            .update(chapters)
            .set({ deletedAt: purgedDate, updatedAt: serverNow })
            .where(eq(chapters.subjectId, id));
          await db
            .update(notes)
            .set({
              title: "",
              contentText: "",
              contentJson: { type: "doc", content: [] },
              deletedAt: purgedDate,
              updatedAt: serverNow,
            })
            .where(eq(notes.subjectId, id));
        }
        appliedCount += 1;
        continue;
      }

      if (change.entity === "chapters") {
        const id = String(p.id ?? change.entityId);
        const existing = (await db.select().from(chapters).where(eq(chapters.id, id)).limit(1))[0];
        if (existing) {
          await db
            .update(chapters)
            .set({ deletedAt: purgedDate, updatedAt: serverNow, version: existing.version + 1 })
            .where(eq(chapters.id, id));
          await db
            .update(notes)
            .set({
              title: "",
              contentText: "",
              contentJson: { type: "doc", content: [] },
              deletedAt: purgedDate,
              updatedAt: serverNow,
            })
            .where(eq(notes.chapterId, id));
        }
        appliedCount += 1;
        continue;
      }

      if (change.entity === "notes") {
        const id = String(p.id ?? change.entityId);
        const existing = (await db.select().from(notes).where(eq(notes.id, id)).limit(1))[0];
        if (existing) {
          await db
            .update(notes)
            .set({
              title: "",
              contentText: "",
              contentJson: { type: "doc", content: [] },
              deletedAt: purgedDate,
              updatedAt: serverNow,
              version: existing.version + 1,
            })
            .where(eq(notes.id, id));
        }
        appliedCount += 1;
        continue;
      }
    }

    if (change.entity === "semesters") {
      const id = String(p.id ?? change.entityId);
      const existing = (await db.select().from(semesters).where(eq(semesters.id, id)).limit(1))[0];
      const updatedAt = toDate(p.updatedAt, serverNow);
      if (!existing) {
        await db.insert(semesters).values({
          id,
          name: String(p.name ?? "Học kỳ"),
          startDate: typeof p.startDate === "string" ? p.startDate : null,
          endDate: typeof p.endDate === "string" ? p.endDate : null,
          isCurrent: Boolean(p.isCurrent),
          isArchived: Boolean(p.isArchived),
          version: Math.max(1, Number(p.version ?? 1)),
          createdAt: toDate(p.createdAt, serverNow),
          updatedAt,
          deletedAt,
        });
      } else {
        await db
          .update(semesters)
          .set({
            name: String(p.name ?? existing.name),
            startDate: p.startDate === undefined ? existing.startDate : (p.startDate as string | null),
            endDate: p.endDate === undefined ? existing.endDate : (p.endDate as string | null),
            isCurrent: p.isCurrent === undefined ? existing.isCurrent : Boolean(p.isCurrent),
            isArchived: p.isArchived === undefined ? existing.isArchived : Boolean(p.isArchived),
            version: Math.max(existing.version + 1, Number(p.version ?? existing.version + 1)),
            updatedAt,
            deletedAt,
          })
          .where(eq(semesters.id, id));
      }
      appliedCount += 1;
      continue;
    }

    if (change.entity === "subjects") {
      const id = String(p.id ?? change.entityId);
      const existing = (await db.select().from(subjects).where(eq(subjects.id, id)).limit(1))[0];
      const updatedAt = toDate(p.updatedAt, serverNow);
      if (!existing) {
        await db.insert(subjects).values({
          id,
          semesterId: String(p.semesterId),
          code: String(p.code ?? ""),
          name: String(p.name ?? "Môn học"),
          colorToken: String(p.colorToken ?? "cobalt"),
          sortOrder: Number(p.sortOrder ?? 0),
          version: Math.max(1, Number(p.version ?? 1)),
          createdAt: toDate(p.createdAt, serverNow),
          updatedAt,
          deletedAt,
        });
      } else {
        await db
          .update(subjects)
          .set({
            semesterId: String(p.semesterId ?? existing.semesterId),
            code: String(p.code ?? existing.code),
            name: String(p.name ?? existing.name),
            colorToken: String(p.colorToken ?? existing.colorToken),
            sortOrder: Number(p.sortOrder ?? existing.sortOrder),
            version: Math.max(existing.version + 1, Number(p.version ?? existing.version + 1)),
            updatedAt,
            deletedAt,
          })
          .where(eq(subjects.id, id));
      }
      appliedCount += 1;
      continue;
    }

    if (change.entity === "chapters") {
      const id = String(p.id ?? change.entityId);
      const existing = (await db.select().from(chapters).where(eq(chapters.id, id)).limit(1))[0];
      const updatedAt = toDate(p.updatedAt, serverNow);
      if (!existing) {
        await db.insert(chapters).values({
          id,
          subjectId: String(p.subjectId),
          title: String(p.title ?? "Chương"),
          sortOrder: Number(p.sortOrder ?? 0),
          version: Math.max(1, Number(p.version ?? 1)),
          createdAt: toDate(p.createdAt, serverNow),
          updatedAt,
          deletedAt,
        });
      } else {
        await db
          .update(chapters)
          .set({
            subjectId: String(p.subjectId ?? existing.subjectId),
            title: String(p.title ?? existing.title),
            sortOrder: Number(p.sortOrder ?? existing.sortOrder),
            version: Math.max(existing.version + 1, Number(p.version ?? existing.version + 1)),
            updatedAt,
            deletedAt,
          })
          .where(eq(chapters.id, id));
      }
      appliedCount += 1;
      continue;
    }

    if (change.entity === "notes") {
      const id = String(p.id ?? change.entityId);
      const existing = (await db.select().from(notes).where(eq(notes.id, id)).limit(1))[0];
      const incomingUpdatedAt = toDate(p.updatedAt, serverNow);
      const incomingTitle = String(p.title ?? "Ghi chú chưa đặt tên");
      const incomingContentJson = (p.contentJson ?? { type: "doc", content: [] }) as Record<string, unknown>;
      const incomingContentText = String(p.contentText ?? "");

      if (!existing) {
        await db.insert(notes).values({
          id,
          subjectId: String(p.subjectId),
          chapterId: typeof p.chapterId === "string" ? p.chapterId : null,
          title: incomingTitle,
          contentJson: incomingContentJson,
          contentText: incomingContentText,
          isPinned: Boolean(p.isPinned),
          isArchived: Boolean(p.isArchived),
          isConflictCopy: Boolean(p.isConflictCopy),
          conflictSourceId:
            typeof p.conflictSourceId === "string" ? p.conflictSourceId : null,
          version: Math.max(1, Number(p.version ?? 1)),
          createdAt: toDate(p.createdAt, serverNow),
          updatedAt: incomingUpdatedAt,
          deletedAt,
        });
      } else {
        const contentDiffers =
          incomingTitle !== existing.title ||
          incomingContentText !== existing.contentText ||
          JSON.stringify(incomingContentJson) !== JSON.stringify(existing.contentJson);

        const isConflict =
          change.operation === "upsert" &&
          change.baseVersion < existing.version &&
          contentDiffers;

        if (isConflict) {
          const incomingWins = incomingUpdatedAt.getTime() >= existing.updatedAt.getTime();

          const winningTitle = incomingWins ? incomingTitle : existing.title;
          const winningJson = incomingWins
            ? incomingContentJson
            : ((existing.contentJson ?? { type: "doc", content: [] }) as Record<string, unknown>);
          const winningText = incomingWins ? incomingContentText : existing.contentText;
          const winningPinned = incomingWins ? Boolean(p.isPinned) : existing.isPinned;
          const winningArchived = incomingWins ? Boolean(p.isArchived) : existing.isArchived;
          const winningUpdatedAt = incomingWins ? incomingUpdatedAt : existing.updatedAt;

          const losingTitle = incomingWins ? existing.title : incomingTitle;
          const losingJson = incomingWins
            ? ((existing.contentJson ?? { type: "doc", content: [] }) as Record<string, unknown>)
            : incomingContentJson;
          const losingText = incomingWins ? existing.contentText : incomingContentText;

          const [updatedWinner] = await db
            .update(notes)
            .set({
              title: winningTitle,
              contentJson: winningJson,
              contentText: winningText,
              isPinned: winningPinned,
              isArchived: winningArchived,
              version: existing.version + 1,
              updatedAt: new Date(Math.max(serverNow.getTime(), winningUpdatedAt.getTime())),
              deletedAt: incomingWins ? deletedAt : existing.deletedAt,
            })
            .where(eq(notes.id, id))
            .returning();

          const copyId = crypto.randomUUID();
          const [insertedCopy] = await db
            .insert(notes)
            .values({
              id: copyId,
              subjectId: existing.subjectId,
              chapterId: existing.chapterId,
              title: withConflictPrefix(losingTitle),
              contentJson: losingJson,
              contentText: losingText,
              isPinned: false,
              isArchived: false,
              isConflictCopy: true,
              conflictSourceId: existing.id,
              version: 1,
              createdAt: serverNow,
              updatedAt: serverNow,
              deletedAt: null,
            })
            .returning();

          if (updatedWinner && insertedCopy) {
            conflicts.push({
              entity: "notes",
              originalNoteId: existing.id,
              winningNote: serializeNote(updatedWinner),
              conflictCopy: serializeNote(insertedCopy),
            });
          }
        } else {
          await db
            .update(notes)
            .set({
              subjectId: String(p.subjectId ?? existing.subjectId),
              chapterId:
                p.chapterId === undefined
                  ? existing.chapterId
                  : (p.chapterId as string | null),
              title: incomingTitle,
              contentJson: incomingContentJson,
              contentText: incomingContentText,
              isPinned: p.isPinned === undefined ? existing.isPinned : Boolean(p.isPinned),
              isArchived: p.isArchived === undefined ? existing.isArchived : Boolean(p.isArchived),
              isConflictCopy:
                p.isConflictCopy === undefined
                  ? existing.isConflictCopy
                  : Boolean(p.isConflictCopy),
              conflictSourceId:
                p.conflictSourceId === undefined
                  ? existing.conflictSourceId
                  : (p.conflictSourceId as string | null),
              version: Math.max(existing.version + 1, Number(p.version ?? existing.version + 1)),
              updatedAt: incomingUpdatedAt,
              deletedAt,
            })
            .where(eq(notes.id, id));
        }
      }
      appliedCount += 1;
      continue;
    }

    if (change.entity === "tags") {
      const id = String(p.id ?? change.entityId);
      const existing = (await db.select().from(tags).where(eq(tags.id, id)).limit(1))[0];
      const updatedAt = toDate(p.updatedAt, serverNow);
      if (!existing) {
        await db.insert(tags).values({
          id,
          name: String(p.name ?? "Tag"),
          slug: String(p.slug ?? id),
          version: Math.max(1, Number(p.version ?? 1)),
          createdAt: toDate(p.createdAt, serverNow),
          updatedAt,
          deletedAt,
        });
      } else {
        await db
          .update(tags)
          .set({
            name: String(p.name ?? existing.name),
            slug: String(p.slug ?? existing.slug),
            version: Math.max(existing.version + 1, Number(p.version ?? existing.version + 1)),
            updatedAt,
            deletedAt,
          })
          .where(eq(tags.id, id));
      }
      appliedCount += 1;
      continue;
    }

    if (change.entity === "noteTags") {
      const noteId = String(p.noteId ?? "");
      const tagId = String(p.tagId ?? "");
      if (!noteId || !tagId) continue;
      const updatedAt = toDate(p.updatedAt, serverNow);
      await db
        .insert(noteTags)
        .values({ noteId, tagId, updatedAt, deletedAt })
        .onConflictDoUpdate({
          target: [noteTags.noteId, noteTags.tagId],
          set: { updatedAt, deletedAt },
        });
      appliedCount += 1;
      continue;
    }

    if (change.entity === "attachments") {
      const id = String(p.id ?? change.entityId);
      const existing = (await db.select().from(attachments).where(eq(attachments.id, id)).limit(1))[0];
      const updatedAt = toDate(p.updatedAt, serverNow);
      if (!existing) {
        await db.insert(attachments).values({
          id,
          noteId: String(p.noteId),
          kind: String(p.kind ?? "image"),
          originalName: String(p.originalName ?? "attachment"),
          mimeType: String(p.mimeType ?? "application/octet-stream"),
          sizeBytes: Number(p.sizeBytes ?? 0),
          storageKey: String(p.storageKey ?? id),
          sha256: String(p.sha256 ?? ""),
          version: Math.max(1, Number(p.version ?? 1)),
          createdAt: toDate(p.createdAt, serverNow),
          updatedAt,
          deletedAt,
        });
      } else {
        await db
          .update(attachments)
          .set({
            deletedAt,
            version: Math.max(existing.version + 1, Number(p.version ?? existing.version + 1)),
            updatedAt,
          })
          .where(eq(attachments.id, id));
      }
      appliedCount += 1;
      continue;
    }

    if (change.entity === "reminders") {
      const id = String(p.id ?? change.entityId);
      const existing = (await db.select().from(reminders).where(eq(reminders.id, id)).limit(1))[0];
      const updatedAt = toDate(p.updatedAt, serverNow);
      if (!existing) {
        await db.insert(reminders).values({
          id,
          subjectId: String(p.subjectId),
          noteId: typeof p.noteId === "string" ? p.noteId : null,
          title: String(p.title ?? "Nhắc nhở"),
          kind: String(p.kind ?? "deadline"),
          priority: String(p.priority ?? "medium"),
          dueAt: toDate(p.dueAt, serverNow),
          notifyBeforeMinutes: Number(p.notifyBeforeMinutes ?? 60),
          isCompleted: Boolean(p.isCompleted),
          version: Math.max(1, Number(p.version ?? 1)),
          createdAt: toDate(p.createdAt, serverNow),
          updatedAt,
          deletedAt,
        });
      } else {
        await db
          .update(reminders)
          .set({
            subjectId: String(p.subjectId ?? existing.subjectId),
            noteId: p.noteId === undefined ? existing.noteId : (p.noteId as string | null),
            title: String(p.title ?? existing.title),
            kind: String(p.kind ?? existing.kind),
            priority: String(p.priority ?? existing.priority),
            dueAt: p.dueAt === undefined ? existing.dueAt : toDate(p.dueAt, existing.dueAt),
            notifyBeforeMinutes: Number(p.notifyBeforeMinutes ?? existing.notifyBeforeMinutes),
            isCompleted: p.isCompleted === undefined ? existing.isCompleted : Boolean(p.isCompleted),
            version: Math.max(existing.version + 1, Number(p.version ?? existing.version + 1)),
            updatedAt,
            deletedAt,
          })
          .where(eq(reminders.id, id));
      }
      appliedCount += 1;
    }
  }

  return {
    appliedCount,
    conflicts,
    serverTime: serverNow.toISOString(),
  };
}

export async function fetchSyncPull(
  db: StudaDb,
  cursor: string | null,
  limit = 200,
): Promise<SyncPullResponse> {
  const safeLimit = Math.min(Math.max(1, limit), 500);
  const cursorDate = cursor ? toNullableDate(cursor) : null;

  const queryTable = <T extends { updatedAt: unknown }>(
    selectFn: () => Promise<T[]>,
  ) => selectFn();

  const [
    semesterRows,
    subjectRows,
    chapterRows,
    noteRows,
    tagRows,
    noteTagRows,
    attachmentRows,
    reminderRows,
  ] = await Promise.all([
    queryTable(() =>
      cursorDate
        ? db.select().from(semesters).where(gt(semesters.updatedAt, cursorDate)).orderBy(asc(semesters.updatedAt)).limit(safeLimit)
        : db.select().from(semesters).orderBy(asc(semesters.updatedAt)).limit(safeLimit),
    ),
    queryTable(() =>
      cursorDate
        ? db.select().from(subjects).where(gt(subjects.updatedAt, cursorDate)).orderBy(asc(subjects.updatedAt)).limit(safeLimit)
        : db.select().from(subjects).orderBy(asc(subjects.updatedAt)).limit(safeLimit),
    ),
    queryTable(() =>
      cursorDate
        ? db.select().from(chapters).where(gt(chapters.updatedAt, cursorDate)).orderBy(asc(chapters.updatedAt)).limit(safeLimit)
        : db.select().from(chapters).orderBy(asc(chapters.updatedAt)).limit(safeLimit),
    ),
    queryTable(() =>
      cursorDate
        ? db.select().from(notes).where(gt(notes.updatedAt, cursorDate)).orderBy(asc(notes.updatedAt)).limit(safeLimit)
        : db.select().from(notes).orderBy(asc(notes.updatedAt)).limit(safeLimit),
    ),
    queryTable(() =>
      cursorDate
        ? db.select().from(tags).where(gt(tags.updatedAt, cursorDate)).orderBy(asc(tags.updatedAt)).limit(safeLimit)
        : db.select().from(tags).orderBy(asc(tags.updatedAt)).limit(safeLimit),
    ),
    queryTable(() =>
      cursorDate
        ? db.select().from(noteTags).where(gt(noteTags.updatedAt, cursorDate)).orderBy(asc(noteTags.updatedAt)).limit(safeLimit)
        : db.select().from(noteTags).orderBy(asc(noteTags.updatedAt)).limit(safeLimit),
    ),
    queryTable(() =>
      cursorDate
        ? db.select().from(attachments).where(gt(attachments.updatedAt, cursorDate)).orderBy(asc(attachments.updatedAt)).limit(safeLimit)
        : db.select().from(attachments).orderBy(asc(attachments.updatedAt)).limit(safeLimit),
    ),
    queryTable(() =>
      cursorDate
        ? db.select().from(reminders).where(gt(reminders.updatedAt, cursorDate)).orderBy(asc(reminders.updatedAt)).limit(safeLimit)
        : db.select().from(reminders).orderBy(asc(reminders.updatedAt)).limit(safeLimit),
    ),
  ]);

  const records = {
    semesters: semesterRows.map((r): Semester => ({
      id: r.id,
      name: r.name,
      startDate: r.startDate,
      endDate: r.endDate,
      isCurrent: r.isCurrent,
      isArchived: r.isArchived,
      version: r.version,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      deletedAt: iso(r.deletedAt),
    })),
    subjects: subjectRows.map((r): Subject => ({
      id: r.id,
      semesterId: r.semesterId,
      code: r.code,
      name: r.name,
      colorToken: r.colorToken as SubjectColorToken,
      sortOrder: r.sortOrder,
      version: r.version,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      deletedAt: iso(r.deletedAt),
    })),
    chapters: chapterRows.map((r): Chapter => ({
      id: r.id,
      subjectId: r.subjectId,
      title: r.title,
      sortOrder: r.sortOrder,
      version: r.version,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      deletedAt: iso(r.deletedAt),
    })),
    notes: noteRows.map(serializeNote),
    tags: tagRows.map((r): Tag => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      version: r.version,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      deletedAt: iso(r.deletedAt),
    })),
    noteTags: noteTagRows.map((r): NoteTag => ({
      noteId: r.noteId,
      tagId: r.tagId,
      updatedAt: r.updatedAt.toISOString(),
      deletedAt: iso(r.deletedAt),
    })),
    attachments: attachmentRows.map((r): Attachment => ({
      id: r.id,
      noteId: r.noteId,
      kind: r.kind as "image" | "pdf",
      originalName: r.originalName,
      mimeType: r.mimeType,
      sizeBytes: r.sizeBytes,
      storageKey: r.storageKey,
      sha256: r.sha256,
      version: r.version,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      deletedAt: iso(r.deletedAt),
    })),
    reminders: reminderRows.map((r): Reminder => ({
      id: r.id,
      subjectId: r.subjectId,
      noteId: r.noteId,
      title: r.title,
      kind: r.kind as "deadline" | "review",
      priority: r.priority as "low" | "medium" | "high",
      dueAt: r.dueAt.toISOString(),
      notifyBeforeMinutes: r.notifyBeforeMinutes,
      isCompleted: r.isCompleted,
      version: r.version,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      deletedAt: iso(r.deletedAt),
    })),
  };

  let maxCursor: string | null = cursor;
  const allUpdated = [
    ...records.semesters,
    ...records.subjects,
    ...records.chapters,
    ...records.notes,
    ...records.tags,
    ...records.noteTags,
    ...records.attachments,
    ...records.reminders,
  ];
  for (const row of allUpdated) {
    if (!maxCursor || row.updatedAt > maxCursor) {
      maxCursor = row.updatedAt;
    }
  }

  const hasMore =
    semesterRows.length >= safeLimit ||
    subjectRows.length >= safeLimit ||
    chapterRows.length >= safeLimit ||
    noteRows.length >= safeLimit ||
    tagRows.length >= safeLimit ||
    noteTagRows.length >= safeLimit ||
    attachmentRows.length >= safeLimit ||
    reminderRows.length >= safeLimit;

  return {
    records,
    nextCursor: maxCursor,
    hasMore,
  };
}
