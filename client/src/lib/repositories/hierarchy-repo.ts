import {
  isPurgedTimestamp,
  PURGED_SENTINEL_ISO,
  TRASH_RETENTION_DAYS,
  type Chapter,
  type CreateChapterInput,
  type CreateSemesterInput,
  type CreateSubjectInput,
  type Note,
  type Semester,
  type Subject,
  type UpdateChapterInput,
  type UpdateSemesterInput,
  type UpdateSubjectInput,
} from "@studa/shared";
import { studaDb, type SyncOutboxItem } from "../db/studa-db";

export type TrashEntityType = "semesters" | "subjects" | "chapters" | "notes";

export interface TrashItem {
  entity: TrashEntityType;
  id: string;
  title: string;
  subtitle: string;
  targetSubjectId?: string | null;
  deletedAt: string;
  daysRemaining: number;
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

function computeDaysRemaining(deletedAt: string): number {
  const deletedMs = new Date(deletedAt).getTime();
  const elapsedDays = Math.floor((Date.now() - deletedMs) / (24 * 60 * 60 * 1000));
  return Math.max(0, TRASH_RETENTION_DAYS - elapsedDays);
}

export async function createSemester(input: CreateSemesterInput): Promise<Semester> {
  const ts = nowIso();
  const id = newId();
  const semester: Semester = {
    id,
    name: input.name.trim(),
    startDate: input.startDate ?? null,
    endDate: input.endDate ?? null,
    isCurrent: input.isCurrent ?? false,
    isArchived: false,
    version: 1,
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };

  await studaDb.transaction("rw", studaDb.semesters, studaDb.syncOutbox, async () => {
    if (semester.isCurrent) {
      const currentRows = await studaDb.semesters
        .filter((s) => s.isCurrent && !s.deletedAt)
        .toArray();
      for (const row of currentRows) {
        const updated: Semester = { ...row, isCurrent: false, version: row.version + 1, updatedAt: ts };
        await studaDb.semesters.put(updated);
        await enqueue("semesters", row.id, "upsert", updated, row.version, ts);
      }
    }
    await studaDb.semesters.add(semester);
    await enqueue("semesters", semester.id, "upsert", semester, 0, ts);
  });

  return semester;
}

export async function updateSemester(id: string, patch: UpdateSemesterInput): Promise<Semester> {
  const ts = nowIso();
  return studaDb.transaction("rw", studaDb.semesters, studaDb.syncOutbox, async () => {
    const existing = await studaDb.semesters.get(id);
    if (!existing) {
      throw new Error("Không tìm thấy học kỳ.");
    }
    if (patch.isCurrent === true) {
      const currentRows = await studaDb.semesters
        .filter((s) => s.id !== id && s.isCurrent && !s.deletedAt)
        .toArray();
      for (const row of currentRows) {
        const cleared: Semester = { ...row, isCurrent: false, version: row.version + 1, updatedAt: ts };
        await studaDb.semesters.put(cleared);
        await enqueue("semesters", row.id, "upsert", cleared, row.version, ts);
      }
    }
    const updated: Semester = {
      ...existing,
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.startDate !== undefined ? { startDate: patch.startDate } : {}),
      ...(patch.endDate !== undefined ? { endDate: patch.endDate } : {}),
      ...(patch.isCurrent !== undefined ? { isCurrent: patch.isCurrent } : {}),
      ...(patch.isArchived !== undefined ? { isArchived: patch.isArchived } : {}),
      version: existing.version + 1,
      updatedAt: ts,
    };
    await studaDb.semesters.put(updated);
    await enqueue("semesters", id, "upsert", updated, existing.version, ts);
    return updated;
  });
}

