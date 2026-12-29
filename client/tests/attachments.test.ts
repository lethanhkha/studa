import "fake-indexeddb/auto";
import { MAX_PDF_BYTES } from "@studa/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { studaDb } from "../src/lib/db/studa-db";
import { extractPlainText } from "../src/lib/editor/extract-plain-text";
import {
  AttachmentValidationError,
  getAttachmentBlob,
  saveAttachmentOfflineFirst,
  softDeleteAttachment,
} from "../src/lib/repositories/attachment-repo";
import { createSemester, createSubject } from "../src/lib/repositories/hierarchy-repo";
import { createNote } from "../src/lib/repositories/note-repo";

const VALID_PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

const VALID_PDF_BYTES = new TextEncoder().encode("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n");

describe("S3 Client Attachments — TC-08 & TC-09", () => {
  beforeEach(async () => {
    await studaDb.delete();
    await studaDb.open();
    Object.defineProperty(globalThis, "navigator", {
      value: { onLine: false },
      configurable: true,
    });
    vi.restoreAllMocks();
  });

  it("TC-08: saves valid PNG and PDF offline, reads back from fileCache without network, and extracts attachment names", async () => {
    const sem = await createSemester({ name: "HK1 2026-2027", isCurrent: true });
    const sub = await createSubject({ semesterId: sem.id, name: "CTDL & GT" });
    const note = await createNote({
      subjectId: sub.id,
      title: "Cây nhị phân",
      contentJson: { type: "doc", content: [] },
    });

    const pngFile = new File([VALID_PNG_BYTES], "bang-buoi-3.png", { type: "image/png" });
    const pdfFile = new File([VALID_PDF_BYTES], "slide-cay-nhi-phan.pdf", {
      type: "application/pdf",
    });

    const savedPng = await saveAttachmentOfflineFirst(note.id, pngFile);
    const savedPdf = await saveAttachmentOfflineFirst(note.id, pdfFile);

    expect(savedPng.kind).toBe("image");
    expect(savedPdf.kind).toBe("pdf");
    expect(await studaDb.attachments.count()).toBe(2);
    expect(await studaDb.fileCache.count()).toBe(2);
    expect((await studaDb.syncOutbox.where("entity").equals("attachments").toArray()).length).toBe(2);

    const offlinePng = await getAttachmentBlob(savedPng.id);
    expect(offlinePng).not.toBeNull();
    expect(offlinePng?.mimeType).toBe("image/png");
    expect(new Uint8Array(await offlinePng!.blob.arrayBuffer())).toEqual(VALID_PNG_BYTES);

    const offlinePdf = await getAttachmentBlob(savedPdf.id);
    expect(offlinePdf).not.toBeNull();
    expect(offlinePdf?.mimeType).toBe("application/pdf");

    const extracted = extractPlainText({
      type: "doc",
      content: [
        { type: "imageCard", attrs: { originalName: "bang-buoi-3.png", alt: "Sơ đồ cây" } },
        { type: "pdfChip", attrs: { originalName: "slide-cay-nhi-phan.pdf" } },
      ],
    });
    expect(extracted).toContain("bang-buoi-3.png");
    expect(extracted).toContain("slide-cay-nhi-phan.pdf");

    await softDeleteAttachment(savedPng.id);
    expect(await studaDb.fileCache.get(savedPng.id)).toBeUndefined();
    const deletedMeta = await studaDb.attachments.get(savedPng.id);
    expect(deletedMeta?.deletedAt).not.toBeNull();
  });

  it("TC-09: blocks SVG disguised as JPG (415) and oversized PDF (413) without touching existing note", async () => {
    const sem = await createSemester({ name: "HK1 2026-2027", isCurrent: true });
    const sub = await createSubject({ semesterId: sem.id, name: "Mạng máy tính" });
    const note = await createNote({
      subjectId: sub.id,
      title: "TCP/IP",
      contentJson: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Giữ nguyên" }] }] },
      contentText: "Giữ nguyên",
    });

    const svgSpoof = new File(
      ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
      "board.jpg",
      { type: "image/jpeg" },
    );

    await expect(saveAttachmentOfflineFirst(note.id, svgSpoof)).rejects.toMatchObject({
      name: AttachmentValidationError.name,
      status: 415,
    });

    const oversizedPdf = new File(
      [VALID_PDF_BYTES, new Uint8Array(MAX_PDF_BYTES)],
      "huge.pdf",
      { type: "application/pdf" },
    );

    await expect(saveAttachmentOfflineFirst(note.id, oversizedPdf)).rejects.toMatchObject({
      name: AttachmentValidationError.name,
      status: 413,
    });

    expect(await studaDb.attachments.count()).toBe(0);
    expect(await studaDb.fileCache.count()).toBe(0);
    const unchangedNote = await studaDb.notes.get(note.id);
    expect(unchangedNote?.contentText).toBe("Giữ nguyên");
    expect(unchangedNote?.version).toBe(1);
  });
});
