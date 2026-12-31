import type {
  CreateNoteInput,
  CreateTagInput,
  Note,
  NoteTag,
  Tag,
  UpdateNoteInput,
} from "@studa/shared";
import { studaDb, type SyncOutboxItem } from "../db/studa-db";

export interface NoteScope {
  subjectId: string;
  chapterId?: string | null;
  includeArchived?: boolean;
}

export interface MoveNoteTarget {
  subjectId: string;
  chapterId: string | null;
}

function nowIso(): string {
  return new Date().toISOString();
}

function newId(): string {
  return crypto.randomUUID();
}

function enqueue(
  entity: SyncOutboxItem["entity"],
  entityId: string,
  operation: SyncOutboxItem["operation"],
  payload: object,
  baseVersion: number,
  createdAt: string,
): Promise<number> {
  return studaDb.syncOutbox.add({
    entity,
    entityId,
    operation,
    payload: payload as Record<string, unknown>,
    baseVersion,
    retries: 0,
    createdAt,
  });
}

export function slugifyTag(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function createNote(input: CreateNoteInput): Promise<Note> {
  const ts = nowIso();
  const id = newId();
  const note: Note = {
    id,
    subjectId: input.subjectId,
    chapterId: input.chapterId ?? null,
    title: input.title?.trim() || "Ghi chú chưa đặt tên",
    contentJson: input.contentJson ?? { type: "doc", content: [] },
    contentText: input.contentText ?? "",
    isPinned: input.isPinned ?? false,
    isArchived: input.isArchived ?? false,
    isConflictCopy: false,
    conflictSourceId: null,
    version: 1,
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };

  await studaDb.transaction("rw", studaDb.notes, studaDb.syncOutbox, async () => {
    await studaDb.notes.add(note);
    await enqueue("notes", id, "upsert", note, 0, ts);
  });

  return note;
}

export async function updateNote(id: string, patch: UpdateNoteInput): Promise<Note> {
  const ts = nowIso();
  return studaDb.transaction("rw", studaDb.notes, studaDb.syncOutbox, async () => {
    const existing = await studaDb.notes.get(id);
    if (!existing) {
      throw new Error("Không tìm thấy ghi chú.");
    }
    const updated: Note = {
      ...existing,
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.chapterId !== undefined ? { chapterId: patch.chapterId } : {}),
      ...(patch.contentJson !== undefined ? { contentJson: patch.contentJson } : {}),
      ...(patch.contentText !== undefined ? { contentText: patch.contentText } : {}),
      ...(patch.isPinned !== undefined ? { isPinned: patch.isPinned } : {}),
      ...(patch.isArchived !== undefined ? { isArchived: patch.isArchived } : {}),
      version: existing.version + 1,
      updatedAt: ts,
    };
    await studaDb.notes.put(updated);
    await enqueue("notes", id, "upsert", updated, existing.version, ts);
    return updated;
  });
}

export async function toggleNotePin(id: string): Promise<Note> {
  const ts = nowIso();
  return studaDb.transaction("rw", studaDb.notes, studaDb.syncOutbox, async () => {
    const existing = await studaDb.notes.get(id);
    if (!existing) {
      throw new Error("Không tìm thấy ghi chú.");
    }
    const updated: Note = {
      ...existing,
      isPinned: !existing.isPinned,
      version: existing.version + 1,
      updatedAt: ts,
    };
    await studaDb.notes.put(updated);
    await enqueue("notes", id, "upsert", updated, existing.version, ts);
    return updated;
  });
}

export async function toggleNoteArchive(id: string): Promise<Note> {
  const ts = nowIso();
  return studaDb.transaction("rw", studaDb.notes, studaDb.syncOutbox, async () => {
    const existing = await studaDb.notes.get(id);
    if (!existing) {
      throw new Error("Không tìm thấy ghi chú.");
    }
    const nextArchived = !existing.isArchived;
    const updated: Note = {
      ...existing,
      isArchived: nextArchived,
      isPinned: nextArchived ? false : existing.isPinned,
      version: existing.version + 1,
      updatedAt: ts,
    };
    await studaDb.notes.put(updated);
    await enqueue("notes", id, "upsert", updated, existing.version, ts);
    return updated;
  });
}