export async function createSemesterAtPosition(
  input: CreateSemesterInput,
  insertAfterSemesterId?: string | null,
): Promise<Semester> {
  const updatedAt = nowIso();
  const id = newId();

  return studaDb.transaction("rw", studaDb.semesters, studaDb.syncOutbox, async () => {
    let createdAt = updatedAt;

    if (insertAfterSemesterId) {
      const allActive = (
        await studaDb.semesters.filter((s) => !s.deletedAt).toArray()
      ).sort((a, b) => {
        const byCreated = a.createdAt.localeCompare(b.createdAt);
        if (byCreated !== 0) return byCreated;
        return a.name.localeCompare(b.name, "vi");
      });
      const idx = allActive.findIndex((s) => s.id === insertAfterSemesterId);
      const anchor = idx !== -1 ? allActive[idx] : undefined;
      if (anchor) {
        const afterMs = Date.parse(anchor.createdAt);
        const nextRow = allActive[idx + 1];
        if (nextRow) {
          const nextMs = Date.parse(nextRow.createdAt);
          if (Number.isFinite(afterMs) && Number.isFinite(nextMs) && nextMs > afterMs + 2) {
            createdAt = new Date(Math.floor((afterMs + nextMs) / 2)).toISOString();
          } else if (Number.isFinite(afterMs)) {
            createdAt = new Date(afterMs + 1000).toISOString();
          }
        } else if (Number.isFinite(afterMs)) {
          createdAt = new Date(afterMs + 1000).toISOString();
        }
      }
    }

    const semester: Semester = {
      id,
      name: input.name.trim(),
      startDate: input.startDate ?? null,
      endDate: input.endDate ?? null,
      isCurrent: input.isCurrent ?? false,
      isArchived: false,
      version: 1,
      createdAt,
      updatedAt,
      deletedAt: null,
    };

    if (semester.isCurrent) {
      const currentRows = await studaDb.semesters
        .filter((s) => s.isCurrent && !s.deletedAt)
        .toArray();
      for (const row of currentRows) {
        const updated: Semester = {
          ...row,
          isCurrent: false,
          version: row.version + 1,
          updatedAt,
        };
        await studaDb.semesters.put(updated);
        await enqueue("semesters", row.id, "upsert", updated, row.version, updatedAt);
      }
    }

    await studaDb.semesters.add(semester);
    await enqueue("semesters", semester.id, "upsert", semester, 0, updatedAt);
    return semester;
  });
}

export async function moveSubjectToSemester(
  subjectId: string,
  targetSemesterId: string,
  targetIndex?: number,
): Promise<Subject> {
  const ts = nowIso();
  return studaDb.transaction(
    "rw",
    studaDb.semesters,
    studaDb.subjects,
    studaDb.syncOutbox,
    async () => {
      const existing = await studaDb.subjects.get(subjectId);
      if (!existing || existing.deletedAt) {
        throw new Error("Không tìm thấy môn học.");
      }
      const targetSem = await studaDb.semesters.get(targetSemesterId);
      if (!targetSem || targetSem.deletedAt) {
        throw new Error("Không tìm thấy học kỳ đích.");
      }

      const sourceSemesterId = existing.semesterId;
      const targetSiblings = (
        await studaDb.subjects
          .where("semesterId")
          .equals(targetSemesterId)
          .filter((s) => !s.deletedAt && s.id !== subjectId)
          .toArray()
      ).sort((a, b) => a.sortOrder - b.sortOrder);

      const insertAt =
        targetIndex === undefined
          ? targetSiblings.length
          : Math.max(0, Math.min(targetIndex, targetSiblings.length));

      const reorderedTarget: Subject[] = [
        ...targetSiblings.slice(0, insertAt),
        { ...existing, semesterId: targetSemesterId },
        ...targetSiblings.slice(insertAt),
      ];

      let movedResult: Subject = existing;

      for (let i = 0; i < reorderedTarget.length; i += 1) {
        const row = reorderedTarget[i];
        if (!row) continue;
        const isMoved = row.id === subjectId;
        const originalSemesterId = isMoved ? sourceSemesterId : row.semesterId;
        const originalSortOrder = isMoved ? existing.sortOrder : row.sortOrder;
        const changed =
          originalSemesterId !== targetSemesterId || originalSortOrder !== i;

        if (changed) {
          const updated: Subject = {
            ...row,
            semesterId: targetSemesterId,
            sortOrder: i,
            version: row.version + 1,
            updatedAt: ts,
          };
          await studaDb.subjects.put(updated);
          await enqueue("subjects", row.id, "upsert", updated, row.version, ts);
          if (isMoved) {
            movedResult = updated;
          }
        } else if (isMoved) {
          movedResult = row;
        }
      }

      if (sourceSemesterId !== targetSemesterId) {
        const sourceRemaining = (
          await studaDb.subjects
            .where("semesterId")
            .equals(sourceSemesterId)
            .filter((s) => !s.deletedAt)
            .toArray()
        ).sort((a, b) => a.sortOrder - b.sortOrder);

        for (let i = 0; i < sourceRemaining.length; i += 1) {
          const row = sourceRemaining[i];
          if (!row) continue;
          if (row.sortOrder !== i) {
            const updated: Subject = {
              ...row,
              sortOrder: i,
              version: row.version + 1,
              updatedAt: ts,
            };
            await studaDb.subjects.put(updated);
            await enqueue("subjects", row.id, "upsert", updated, row.version, ts);
          }
        }
      }

      return movedResult;
    },
  );
}

