import type { Reminder, SubjectColorToken } from "@studa/shared";
import { useLiveQuery } from "dexie-react-hooks";
import { studaDb } from "../../lib/db/studa-db";
import { countIncompleteReminders } from "../../lib/repositories/reminder-repo";

export interface EnrichedReminder extends Reminder {
  subjectName: string;
  subjectColor: SubjectColorToken;
  noteTitle: string | null;
}

export function useRemindersList(): EnrichedReminder[] | undefined {
  return useLiveQuery(async () => {
    const [reminders, subjects, notes] = await Promise.all([
      studaDb.reminders.filter((r) => !r.deletedAt).toArray(),
      studaDb.subjects.filter((s) => !s.deletedAt).toArray(),
      studaDb.notes.filter((n) => !n.deletedAt).toArray(),
    ]);

    const subjectMap = new Map(subjects.map((s) => [s.id, s]));
    const noteMap = new Map(notes.map((n) => [n.id, n]));

    return reminders
      .map((reminder) => {
        const subject = subjectMap.get(reminder.subjectId);
        const note = reminder.noteId ? noteMap.get(reminder.noteId) : null;
        return {
          ...reminder,
          subjectName: subject?.name ?? "Môn học",
          subjectColor: subject?.colorToken ?? "cobalt",
          noteTitle: note?.title ?? null,
        };
      })
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  }, []);
}

export function useUpcomingReminderCount(): {
  totalIncomplete: number;
  overdueCount: number;
} {
  return (
    useLiveQuery(async () => {
      const active = await studaDb.reminders.filter((r) => !r.deletedAt).toArray();
      const nowMs = Date.now();
      const totalIncomplete = countIncompleteReminders(active);
      const overdueCount = active.filter(
        (r) => !r.isCompleted && new Date(r.dueAt).getTime() < nowMs,
      ).length;
      return { totalIncomplete, overdueCount };
    }, []) ?? { totalIncomplete: 0, overdueCount: 0 }
  );
}
