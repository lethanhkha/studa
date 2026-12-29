import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { studaDb } from "../src/lib/db/studa-db";
import {
  createChapter,
  createSemester,
  createSubject,
  listTrashItems,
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
});
