import { z } from "zod";
import {
  ATTACHMENT_KINDS,
  REMINDER_KINDS,
  REMINDER_PRIORITIES,
  SUBJECT_COLOR_KEYS,
} from "../constants.js";

const syncBase = {
  id: z.string().uuid(),
  version: z.number().int().min(1).default(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().default(null),
};

export const semesterSchema = z.object({
  ...syncBase,
  name: z.string().trim().min(1).max(120),
  startDate: z.string().nullable().default(null),
  endDate: z.string().nullable().default(null),
  isCurrent: z.boolean().default(false),
  isArchived: z.boolean().default(false),
});

export type Semester = z.infer<typeof semesterSchema>;

export const subjectSchema = z.object({
  ...syncBase,
  semesterId: z.string().uuid(),
  code: z.string().trim().max(32).default(""),
  name: z.string().trim().min(1).max(120),
  colorToken: z.enum(SUBJECT_COLOR_KEYS).default("cobalt"),
  sortOrder: z.number().int().default(0),
});

export type Subject = z.infer<typeof subjectSchema>;

export const chapterSchema = z.object({
  ...syncBase,
  subjectId: z.string().uuid(),
  title: z.string().trim().min(1).max(160),
  sortOrder: z.number().int().default(0),
});

export type Chapter = z.infer<typeof chapterSchema>;

export const noteSchema = z.object({
  ...syncBase,
  subjectId: z.string().uuid(),
  chapterId: z.string().uuid().nullable().default(null),
  title: z.string().trim().max(240).default("Ghi chú chưa đặt tên"),
  contentJson: z.record(z.unknown()).default({ type: "doc", content: [] }),
  contentText: z.string().default(""),
  isPinned: z.boolean().default(false),
  isArchived: z.boolean().default(false),
  isConflictCopy: z.boolean().default(false),
  conflictSourceId: z.string().uuid().nullable().default(null),
});

export type Note = z.infer<typeof noteSchema>;

export const tagSchema = z.object({
  ...syncBase,
  name: z.string().trim().min(1).max(60),
  slug: z.string().trim().min(1).max(60),
});

export type Tag = z.infer<typeof tagSchema>;

export const noteTagSchema = z.object({
  noteId: z.string().uuid(),
  tagId: z.string().uuid(),
  updatedAt: z.string(),
  deletedAt: z.string().nullable().default(null),
});

export type NoteTag = z.infer<typeof noteTagSchema>;

export const attachmentSchema = z.object({
  ...syncBase,
  noteId: z.string().uuid(),
  kind: z.enum(ATTACHMENT_KINDS),
  originalName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().positive(),
  storageKey: z.string().trim().min(1).max(255),
  sha256: z.string().trim().min(1).max(64),
});

export type Attachment = z.infer<typeof attachmentSchema>;

export const reminderSchema = z.object({
  ...syncBase,
  subjectId: z.string().uuid(),
  noteId: z.string().uuid().nullable().default(null),
  title: z.string().trim().min(1).max(200),
  kind: z.enum(REMINDER_KINDS).default("deadline"),
  priority: z.enum(REMINDER_PRIORITIES).default("medium"),
  dueAt: z.string(),
  notifyBeforeMinutes: z.number().int().min(0).max(10080).default(60),
  isCompleted: z.boolean().default(false),
});

export type Reminder = z.infer<typeof reminderSchema>;