export async function createSubject(input: CreateSubjectInput): Promise<Subject> {
  const ts = nowIso();
  const id = newId();

  return studaDb.transaction("rw", studaDb.subjects, studaDb.syncOutbox, async () => {
    const siblings = await studaDb.subjects
      .where("semesterId")
      .equals(input.semesterId)
      .filter((s) => !s.deletedAt)
      .toArray();
    const maxOrder = siblings.reduce((max, s) => Math.max(max, s.sortOrder), -1);

    const subject: Subject = {
      id,
      semesterId: input.semesterId,
      name: input.name.trim(),
      code: (input.code ?? "").trim(),
      colorToken: input.colorToken ?? "cobalt",
      sortOrder: maxOrder + 1,
      version: 1,
      createdAt: ts,
      updatedAt: ts,
      deletedAt: null,
    };

    await studaDb.subjects.add(subject);
    await enqueue("subjects", id, "upsert", subject, 0, ts);
    return subject;
  });
}

export async function updateSubject(id: string, patch: UpdateSubjectInput): Promise<Subject> {
  const ts = nowIso();
  return studaDb.transaction("rw", studaDb.subjects, studaDb.syncOutbox, async () => {
    const existing = await studaDb.subjects.get(id);
    if (!existing) {
      throw new Error("Không tìm thấy môn học.");
    }
    const updated: Subject = {
      ...existing,
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.code !== undefined ? { code: patch.code.trim() } : {}),
      ...(patch.colorToken !== undefined ? { colorToken: patch.colorToken } : {}),
      ...(patch.sortOrder !== undefined ? { sortOrder: patch.sortOrder } : {}),
      version: existing.version + 1,
      updatedAt: ts,
    };
    await studaDb.subjects.put(updated);
    await enqueue("subjects", id, "upsert", updated, existing.version, ts);
    return updated;
  });
}

export async function createChapter(input: CreateChapterInput): Promise<Chapter> {
  const ts = nowIso();
  const id = newId();

  return studaDb.transaction("rw", studaDb.chapters, studaDb.syncOutbox, async () => {
    const siblings = await studaDb.chapters
      .where("subjectId")
      .equals(input.subjectId)
      .filter((c) => !c.deletedAt)
      .toArray();
    const maxOrder = siblings.reduce((max, c) => Math.max(max, c.sortOrder), -1);

    const chapter: Chapter = {
      id,
      subjectId: input.subjectId,
      title: input.title.trim(),
      sortOrder: maxOrder + 1,
      version: 1,
      createdAt: ts,
      updatedAt: ts,
      deletedAt: null,
    };

    await studaDb.chapters.add(chapter);
    await enqueue("chapters", id, "upsert", chapter, 0, ts);
    return chapter;
  });
}

