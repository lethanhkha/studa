import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { studaDb } from "../src/lib/db/studa-db";
import { createChapter, createSemester, createSubject } from "../src/lib/repositories/hierarchy-repo";
import { assignTagToNote, createNote, findOrCreateTag, softDeleteNote, toggleNotePin } from "../src/lib/repositories/note-repo";
import {
  highlightMatches,
  normalizeVietnamese,
  searchNotesOffline,
} from "../src/lib/search/vietnamese-search";

describe("S4 Offline Vietnamese Search — TC-10", () => {
  beforeEach(async () => {
    await studaDb.delete();
    await studaDb.open();
  });

  it("TC-10: finds diacritic-insensitive Vietnamese keywords with filters in under 100ms", async () => {
    const sem = await createSemester({ name: "HK1 2026-2027", isCurrent: true });
    const subA = await createSubject({ semesterId: sem.id, name: "Cấu trúc dữ liệu" });
    const subB = await createSubject({ semesterId: sem.id, name: "Mạng máy tính" });
    const ch1 = await createChapter({ subjectId: subA.id, title: "Chương 3" });

    const noteTree = await createNote({
      subjectId: subA.id,
      chapterId: ch1.id,
      title: "Cây nhị phân tìm kiếm (BST)",
      contentText: "Độ phức tạp chèn và tìm kiếm trung bình O(log n). Đính kèm slide PDF.",
    });
    const tag = await findOrCreateTag({ name: "Cấu trúc dữ liệu" });
    await assignTagToNote(noteTree.id, tag.id);
    await studaDb.attachments.add({
      id: crypto.randomUUID(),
      noteId: noteTree.id,
      kind: "pdf",
      originalName: "bst.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1024,
      storageKey: "bst.pdf",
      sha256: "abc",
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
    });

    const noteImg = await createNote({
      subjectId: subB.id,
      title: "Mô hình OSI 7 tầng",
      contentText: "Ảnh chụp bảng bài giảng tầng Transport.",
    });
    await toggleNotePin(noteImg.id);
    await studaDb.attachments.add({
      id: crypto.randomUUID(),
      noteId: noteImg.id,
      kind: "image",
      originalName: "osi.png",
      mimeType: "image/png",
      sizeBytes: 2048,
      storageKey: "osi.png",
      sha256: "def",
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
    });

    const noteDeleted = await createNote({
      subjectId: subA.id,
      title: "Cây nhị phân đã xóa",
      contentText: "Không được xuất hiện trong kết quả.",
    });
    await softDeleteNote(noteDeleted.id);

    expect(normalizeVietnamese("Cây Nhị Phân Đẹp")).toBe("cay nhi phan dep");

    const startedAt = performance.now();
    const hits = await searchNotesOffline("cay nhi phan", { hasPdf: true });
    const elapsedMs = performance.now() - startedAt;

    expect(elapsedMs).toBeLessThan(100);
    expect(hits).toHaveLength(1);
    expect(hits[0]?.noteId).toBe(noteTree.id);
    expect(hits[0]?.hasPdf).toBe(true);
    expect(hits[0]?.tags).toContain("Cấu trúc dữ liệu");

    const segments = highlightMatches("Cây nhị phân tìm kiếm", "cay nhi phan");
    const matchedText = segments
      .filter((s) => s.matched)
      .map((s) => s.text)
      .join("");
    expect(matchedText).toBe("Cây nhị phân");

    const pinnedHits = await searchNotesOffline("", { pinnedOnly: true });
    expect(pinnedHits.map((i) => i.noteId)).toEqual([noteImg.id]);

    const imgHits = await searchNotesOffline("", { hasImage: true });
    expect(imgHits.map((i) => i.noteId)).toEqual([noteImg.id]);

    const subjectHits = await searchNotesOffline("", { subjectId: subA.id });
    expect(subjectHits.map((i) => i.noteId)).toEqual([noteTree.id]);
  });
});
