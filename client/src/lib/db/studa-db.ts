import Dexie, { type Table } from "dexie";
import type {
  Attachment,
  Chapter,
  Note,
  NoteTag,
  Reminder,
  Semester,
  Subject,
  Tag,
} from "@studa/shared";

export interface SyncOutboxItem {
  opId?: number;
  entity:
    | "semesters"
    | "subjects"
    | "chapters"
    | "notes"
    | "tags"
    | "noteTags"
    | "attachments"
    | "reminders";
  entityId: string;
  operation: "upsert" | "delete" | "purge";
  payload: Record<string, unknown>;
  baseVersion: number;
  retries: number;
  createdAt: string;
}

export interface CachedFileEntry {
  attachmentId: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  cachedAt: string;
}

export interface AppMetaEntry {
  key: string;
  value: string;
}

export class StudaLocalDb extends Dexie {
  semesters!: Table<Semester, string>;
  subjects!: Table<Subject, string>;
  chapters!: Table<Chapter, string>;
  notes!: Table<Note, string>;
  tags!: Table<Tag, string>;
  noteTags!: Table<NoteTag, [string, string]>;
  attachments!: Table<Attachment, string>;
  reminders!: Table<Reminder, string>;
  syncOutbox!: Table<SyncOutboxItem, number>;
  fileCache!: Table<CachedFileEntry, string>;
  appMeta!: Table<AppMetaEntry, string>;

  constructor() {
    super("studa_local_db");
    this.version(1).stores({
      semesters: "id, isCurrent, isArchived, updatedAt, deletedAt",
      subjects: "id, semesterId, sortOrder, updatedAt, deletedAt",
      chapters: "id, subjectId, sortOrder, updatedAt, deletedAt",
      notes: "id, subjectId, chapterId, isPinned, updatedAt, deletedAt",
      tags: "id, slug, updatedAt, deletedAt",
      noteTags: "[noteId+tagId], noteId, tagId, updatedAt, deletedAt",
      attachments: "id, noteId, kind, updatedAt, deletedAt",
      reminders: "id, subjectId, noteId, isCompleted, dueAt, updatedAt, deletedAt",
      syncOutbox: "++opId, entity, entityId, createdAt",
      fileCache: "attachmentId, cachedAt",
      appMeta: "key",
    });
  }
}

export const studaDb = new StudaLocalDb();
