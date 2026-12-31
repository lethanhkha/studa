import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { extractPlainText } from "../src/lib/editor/extract-plain-text";
import { studaDb } from "../src/lib/db/studa-db";
import {
  createChapter,
  createSemester,
  createSubject,
  listTrashItems,
  restoreEntity,
} from "../src/lib/repositories/hierarchy-repo";
import {
  assignTagToNote,
  createNote,
  findOrCreateTag,
  getNoteTags,
  listNotesForScope,
  removeTagFromNote,
  slugifyTag,
  softDeleteNote,
  toggleNoteArchive,
  toggleNotePin,
  updateNote,
  countArchivedNotesForScope,
} from "../src/lib/repositories/note-repo";

function makeDoc() {
  return {
    type: "doc",
    content: [
      {
        type: "heading",
        attrs: { level: 1 },
        content: [{ type: "text", text: "Độ phức tạp thuật toán" }],
      },
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Công thức   tổng quát: " },
          { type: "mathInline", attrs: { latex: "O(n \\log n)" } },
        ],
      },
      {
        type: "image",
        attrs: { alt: "Ảnh bảng minh họa" },
      },
      {
        type: "taskList",
        content: [
          {
            type: "taskItem",
            attrs: { checked: false },
            content: [
              { type: "paragraph", content: [{ type: "text", text: "Ôn bài 1" }] },
            ],
          },
        ],
      },
      {
        type: "codeBlock",
        attrs: { language: "typescript" },
        content: [{ type: "text", text: "function solve(n: number) { return n; }" }],
      },
      {
        type: "mathBlock",
        attrs: { latex: "\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}" },
      },
    ],
  };
}

