import type {
  CreateReminderInput,
  Reminder,
  UpdateReminderInput,
} from "@studa/shared";
import {
  cancelReminderNotification,
  scheduleReminderNotification,
} from "../capacitor/notifications-bridge";
import { studaDb, type SyncOutboxItem } from "../db/studa-db";

export type ReminderBucketKey = "overdue" | "today" | "upcoming" | "completed";

function nowIso(): string {
  return new Date().toISOString();
}

function enqueue(
  entityId: string,
  operation: SyncOutboxItem["operation"],
  payload: object,
  baseVersion: number,
  createdAt: string,
): Promise<number> {
  return studaDb.syncOutbox.add({
    entity: "reminders",
    entityId,
    operation,
    payload: payload as Record<string, unknown>,
    baseVersion,
    retries: 0,
    createdAt,
  });
}

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export async function createReminder(input: CreateReminderInput): Promise<Reminder> {
  const ts = nowIso();
  const id = crypto.randomUUID();
  const reminder: Reminder = {
    id,
    subjectId: input.subjectId,
    noteId: input.noteId ?? null,
    title: input.title.trim(),
    kind: input.kind ?? "deadline",
    priority: input.priority ?? "medium",
    dueAt: new Date(input.dueAt).toISOString(),
    notifyBeforeMinutes: input.notifyBeforeMinutes ?? 60,
    isCompleted: false,
    version: 1,
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };

  await studaDb.transaction("rw", studaDb.reminders, studaDb.syncOutbox, async () => {
    await studaDb.reminders.add(reminder);
    await enqueue(id, "upsert", reminder, 0, ts);
  });

  await scheduleReminderNotification(reminder);
  return reminder;
}

export async function updateReminder(
  id: string,
  patch: UpdateReminderInput,
): Promise<Reminder> {
  const ts = nowIso();
  const updated = await studaDb.transaction(
    "rw",
    studaDb.reminders,
    studaDb.syncOutbox,
    async () => {
      const existing = await studaDb.reminders.get(id);
      if (!existing) {
        throw new Error("Không tìm thấy lịch nhắc.");
      }
      const next: Reminder = {
        ...existing,
        ...(patch.subjectId !== undefined ? { subjectId: patch.subjectId } : {}),
        ...(patch.noteId !== undefined ? { noteId: patch.noteId } : {}),
        ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
        ...(patch.kind !== undefined ? { kind: patch.kind } : {}),
        ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
        ...(patch.dueAt !== undefined ? { dueAt: new Date(patch.dueAt).toISOString() } : {}),
        ...(patch.notifyBeforeMinutes !== undefined
          ? { notifyBeforeMinutes: patch.notifyBeforeMinutes }
          : {}),
        ...(patch.isCompleted !== undefined ? { isCompleted: patch.isCompleted } : {}),
        version: existing.version + 1,
        updatedAt: ts,
      };
      await studaDb.reminders.put(next);
      await enqueue(id, "upsert", next, existing.version, ts);
      return next;
    },
  );

  if (updated.isCompleted || updated.deletedAt) {
    await cancelReminderNotification(updated.id);
  } else {
    await scheduleReminderNotification(updated);
  }

  return updated;
}

export async function toggleReminderCompleted(id: string): Promise<Reminder> {
  const existing = await studaDb.reminders.get(id);
  if (!existing) {
    throw new Error("Không tìm thấy lịch nhắc.");
  }
  return updateReminder(id, { isCompleted: !existing.isCompleted });
}

export async function softDeleteReminder(id: string): Promise<void> {
  const ts = nowIso();
  await studaDb.transaction("rw", studaDb.reminders, studaDb.syncOutbox, async () => {
    const existing = await studaDb.reminders.get(id);
    if (!existing) return;
    const updated: Reminder = {
      ...existing,
      version: existing.version + 1,
      updatedAt: ts,
      deletedAt: ts,
    };
    await studaDb.reminders.put(updated);
    await enqueue(id, "delete", updated, existing.version, ts);
  });

  await cancelReminderNotification(id);
}

export async function listActiveReminders(): Promise<Reminder[]> {
  const rows = await studaDb.reminders.filter((r) => !r.deletedAt).toArray();
  return rows.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

export function groupRemindersByBucket<T extends Reminder>(
  reminders: T[],
  now: Date = new Date(),
): Record<ReminderBucketKey, T[]> {
  const buckets: Record<ReminderBucketKey, T[]> = {
    overdue: [],
    today: [],
    upcoming: [],
    completed: [],
  };

  for (const item of reminders) {
    if (item.deletedAt) continue;
    if (item.isCompleted) {
      buckets.completed.push(item);
      continue;
    }
    const dueDate = new Date(item.dueAt);
    if (dueDate.getTime() < now.getTime()) {
      buckets.overdue.push(item);
    } else if (isSameLocalDay(dueDate, now)) {
      buckets.today.push(item);
    } else {
      buckets.upcoming.push(item);
    }
  }

  buckets.overdue.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  buckets.today.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  buckets.upcoming.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  buckets.completed.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return buckets;
}

export function countIncompleteReminders(reminders: Reminder[]): number {
  return reminders.filter((r) => !r.deletedAt && !r.isCompleted).length;
}
