import { useLiveQuery } from "dexie-react-hooks";
import type { Chapter, Semester, Subject } from "@studa/shared";
import { studaDb } from "../../lib/db/studa-db";
import { listTrashItems, type TrashItem } from "../../lib/repositories/hierarchy-repo";

export interface SubjectWithChapters {
  subject: Subject;
  chapters: Chapter[];
}

export function useSemesters(includeArchived: boolean): Semester[] | undefined {
  return useLiveQuery(async () => {
    const rows = await studaDb.semesters
      .filter((s) => !s.deletedAt && (includeArchived || !s.isArchived))
      .toArray();
    return rows.sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [includeArchived]);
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