export async function updateChapter(id: string, patch: UpdateChapterInput): Promise<Chapter> {
  const ts = nowIso();
  return studaDb.transaction("rw", studaDb.chapters, studaDb.syncOutbox, async () => {
    const existing = await studaDb.chapters.get(id);
    if (!existing) {
      throw new Error("Không tìm thấy chương.");
    }
    const updated: Chapter = {
      ...existing,
      ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
      ...(patch.sortOrder !== undefined ? { sortOrder: patch.sortOrder } : {}),
      version: existing.version + 1,
      updatedAt: ts,
    };
    await studaDb.chapters.put(updated);
    await enqueue("chapters", id, "upsert", updated, existing.version, ts);
    return updated;
  });
}

export async function getSubjectImpactCounts(subjectId: string): Promise<{
  chaptersCount: number;
  notesCount: number;
}> {
  const [chaptersCount, notesCount] = await Promise.all([
    studaDb.chapters
      .where("subjectId")
      .equals(subjectId)
      .filter((c) => !c.deletedAt)
      .count(),
    studaDb.notes
      .where("subjectId")
      .equals(subjectId)
      .filter((n) => !n.deletedAt)
      .count(),
  ]);
  return { chaptersCount, notesCount };
}

export async function getChapterImpactCounts(chapterId: string): Promise<{
  notesCount: number;
}> {
  const notesCount = await studaDb.notes
    .where("chapterId")
    .equals(chapterId)
    .filter((n) => !n.deletedAt)
    .count();
  return { notesCount };
}

export async function getSemesterImpactCounts(semesterId: string): Promise<{
  subjectsCount: number;
  chaptersCount: number;
  notesCount: number;
}> {
  const subjects = await studaDb.subjects
    .where("semesterId")
    .equals(semesterId)
    .filter((s) => !s.deletedAt)
    .toArray();
  const subjectIds = new Set(subjects.map((s) => s.id));
  const [chaptersCount, notesCount] = await Promise.all([
    studaDb.chapters
      .filter((c) => subjectIds.has(c.subjectId) && !c.deletedAt)
      .count(),
    studaDb.notes
      .filter((n) => subjectIds.has(n.subjectId) && !n.deletedAt)
      .count(),
  ]);
  return { subjectsCount: subjects.length, chaptersCount, notesCount };
}

export async function softDeleteSemesterCascade(semesterId: string): Promise<void> {
  const ts = nowIso();
  await studaDb.transaction(
    "rw",
    [studaDb.semesters, studaDb.subjects, studaDb.chapters, studaDb.notes, studaDb.syncOutbox],
    async () => {
      const semester = await studaDb.semesters.get(semesterId);
      if (!semester || semester.deletedAt) return;

      const updatedSemester: Semester = {
        ...semester,
        isCurrent: false,
        deletedAt: ts,
        updatedAt: ts,
        version: semester.version + 1,
      };
      await studaDb.semesters.put(updatedSemester);
      await enqueue("semesters", semester.id, "delete", updatedSemester, semester.version, ts);

      const subjects = await studaDb.subjects
        .where("semesterId")
        .equals(semesterId)
        .filter((s) => !s.deletedAt)
        .toArray();
      const subjectIds = new Set<string>();
      for (const s of subjects) {
        subjectIds.add(s.id);
        const updated: Subject = { ...s, deletedAt: ts, updatedAt: ts, version: s.version + 1 };
        await studaDb.subjects.put(updated);
        await enqueue("subjects", s.id, "delete", updated, s.version, ts);
      }

      const chapters = await studaDb.chapters
        .filter((c) => subjectIds.has(c.subjectId) && !c.deletedAt)
        .toArray();
      for (const c of chapters) {
        const updated: Chapter = { ...c, deletedAt: ts, updatedAt: ts, version: c.version + 1 };
        await studaDb.chapters.put(updated);
        await enqueue("chapters", c.id, "delete", updated, c.version, ts);
      }

      const notes = await studaDb.notes
        .filter((n) => subjectIds.has(n.subjectId) && !n.deletedAt)
        .toArray();
      for (const n of notes) {
        const updated: Note = { ...n, deletedAt: ts, updatedAt: ts, version: n.version + 1 };
        await studaDb.notes.put(updated);
        await enqueue("notes", n.id, "delete", updated, n.version, ts);
      }
    },
  );
}

