import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  groupSemestersByAcademicYear,
  sortSemestersChronologically,
} from "../src/lib/curriculum/curriculum-helpers";
import { studaDb } from "../src/lib/db/studa-db";
import {
  createChapter,
  createSemester,
  createSemesterAtPosition,
  createSubject,
  listTrashItems,
  moveSubjectToSemester,
  restoreEntity,
  softDeleteSubjectCascade,
  updateSemester,
} from "../src/lib/repositories/hierarchy-repo";

describe("S1 Hierarchy & 30-day Trash — TC-04 & TC-05", () => {
  beforeEach(async () => {
    await studaDb.semesters.clear();
    await studaDb.subjects.clear();
    await studaDb.chapters.clear();
    await studaDb.notes.clear();
    await studaDb.syncOutbox.clear();
  });

  it("TC-04: creates semester -> subject (color) -> 2 chapters offline and queues sync_outbox", async () => {
    const sem = await createSemester({
      name: "HK1 2026-2027",
      isCurrent: true,
    });
    const subject = await createSubject({
      semesterId: sem.id,
      name: "Cấu trúc dữ liệu & Giải thuật",
      code: "CTDL",
      colorToken: "teal",
    });
    const ch1 = await createChapter({
      subjectId: subject.id,
      title: "Chương 1: Độ phức tạp thuật toán",
    });
    const ch2 = await createChapter({
      subjectId: subject.id,
      title: "Chương 2: Cây nhị phân",
    });

    const storedSubject = await studaDb.subjects.get(subject.id);
    expect(storedSubject?.colorToken).toBe("teal");
    expect(storedSubject?.name).toBe("Cấu trúc dữ liệu & Giải thuật");

    const chapters = await studaDb.chapters
      .where("subjectId")
      .equals(subject.id)
      .sortBy("sortOrder");
    expect(chapters.map((c) => c.id)).toEqual([ch1.id, ch2.id]);
    expect(chapters.map((c) => c.sortOrder)).toEqual([0, 1]);

    const outboxCount = await studaDb.syncOutbox.count();
    expect(outboxCount).toBe(4);
  });

  it("TC-05: soft-deletes subject with 2 chapters & 5 notes into 30-day trash and restores intact", async () => {
    const sem = await createSemester({ name: "HK1 2026-2027", isCurrent: true });
    const subject = await createSubject({
      semesterId: sem.id,
      name: "Xác suất thống kê",
      colorToken: "emerald",
    });
    const ch1 = await createChapter({ subjectId: subject.id, title: "Chương 1" });
    const ch2 = await createChapter({ subjectId: subject.id, title: "Chương 2" });

    const ts = new Date().toISOString();
    for (let i = 0; i < 5; i += 1) {
      await studaDb.notes.add({
        id: crypto.randomUUID(),
        subjectId: subject.id,
        chapterId: i < 3 ? ch1.id : ch2.id,
        title: `Ghi chú ${i + 1}`,
        contentJson: { type: "doc", content: [] },
        contentText: `Nội dung ${i + 1}`,
        isPinned: false,
        isArchived: false,
        isConflictCopy: false,
        conflictSourceId: null,
        version: 1,
        createdAt: ts,
        updatedAt: ts,
        deletedAt: null,
      });
    }

    await softDeleteSubjectCascade(subject.id);

    const activeSubjects = await studaDb.subjects.filter((s) => !s.deletedAt).count();
    const activeChapters = await studaDb.chapters.filter((c) => !c.deletedAt).count();
    const activeNotes = await studaDb.notes.filter((n) => !n.deletedAt).count();
    expect(activeSubjects).toBe(0);
    expect(activeChapters).toBe(0);
    expect(activeNotes).toBe(0);

    const trash = await listTrashItems();
    expect(trash).toHaveLength(1);
    expect(trash[0]?.entity).toBe("subjects");
    expect(trash[0]?.id).toBe(subject.id);
    expect(trash[0]?.daysRemaining).toBe(30);

    await restoreEntity("subjects", subject.id);

    expect(await studaDb.subjects.filter((s) => !s.deletedAt).count()).toBe(1);
    expect(await studaDb.chapters.filter((c) => !c.deletedAt).count()).toBe(2);
    expect(await studaDb.notes.filter((n) => !n.deletedAt).count()).toBe(5);
    expect(await listTrashItems()).toHaveLength(0);
  });

  it("archives old semester and hides it from non-archived list", async () => {
    const sem = await createSemester({ name: "HK2 2025-2026" });
    await updateSemester(sem.id, { isArchived: true });

    const active = await studaDb.semesters
      .filter((s) => !s.deletedAt && !s.isArchived)
      .toArray();
    const all = await studaDb.semesters.filter((s) => !s.deletedAt).toArray();

    expect(active).toHaveLength(0);
    expect(all).toHaveLength(1);
    expect(all[0]?.isArchived).toBe(true);
  });

  it("moves subject across semesters preserving chapters & notes and normalizing sortOrder", async () => {
    const sem1 = await createSemester({ name: "Học kỳ 7" });
    const sem2 = await createSemester({ name: "Học kỳ 8", isCurrent: true });

    const subA = await createSubject({ semesterId: sem1.id, name: "Môn A" });
    const subB = await createSubject({ semesterId: sem1.id, name: "Môn B" });
    const subC = await createSubject({ semesterId: sem2.id, name: "Môn C" });

    const ch = await createChapter({ subjectId: subA.id, title: "Chương 1" });
    const ts = new Date().toISOString();
    await studaDb.notes.add({
      id: crypto.randomUUID(),
      subjectId: subA.id,
      chapterId: ch.id,
      title: "Bài giảng tuần 1",
      contentJson: { type: "doc", content: [] },
      contentText: "Nội dung",
      isPinned: false,
      isArchived: false,
      isConflictCopy: false,
      conflictSourceId: null,
      version: 1,
      createdAt: ts,
      updatedAt: ts,
      deletedAt: null,
    });

    await studaDb.syncOutbox.clear();

    const moved = await moveSubjectToSemester(subA.id, sem2.id, 0);
    expect(moved.semesterId).toBe(sem2.id);
    expect(moved.sortOrder).toBe(0);

    const sem1Subjects = (
      await studaDb.subjects.where("semesterId").equals(sem1.id).sortBy("sortOrder")
    );
    expect(sem1Subjects.map((s) => s.id)).toEqual([subB.id]);
    expect(sem1Subjects[0]?.sortOrder).toBe(0);

    const sem2Subjects = (
      await studaDb.subjects.where("semesterId").equals(sem2.id).sortBy("sortOrder")
    );
    expect(sem2Subjects.map((s) => s.id)).toEqual([subA.id, subC.id]);
    expect(sem2Subjects.map((s) => s.sortOrder)).toEqual([0, 1]);

    // 100% chapters & notes preserved
    expect(await studaDb.chapters.where("subjectId").equals(subA.id).count()).toBe(1);
    expect(await studaDb.notes.where("subjectId").equals(subA.id).count()).toBe(1);

    // Outbox recorded updates for subA, subC, subB
    const outbox = await studaDb.syncOutbox.toArray();
    expect(outbox.length).toBe(3);
  });

  it("reorders subject within the same semester cleanly", async () => {
    const sem = await createSemester({ name: "Học kỳ 8", isCurrent: true });
    const subA = await createSubject({ semesterId: sem.id, name: "Môn A" });
    const subB = await createSubject({ semesterId: sem.id, name: "Môn B" });
    const subC = await createSubject({ semesterId: sem.id, name: "Môn C" });

    await moveSubjectToSemester(subC.id, sem.id, 0);

    const list = await studaDb.subjects
      .where("semesterId")
      .equals(sem.id)
      .sortBy("sortOrder");
    expect(list.map((s) => s.id)).toEqual([subC.id, subA.id, subB.id]);
    expect(list.map((s) => s.sortOrder)).toEqual([0, 1, 2]);
  });

  it("inserts HK3 (Hè) between Học kỳ 8 and Học kỳ 9 and groups under Năm 4", async () => {
    const t7 = "2026-01-01T00:00:00.000Z";
    const t8 = "2026-02-01T00:00:00.000Z";
    const t9 = "2026-04-01T00:00:00.000Z";

    const hk7 = {
      id: crypto.randomUUID(),
      name: "Học kỳ 7",
      startDate: null,
      endDate: null,
      isCurrent: false,
      isArchived: false,
      version: 1,
      createdAt: t7,
      updatedAt: t7,
      deletedAt: null,
    };
    const hk8 = { ...hk7, id: crypto.randomUUID(), name: "Học kỳ 8", isCurrent: true, createdAt: t8, updatedAt: t8 };
    const hk9 = { ...hk7, id: crypto.randomUUID(), name: "Học kỳ 9", isCurrent: false, createdAt: t9, updatedAt: t9 };
    await studaDb.semesters.bulkAdd([hk7, hk8, hk9]);

    const summer = await createSemesterAtPosition(
      { name: "HK3 (Hè) — Năm 4", isCurrent: false },
      hk8.id,
    );

    const all = sortSemestersChronologically(await studaDb.semesters.toArray());
    expect(all.map((s) => s.name)).toEqual([
      "Học kỳ 7",
      "Học kỳ 8",
      "HK3 (Hè) — Năm 4",
      "Học kỳ 9",
    ]);

    const groups = groupSemestersByAcademicYear(all);
    expect(groups.map((g) => g.label)).toEqual(["Năm 4", "Năm 5"]);
    expect(groups[0]?.hasSummerSemester).toBe(true);
    expect(groups[0]?.semesters.map((s) => s.semester.id)).toEqual([
      hk7.id,
      hk8.id,
      summer.id,
    ]);
    expect(groups[0]?.semesters[2]?.isSummer).toBe(true);
    expect(groups[0]?.semesters[2]?.slot).toBe(3);
  });
});
