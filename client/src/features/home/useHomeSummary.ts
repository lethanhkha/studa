import type { Note, Reminder, Subject, SubjectColorToken } from "@studa/shared";
import { useLiveQuery } from "dexie-react-hooks";
import { studaDb } from "../../lib/db/studa-db";

export interface HomeSubjectCard extends Subject {
  chaptersCount: number;
  notesCount: number;
}

export interface HomeRecentNote extends Note {
  semesterId: string;
  subjectName: string;
  subjectColor: SubjectColorToken;
}

export interface HomeUpcomingReminder extends Reminder {
  subjectName: string;
  subjectColor: SubjectColorToken;
}

export interface HomeSummary {
  semestersCount: number;
  subjects: HomeSubjectCard[];
  recentNotes: HomeRecentNote[];
  upcomingReminders: HomeUpcomingReminder[];
}

export function useHomeSummary(activeSemesterId: string | null): HomeSummary | undefined {
  return useLiveQuery(async () => {
    const [semesters, subjects, chapters, notes, reminders] = await Promise.all([
      studaDb.semesters.filter((s) => !s.deletedAt).toArray(),
      studaDb.subjects.filter((s) => !s.deletedAt).toArray(),
      studaDb.chapters.filter((c) => !c.deletedAt).toArray(),
      studaDb.notes.filter((n) => !n.deletedAt).toArray(),
      studaDb.reminders.filter((r) => !r.deletedAt).toArray(),
    ]);

    const activeSemesterIds = new Set(semesters.map((s) => s.id));
    const subjectMap = new Map(subjects.map((s) => [s.id, s]));

    const chapterCounts = new Map<string, number>();
    for (const ch of chapters) {
      chapterCounts.set(ch.subjectId, (chapterCounts.get(ch.subjectId) ?? 0) + 1);
    }

    const noteCounts = new Map<string, number>();
    for (const n of notes) {
      noteCounts.set(n.subjectId, (noteCounts.get(n.subjectId) ?? 0) + 1);
    }

    const scopedSubjects = subjects
      .filter((s) =>
        activeSemesterId ? s.semesterId === activeSemesterId : activeSemesterIds.has(s.semesterId),
      )
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      .map(
        (s): HomeSubjectCard => ({
          ...s,
          chaptersCount: chapterCounts.get(s.id) ?? 0,
          notesCount: noteCounts.get(s.id) ?? 0,
        }),
      );

    const recentNotes: HomeRecentNote[] = notes
      .filter((n) => {
        const sub = subjectMap.get(n.subjectId);
        return Boolean(sub && activeSemesterIds.has(sub.semesterId));
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 4)
      .map((n) => {
        const sub = subjectMap.get(n.subjectId)!;
        return {
          ...n,
          semesterId: sub.semesterId,
          subjectName: sub.name,
          subjectColor: sub.colorToken,
        };
      });

    const upcomingReminders: HomeUpcomingReminder[] = reminders
      .filter((r) => !r.isCompleted && subjectMap.has(r.subjectId))
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
      .slice(0, 4)
      .map((r) => {
        const sub = subjectMap.get(r.subjectId)!;
        return {
          ...r,
          subjectName: sub.name,
          subjectColor: sub.colorToken,
        };
      });

    return {
      semestersCount: semesters.length,
      subjects: scopedSubjects,
      recentNotes,
      upcomingReminders,
    };
  }, [activeSemesterId]);
}