export async function softDeleteSubjectCascade(subjectId: string): Promise<void> {
  const ts = nowIso();
  await studaDb.transaction(
    "rw",
    [studaDb.subjects, studaDb.chapters, studaDb.notes, studaDb.syncOutbox],
    async () => {
      const subject = await studaDb.subjects.get(subjectId);
      if (!subject || subject.deletedAt) return;

      const updatedSubject: Subject = {
        ...subject,
        deletedAt: ts,
        updatedAt: ts,
        version: subject.version + 1,
      };
      await studaDb.subjects.put(updatedSubject);
      await enqueue("subjects", subject.id, "delete", updatedSubject, subject.version, ts);

      const chapters = await studaDb.chapters
        .where("subjectId")
        .equals(subjectId)
        .filter((c) => !c.deletedAt)
        .toArray();
      for (const c of chapters) {
        const updated: Chapter = { ...c, deletedAt: ts, updatedAt: ts, version: c.version + 1 };
        await studaDb.chapters.put(updated);
        await enqueue("chapters", c.id, "delete", updated, c.version, ts);
      }

      const notes = await studaDb.notes
        .where("subjectId")
        .equals(subjectId)
        .filter((n) => !n.deletedAt)
        .toArray();
      for (const n of notes) {
        const updated: Note = { ...n, deletedAt: ts, updatedAt: ts, version: n.version + 1 };
        await studaDb.notes.put(updated);
        await enqueue("notes", n.id, "delete", updated, n.version, ts);
      }
    },
  );
}

export async function softDeleteChapterCascade(chapterId: string): Promise<void> {
  const ts = nowIso();
  await studaDb.transaction(
    "rw",
    [studaDb.chapters, studaDb.notes, studaDb.syncOutbox],
    async () => {
      const chapter = await studaDb.chapters.get(chapterId);
      if (!chapter || chapter.deletedAt) return;

      const updatedChapter: Chapter = {
        ...chapter,
        deletedAt: ts,
        updatedAt: ts,
        version: chapter.version + 1,
      };
      await studaDb.chapters.put(updatedChapter);
      await enqueue("chapters", chapter.id, "delete", updatedChapter, chapter.version, ts);

      const notes = await studaDb.notes
        .where("chapterId")
        .equals(chapterId)
        .filter((n) => !n.deletedAt)
        .toArray();
      for (const n of notes) {
        const updated: Note = { ...n, deletedAt: ts, updatedAt: ts, version: n.version + 1 };
        await studaDb.notes.put(updated);
        await enqueue("notes", n.id, "delete", updated, n.version, ts);
      }
    },
  );
}