export async function moveNote(id: string, target: MoveNoteTarget): Promise<Note> {
  const ts = nowIso();
  return studaDb.transaction("rw", studaDb.notes, studaDb.syncOutbox, async () => {
    const existing = await studaDb.notes.get(id);
    if (!existing) {
      throw new Error("Không tìm thấy ghi chú.");
    }
    const updated: Note = {
      ...existing,
      subjectId: target.subjectId,
      chapterId: target.chapterId,
      version: existing.version + 1,
      updatedAt: ts,
    };
    await studaDb.notes.put(updated);
    await enqueue("notes", id, "upsert", updated, existing.version, ts);
    return updated;
  });
}

export async function softDeleteNote(id: string): Promise<void> {
  const ts = nowIso();
  await studaDb.transaction("rw", studaDb.notes, studaDb.syncOutbox, async () => {
    const existing = await studaDb.notes.get(id);
    if (!existing || existing.deletedAt) {
      return;
    }
    const updated: Note = {
      ...existing,
      deletedAt: ts,
      updatedAt: ts,
      version: existing.version + 1,
    };
    await studaDb.notes.put(updated);
    await enqueue("notes", id, "delete", updated, existing.version, ts);
  });
}

export async function listNotesForScope(scope: NoteScope): Promise<Note[]> {
  const rows = await studaDb.notes
    .where("subjectId")
    .equals(scope.subjectId)
    .filter(
      (note) =>
        !note.deletedAt &&
        (scope.includeArchived ? true : !note.isArchived) &&
        (scope.chapterId === undefined || note.chapterId === scope.chapterId),
    )
    .toArray();

  return rows.sort((a, b) => {
    if (a.isPinned !== b.isPinned) {
      return a.isPinned ? -1 : 1;
    }
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export async function countArchivedNotesForScope(
  scope: Omit<NoteScope, "includeArchived">,
): Promise<number> {
  return studaDb.notes
    .where("subjectId")
    .equals(scope.subjectId)
    .filter(
      (note) =>
        !note.deletedAt &&
        Boolean(note.isArchived) &&
        (scope.chapterId === undefined || note.chapterId === scope.chapterId),
    )
    .count();
}

export async function findOrCreateTag(input: CreateTagInput): Promise<Tag> {
  const ts = nowIso();
  const name = input.name.trim();
  const slug = slugifyTag(name) || "tag";

  return studaDb.transaction("rw", studaDb.tags, studaDb.syncOutbox, async () => {
    const existing = await studaDb.tags
      .where("slug")
      .equals(slug)
      .filter((tag) => !tag.deletedAt)
      .first();
    if (existing) {
      return existing;
    }

    const tag: Tag = {
      id: newId(),
      name,
      slug,
      version: 1,
      createdAt: ts,
      updatedAt: ts,
      deletedAt: null,
    };
    await studaDb.tags.add(tag);
    await enqueue("tags", tag.id, "upsert", tag, 0, ts);
    return tag;
  });
}

export async function assignTagToNote(noteId: string, tagId: string): Promise<NoteTag> {
  const ts = nowIso();
  return studaDb.transaction("rw", studaDb.noteTags, studaDb.syncOutbox, async () => {
    const existing = await studaDb.noteTags.get([noteId, tagId]);
    const link: NoteTag = {
      noteId,
      tagId,
      updatedAt: ts,
      deletedAt: null,
    };
    if (existing) {
      await studaDb.noteTags.put(link);
    } else {
      await studaDb.noteTags.add(link);
    }
    await enqueue("noteTags", `${noteId}:${tagId}`, "upsert", link, 0, ts);
    return link;
  });
}

export async function removeTagFromNote(noteId: string, tagId: string): Promise<void> {
  const ts = nowIso();
  await studaDb.transaction("rw", studaDb.noteTags, studaDb.syncOutbox, async () => {
    const existing = await studaDb.noteTags.get([noteId, tagId]);
    if (!existing || existing.deletedAt) {
      return;
    }
    const updated: NoteTag = {
      ...existing,
      updatedAt: ts,
      deletedAt: ts,
    };
    await studaDb.noteTags.put(updated);
    await enqueue("noteTags", `${noteId}:${tagId}`, "delete", updated, 0, ts);
  });
}

export async function getNoteTags(noteId: string): Promise<Tag[]> {
  const links = await studaDb.noteTags
    .where("noteId")
    .equals(noteId)
    .filter((link) => !link.deletedAt)
    .toArray();
  if (links.length === 0) {
    return [];
  }

  const tags = await Promise.all(links.map((link) => studaDb.tags.get(link.tagId)));
  return tags
    .filter((tag): tag is Tag => tag !== undefined && !tag.deletedAt)
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));
}
