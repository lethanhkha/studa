import { useLiveQuery } from "dexie-react-hooks";
import type { Chapter, Semester, Subject } from "@studa/shared";
import { sortSemestersChronologically } from "../../lib/curriculum/curriculum-helpers";
import { studaDb } from "../../lib/db/studa-db";
import { listTrashItems, type TrashItem } from "../../lib/repositories/hierarchy-repo";

export interface SubjectWithChapters {
  subject: Subject;
  chapters: Chapter[];
}

export interface AllSubjectsWithStats {
  subjects: Subject[];
  chapterCounts: Record<string, number>;
  noteCounts: Record<string, number>;
}

export function useSemesters(includeArchived: boolean): Semester[] | undefined {
  return useLiveQuery(async () => {
    const rows = await studaDb.semesters
      .filter((s) => !s.deletedAt && (includeArchived || !s.isArchived))
      .toArray();
    return sortSemestersChronologically(rows);
  }, [includeArchived]);
}

export function useAllSubjectsWithStats(): AllSubjectsWithStats | undefined {
  return useLiveQuery(async () => {
    const [subjects, chapters, notes] = await Promise.all([
      studaDb.subjects.filter((s) => !s.deletedAt).sortBy("sortOrder"),
      studaDb.chapters.filter((c) => !c.deletedAt).toArray(),
      studaDb.notes.filter((n) => !n.deletedAt).toArray(),
    ]);
    const chapterCounts: Record<string, number> = {};
    for (const ch of chapters) {
      chapterCounts[ch.subjectId] = (chapterCounts[ch.subjectId] ?? 0) + 1;
    }
    const noteCounts: Record<string, number> = {};
    for (const n of notes) {
      noteCounts[n.subjectId] = (noteCounts[n.subjectId] ?? 0) + 1;
    }
    return { subjects, chapterCounts, noteCounts };
  }, []);
}

export function useSubjectTree(
  semesterId: string | null,
): SubjectWithChapters[] | undefined {
  return useLiveQuery(async () => {
    if (!semesterId) return [];
    const subjects = await studaDb.subjects
      .where("semesterId")
      .equals(semesterId)
      .filter((s) => !s.deletedAt)
      .sortBy("sortOrder");

    const chapters = await studaDb.chapters
      .filter((c) => !c.deletedAt)
      .sortBy("sortOrder");

    const chapterMap = new Map<string, Chapter[]>();
    for (const ch of chapters) {
      const list = chapterMap.get(ch.subjectId) ?? [];
      list.push(ch);
      chapterMap.set(ch.subjectId, list);
    }

    return subjects.map((subject) => ({
      subject,
      chapters: chapterMap.get(subject.id) ?? [],
    }));
  }, [semesterId]);
}

export function useTrashItems(): TrashItem[] | undefined {
  return useLiveQuery(() => listTrashItems(), []);
}

export function usePendingOutboxCount(): number {
  return useLiveQuery(() => studaDb.syncOutbox.count(), []) ?? 0;
}