export async function listTrashItems(): Promise<TrashItem[]> {
  const [semesters, subjects, chapters, notes] = await Promise.all([
    studaDb.semesters
      .filter((s) => s.deletedAt !== null && !isPurgedTimestamp(s.deletedAt))
      .toArray(),
    studaDb.subjects
      .filter((s) => s.deletedAt !== null && !isPurgedTimestamp(s.deletedAt))
      .toArray(),
    studaDb.chapters
      .filter((c) => c.deletedAt !== null && !isPurgedTimestamp(c.deletedAt))
      .toArray(),
    studaDb.notes
      .filter((n) => n.deletedAt !== null && !isPurgedTimestamp(n.deletedAt))
      .toArray(),
  ]);

  const deletedSemesterIds = new Set(semesters.map((s) => s.id));
  const deletedSubjectIds = new Set(subjects.map((s) => s.id));
  const deletedChapterIds = new Set(chapters.map((c) => c.id));

  const items: TrashItem[] = [];

  for (const s of semesters) {
    items.push({
      entity: "semesters",
      id: s.id,
      title: s.name,
      subtitle: "Học kỳ",
      targetSubjectId: null,
      deletedAt: s.deletedAt!,
      daysRemaining: computeDaysRemaining(s.deletedAt!),
    });
  }
  for (const s of subjects) {
    if (deletedSemesterIds.has(s.semesterId)) continue;
    items.push({
      entity: "subjects",
      id: s.id,
      title: s.name,
      subtitle: s.code ? `Môn học • ${s.code}` : "Môn học",
      targetSubjectId: s.id,
      deletedAt: s.deletedAt!,
      daysRemaining: computeDaysRemaining(s.deletedAt!),
    });
  }
  for (const c of chapters) {
    if (deletedSubjectIds.has(c.subjectId)) continue;
    items.push({
      entity: "chapters",
      id: c.id,
      title: c.title,
      subtitle: "Chương / Buổi học",
      targetSubjectId: c.subjectId,
      deletedAt: c.deletedAt!,
      daysRemaining: computeDaysRemaining(c.deletedAt!),
    });
  }
  for (const n of notes) {
    if (deletedSubjectIds.has(n.subjectId)) continue;
    if (n.chapterId && deletedChapterIds.has(n.chapterId)) continue;
    items.push({
      entity: "notes",
      id: n.id,
      title: n.title || "Ghi chú chưa đặt tên",
      subtitle: "Ghi chú",
      targetSubjectId: n.subjectId,
      deletedAt: n.deletedAt!,
      daysRemaining: computeDaysRemaining(n.deletedAt!),
    });
  }

  return items.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));
}

export async function restoreEntity(entity: TrashEntityType, id: string): Promise<void> {
  const ts = nowIso();
  await studaDb.transaction(
    "rw",
    [studaDb.semesters, studaDb.subjects, studaDb.chapters, studaDb.notes, studaDb.syncOutbox],
    async () => {
      if (entity === "semesters") {
        const semester = await studaDb.semesters.get(id);
        if (!semester) return;
        const restored: Semester = {
          ...semester,
          deletedAt: null,
          updatedAt: ts,
          version: semester.version + 1,
        };
        await studaDb.semesters.put(restored);
        await enqueue("semesters", semester.id, "upsert", restored, semester.version, ts);

        const subjects = await studaDb.subjects
          .where("semesterId")
          .equals(id)
          .filter((s) => s.deletedAt !== null)
          .toArray();
        const subjectIds = new Set(subjects.map((s) => s.id));
        for (const s of subjects) {
          const r: Subject = { ...s, deletedAt: null, updatedAt: ts, version: s.version + 1 };
          await studaDb.subjects.put(r);
          await enqueue("subjects", s.id, "upsert", r, s.version, ts);
        }
        const chapters = await studaDb.chapters
          .filter((c) => subjectIds.has(c.subjectId) && c.deletedAt !== null)
          .toArray();
        for (const c of chapters) {
          const r: Chapter = { ...c, deletedAt: null, updatedAt: ts, version: c.version + 1 };
          await studaDb.chapters.put(r);
          await enqueue("chapters", c.id, "upsert", r, c.version, ts);
        }
        const notes = await studaDb.notes
          .filter((n) => subjectIds.has(n.subjectId) && n.deletedAt !== null)
          .toArray();
        for (const n of notes) {
          const r: Note = { ...n, deletedAt: null, updatedAt: ts, version: n.version + 1 };
          await studaDb.notes.put(r);
          await enqueue("notes", n.id, "upsert", r, n.version, ts);
        }
        return;
      }

      if (entity === "subjects") {
        const subject = await studaDb.subjects.get(id);
        if (!subject) return;
        const parentSemester = await studaDb.semesters.get(subject.semesterId);
        if (parentSemester?.deletedAt) {
          const rs: Semester = {
            ...parentSemester,
            deletedAt: null,
            updatedAt: ts,
            version: parentSemester.version + 1,
          };
          await studaDb.semesters.put(rs);
          await enqueue("semesters", parentSemester.id, "upsert", rs, parentSemester.version, ts);
        }
        const restored: Subject = {
          ...subject,
          deletedAt: null,
          updatedAt: ts,
          version: subject.version + 1,
        };
        await studaDb.subjects.put(restored);
        await enqueue("subjects", subject.id, "upsert", restored, subject.version, ts);

        const chapters = await studaDb.chapters
          .where("subjectId")
          .equals(id)
          .filter((c) => c.deletedAt !== null)
          .toArray();
        for (const c of chapters) {
          const r: Chapter = { ...c, deletedAt: null, updatedAt: ts, version: c.version + 1 };
          await studaDb.chapters.put(r);
          await enqueue("chapters", c.id, "upsert", r, c.version, ts);
        }

        const notes = await studaDb.notes
          .where("subjectId")
          .equals(id)
          .filter((n) => n.deletedAt !== null)
          .toArray();
        for (const n of notes) {
          const r: Note = { ...n, deletedAt: null, updatedAt: ts, version: n.version + 1 };
          await studaDb.notes.put(r);
          await enqueue("notes", n.id, "upsert", r, n.version, ts);
        }
        return;
      }

      if (entity === "chapters") {
        const chapter = await studaDb.chapters.get(id);
        if (!chapter) return;
        const restored: Chapter = {
          ...chapter,
          deletedAt: null,
          updatedAt: ts,
          version: chapter.version + 1,
        };
        await studaDb.chapters.put(restored);
        await enqueue("chapters", chapter.id, "upsert", restored, chapter.version, ts);

        const notes = await studaDb.notes
          .where("chapterId")
          .equals(id)
          .filter((n) => n.deletedAt !== null)
          .toArray();
        for (const n of notes) {
          const r: Note = { ...n, deletedAt: null, updatedAt: ts, version: n.version + 1 };
          await studaDb.notes.put(r);
          await enqueue("notes", n.id, "upsert", r, n.version, ts);
        }
        return;
      }

      const note = await studaDb.notes.get(id);
      if (!note) return;
      const restored: Note = {
        ...note,
        deletedAt: null,
        updatedAt: ts,
        version: note.version + 1,
      };
      await studaDb.notes.put(restored);
      await enqueue("notes", note.id, "upsert", restored, note.version, ts);
    },
  );
}

