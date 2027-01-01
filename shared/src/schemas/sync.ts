import { z } from "zod";
import type {
  Attachment,
  Chapter,
  Note,
  NoteTag,
  Reminder,
  Semester,
  Subject,
  Tag,
} from "./entities.js";

export const SYNC_ENTITY_NAMES = [
  "semesters",
  "subjects",
  "chapters",
  "notes",
  "tags",
  "noteTags",
  "attachments",
  "reminders",
] as const;

export type SyncEntityName = (typeof SYNC_ENTITY_NAMES)[number];

export const syncChangeSchema = z.object({
  entity: z.enum(SYNC_ENTITY_NAMES),
  entityId: z.string().min(1),
  operation: z.enum(["upsert", "delete", "purge"]),
  baseVersion: z.number().int().min(0),
  payload: z.record(z.unknown()),
});

export type SyncChange = z.infer<typeof syncChangeSchema>;

export const syncPushRequestSchema = z.object({
  changes: z.array(syncChangeSchema).max(500),
});

export type SyncPushRequest = z.infer<typeof syncPushRequestSchema>;

export interface SyncConflictRecord {
  entity: "notes";
  originalNoteId: string;
  winningNote: Note;
  conflictCopy: Note;
}

export interface SyncPushResponse {
  appliedCount: number;
  conflicts: SyncConflictRecord[];
  serverTime: string;
}

export interface SyncPullRecords {
  semesters: Semester[];
  subjects: Subject[];
  chapters: Chapter[];
  notes: Note[];
  tags: Tag[];
  noteTags: NoteTag[];
  attachments: Attachment[];
  reminders: Reminder[];
}

export interface SyncPullResponse {
  records: SyncPullRecords;
  nextCursor: string | null;
  hasMore: boolean;
}