describe("S2 Notes Editor & Repository — TC-06 & TC-07", () => {
  beforeEach(async () => {
    await Promise.all([
      studaDb.semesters.clear(),
      studaDb.subjects.clear(),
      studaDb.chapters.clear(),
      studaDb.notes.clear(),
      studaDb.tags.clear(),
      studaDb.noteTags.clear(),
      studaDb.syncOutbox.clear(),
    ]);
  });

  it("TC-06: extracts plain text recursively and persists note create/update into Dexie", async () => {
    const doc = makeDoc();
    const text = extractPlainText(doc);

    expect(text).toContain("Độ phức tạp thuật toán");
    expect(text).toContain("O(n \\log n)");
    expect(text).toContain("Ảnh bảng minh họa");
    expect(text).toContain("Ôn bài 1");
    expect(text).toContain("function solve(n: number) { return n; }");
    expect(text).toContain("\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}");
    expect(text).toContain("Công thức tổng quát:");
    expect(text.split("\n").length).toBeGreaterThan(3);

    const sem = await createSemester({ name: "HK1 2026-2027", isCurrent: true });
    const subject = await createSubject({ semesterId: sem.id, name: "Cấu trúc dữ liệu" });
    const chapter = await createChapter({ subjectId: subject.id, title: "Chương 1" });

    const created = await createNote({
      subjectId: subject.id,
      chapterId: chapter.id,
      title: "  Ghi chú thuật toán  ",
      contentJson: doc,
      contentText: text,
    });

    const stored = await studaDb.notes.get(created.id);
    expect(stored).toBeDefined();
    expect(stored?.title).toBe("Ghi chú thuật toán");
    expect(stored?.contentJson).toEqual(doc);
    expect(stored?.contentText).toBe(text);
    expect(stored?.version).toBe(1);
    expect(stored?.isPinned).toBe(false);
    expect(stored?.deletedAt).toBeNull();

    const nextDoc = {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Nội dung cập nhật" }] },
      ],
    };
    const nextText = extractPlainText(nextDoc);
    const updated = await updateNote(created.id, {
      title: "Ghi chú đã sửa",
      contentJson: nextDoc,
      contentText: nextText,
    });

    expect(updated.version).toBe(2);
    expect(updated.title).toBe("Ghi chú đã sửa");
    expect(updated.contentText).toBe("Nội dung cập nhật");
    const storedUpdated = await studaDb.notes.get(created.id);
    expect(storedUpdated?.contentText).toBe("Nội dung cập nhật");
    expect(storedUpdated?.version).toBe(2);

    const outbox = await studaDb.syncOutbox.where("entity").equals("notes").toArray();
    expect(outbox).toHaveLength(2);
    expect(outbox.every((item) => item.operation === "upsert")).toBe(true);
    expect(outbox.map((item) => item.baseVersion)).toEqual([0, 1]);
  });

  it("TC-07: pins sort first, supports Vietnamese tags with removal, and restores soft-deleted note", async () => {
    expect(slugifyTag("Toán Rời Rạc")).toBe("toan-roi-rac");
    expect(slugifyTag("Đại số tuyến tính")).toBe("dai-so-tuyen-tinh");
    expect(slugifyTag("ĐỀ CƯƠNG")).toBe("de-cuong");

    const sem = await createSemester({ name: "HK1 2026-2027", isCurrent: true });
    const subject = await createSubject({ semesterId: sem.id, name: "Toán rời rạc" });

    const noteA = await createNote({ subjectId: subject.id, title: "Ghi chú A" });
    const noteB = await createNote({ subjectId: subject.id, title: "Ghi chú B" });
    const noteC = await createNote({ subjectId: subject.id, title: "Ghi chú C" });

    await studaDb.notes.update(noteA.id, { updatedAt: "2026-12-29T10:00:00.000Z" });
    await studaDb.notes.update(noteB.id, { updatedAt: "2026-12-29T12:00:00.000Z" });
    await studaDb.notes.update(noteC.id, { updatedAt: "2026-12-29T11:00:00.000Z" });

    const beforePin = await listNotesForScope({ subjectId: subject.id });
    expect(beforePin.map((n) => n.id)).toEqual([noteB.id, noteC.id, noteA.id]);

    await toggleNotePin(noteA.id);
    const afterPin = await listNotesForScope({ subjectId: subject.id });
    expect(afterPin[0]?.id).toBe(noteA.id);
    expect(afterPin[0]?.isPinned).toBe(true);
    expect(afterPin.slice(1).map((n) => n.id)).toEqual([noteB.id, noteC.id]);

    const tag1 = await findOrCreateTag({ name: "Toán rời rạc" });
    const tag2 = await findOrCreateTag({ name: "Đại số tuyến tính" });
    expect(tag1.slug).toBe("toan-roi-rac");
    expect(tag2.slug).toBe("dai-so-tuyen-tinh");
    const tag1Again = await findOrCreateTag({ name: "Toán rời rạc" });
    expect(tag1Again.id).toBe(tag1.id);
    expect(await studaDb.tags.count()).toBe(2);

    await assignTagToNote(noteA.id, tag1.id);
    await assignTagToNote(noteA.id, tag2.id);
    expect((await getNoteTags(noteA.id)).map((t) => t.id).sort()).toEqual(
      [tag1.id, tag2.id].sort(),
    );

    await removeTagFromNote(noteA.id, tag1.id);
    expect((await getNoteTags(noteA.id)).map((t) => t.id)).toEqual([tag2.id]);

    const outboxBeforeDelete = await studaDb.syncOutbox.count();
    await softDeleteNote(noteB.id);
    const deleted = await studaDb.notes.get(noteB.id);
    expect(deleted?.deletedAt).not.toBeNull();
    expect((await listNotesForScope({ subjectId: subject.id })).map((n) => n.id)).not.toContain(
      noteB.id,
    );

    const trash = await listTrashItems();
    expect(trash.some((item) => item.entity === "notes" && item.id === noteB.id)).toBe(true);
    expect(await studaDb.syncOutbox.count()).toBeGreaterThan(outboxBeforeDelete);

    await restoreEntity("notes", noteB.id);
    const restored = await studaDb.notes.get(noteB.id);
    expect(restored?.deletedAt).toBeNull();
    expect((await listNotesForScope({ subjectId: subject.id })).map((n) => n.id)).toContain(
      noteB.id,
    );
    expect(await listTrashItems()).toHaveLength(0);
  });

  it("archives and restores a note while hiding it from default list and queueing syncOutbox", async () => {
    const sem = await createSemester({ name: "HK1 2026-2027", isCurrent: true });
    const subject = await createSubject({ semesterId: sem.id, name: "Công nghệ mới" });
    const note = await createNote({
      subjectId: subject.id,
      title: "Ghi chú ôn tập",
      isPinned: true,
    });

    await studaDb.syncOutbox.clear();

    const archived = await toggleNoteArchive(note.id);
    expect(archived.isArchived).toBe(true);
    expect(archived.isPinned).toBe(false);

    expect(await listNotesForScope({ subjectId: subject.id })).toHaveLength(0);
    expect(
      (await listNotesForScope({ subjectId: subject.id, includeArchived: true })).map((n) => n.id),
    ).toEqual([note.id]);
    expect(await countArchivedNotesForScope({ subjectId: subject.id })).toBe(1);
    expect(await studaDb.syncOutbox.count()).toBe(1);

    const unarchived = await toggleNoteArchive(note.id);
    expect(unarchived.isArchived).toBe(false);
    expect((await listNotesForScope({ subjectId: subject.id })).map((n) => n.id)).toEqual([
      note.id,
    ]);
    expect(await countArchivedNotesForScope({ subjectId: subject.id })).toBe(0);
  });
});