export async function purgeEntityPermanently(
  entity: TrashEntityType,
  id: string,
): Promise<void> {
  const ts = nowIso();
  await studaDb.transaction(
    "rw",
    [studaDb.semesters, studaDb.subjects, studaDb.chapters, studaDb.notes, studaDb.syncOutbox],
    async () => {
      const rootRow =
        entity === "semesters"
          ? await studaDb.semesters.get(id)
          : entity === "subjects"
            ? await studaDb.subjects.get(id)
            : entity === "chapters"
              ? await studaDb.chapters.get(id)
              : await studaDb.notes.get(id);

      await enqueue(
        entity,
        id,
        "purge",
        { id, deletedAt: PURGED_SENTINEL_ISO, updatedAt: ts },
        rootRow?.version ?? 0,
        ts,
      );

      if (entity === "semesters") {
        const subjects = await studaDb.subjects.where("semesterId").equals(id).toArray();
        const subjectIds = subjects.map((s) => s.id);
        for (const sid of subjectIds) {
          await studaDb.chapters.where("subjectId").equals(sid).delete();
          await studaDb.notes.where("subjectId").equals(sid).delete();
        }
        await studaDb.subjects.where("semesterId").equals(id).delete();
        await studaDb.semesters.delete(id);
        return;
      }
      if (entity === "subjects") {
        await studaDb.chapters.where("subjectId").equals(id).delete();
        await studaDb.notes.where("subjectId").equals(id).delete();
        await studaDb.subjects.delete(id);
        return;
      }
      if (entity === "chapters") {
        await studaDb.notes.where("chapterId").equals(id).delete();
        await studaDb.chapters.delete(id);
        return;
      }
      await studaDb.notes.delete(id);
    },
  );
}

export async function purgeAllTrashPermanently(): Promise<number> {
  const items = await listTrashItems();
  for (const item of items) {
    await purgeEntityPermanently(item.entity, item.id);
  }
  return items.length;
}
