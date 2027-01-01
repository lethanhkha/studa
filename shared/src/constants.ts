export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_PDF_BYTES = 25 * 1024 * 1024;

export const ALLOWED_IMAGE_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const ALLOWED_PDF_MIMES = ["application/pdf"] as const;

export const TRASH_RETENTION_DAYS = 30;
export const PURGED_SENTINEL_ISO = "1970-01-01T00:00:00.000Z";

export function isPurgedTimestamp(deletedAt: string | null | undefined): boolean {
  return Boolean(deletedAt && deletedAt.startsWith("1970-01-01"));
}

export const SUBJECT_COLORS = {
  cobalt: "#2557A7",
  teal: "#0F766E",
  emerald: "#15803D",
  amber: "#B45309",
  terracotta: "#C2410C",
  rose: "#BE123C",
  plum: "#7E22CE",
  slate: "#475569",
} as const;

export type SubjectColorToken = keyof typeof SUBJECT_COLORS;

export const SUBJECT_COLOR_KEYS = Object.keys(SUBJECT_COLORS) as [
  SubjectColorToken,
  ...SubjectColorToken[],
];

export const REMINDER_KINDS = ["deadline", "review"] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];

export const REMINDER_PRIORITIES = ["low", "medium", "high"] as const;
export type ReminderPriority = (typeof REMINDER_PRIORITIES)[number];

export const ATTACHMENT_KINDS = ["image", "pdf"] as const;
export type AttachmentKind = (typeof ATTACHMENT_KINDS)[number];

export const SYNC_STATUSES = [
  "synced",
  "syncing",
  "offline",
  "auth_required",
  "conflict",
] as const;
export type SyncStatus = (typeof SYNC_STATUSES)[number];
