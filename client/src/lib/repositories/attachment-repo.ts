import { MAX_IMAGE_BYTES, MAX_PDF_BYTES, type Attachment } from "@studa/shared";
import { studaDb, type SyncOutboxItem } from "../db/studa-db";
import { getStoredAccessToken, resolveApiUrl } from "../api/client";

export class AttachmentValidationError extends Error {
  public readonly status: 400 | 413 | 415;

  constructor(status: 400 | 413 | 415, message: string) {
    super(message);
    this.name = "AttachmentValidationError";
    this.status = status;
  }
}

export interface ClientValidatedAttachment {
  kind: "image" | "pdf";
  mimeType: "image/jpeg" | "image/png" | "image/webp" | "application/pdf";
  ext: ".jpg" | ".png" | ".webp" | ".pdf";
  sizeBytes: number;
  sha256: string;
  safeOriginalName: string;
}

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function nowIso(): string {
  return new Date().toISOString();
}

function enqueue(
  entityId: string,
  operation: SyncOutboxItem["operation"],
  payload: object,
  baseVersion: number,
  createdAt: string,
): Promise<number> {
  return studaDb.syncOutbox.add({
    entity: "attachments",
    entityId,
    operation,
    payload: payload as Record<string, unknown>,
    baseVersion,
    retries: 0,
    createdAt,
  });
}

function sanitizeFileName(rawName: string, fallbackExt: string): string {
  const withoutPath = rawName.replaceAll("\\", "/").split("/").pop() ?? "";
  const cleaned = [...withoutPath]
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 0x20 && code !== 0x7f;
    })
    .join("")
    .trim();
  if (!cleaned) return `attachment${fallbackExt}`;
  return cleaned.length > 255 ? cleaned.slice(0, 255) : cleaned;
}

function isBlockedMarkupHeader(headBytes: Uint8Array): boolean {
  const headText = new TextDecoder("utf-8", { fatal: false })
    .decode(headBytes)
    .replace(/^\uFEFF/, "")
    .trimStart()
    .toLowerCase();

  return (
    headText.startsWith("<svg") ||
    headText.startsWith("<?xml") ||
    headText.startsWith("<!doctype html") ||
    headText.startsWith("<html") ||
    headText.includes("<svg")
  );
}

function detectSignature(
  headBytes: Uint8Array,
): {
  kind: "image" | "pdf";
  mimeType: ClientValidatedAttachment["mimeType"];
  ext: ClientValidatedAttachment["ext"];
} | null {
  if (
    headBytes.length >= 3 &&
    headBytes[0] === 0xff &&
    headBytes[1] === 0xd8 &&
    headBytes[2] === 0xff
  ) {
    return { kind: "image", mimeType: "image/jpeg", ext: ".jpg" };
  }

  if (headBytes.length >= PNG_MAGIC.length && PNG_MAGIC.every((b, idx) => headBytes[idx] === b)) {
    return { kind: "image", mimeType: "image/png", ext: ".png" };
  }

  if (headBytes.length >= 12) {
    const riff = String.fromCharCode(headBytes[0]!, headBytes[1]!, headBytes[2]!, headBytes[3]!);
    const webp = String.fromCharCode(headBytes[8]!, headBytes[9]!, headBytes[10]!, headBytes[11]!);
    if (riff === "RIFF" && webp === "WEBP") {
      return { kind: "image", mimeType: "image/webp", ext: ".webp" };
    }
  }

  if (headBytes.length >= 5) {
    const pdf = String.fromCharCode(
      headBytes[0]!,
      headBytes[1]!,
      headBytes[2]!,
      headBytes[3]!,
      headBytes[4]!,
    );
    if (pdf === "%PDF-") {
      return { kind: "pdf", mimeType: "application/pdf", ext: ".pdf" };
    }
  }

  return null;
}

async function computeSha256Hex(file: File): Promise<string> {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    return `local-${file.size}`;
  }
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function validateAttachmentFileClient(
  file: File,
): Promise<ClientValidatedAttachment> {
  if (file.size === 0) {
    throw new AttachmentValidationError(400, "Tệp tải lên đang rỗng.");
  }

  const headBuffer = await file.slice(0, Math.min(file.size, 512)).arrayBuffer();
  const headBytes = new Uint8Array(headBuffer);

  if (isBlockedMarkupHeader(headBytes)) {
    throw new AttachmentValidationError(
      415,
      "Không hỗ trợ tệp SVG hoặc HTML vì lý do bảo mật.",
    );
  }

  const detected = detectSignature(headBytes);
  if (!detected) {
    throw new AttachmentValidationError(
      415,
      "Định dạng tệp không hợp lệ. Chỉ chấp nhận JPG, PNG, WEBP hoặc PDF.",
    );
  }

  if (detected.kind === "image" && file.size > MAX_IMAGE_BYTES) {
    throw new AttachmentValidationError(413, "Ảnh vượt quá giới hạn 10 MB.");
  }

  if (detected.kind === "pdf" && file.size > MAX_PDF_BYTES) {
    throw new AttachmentValidationError(413, "Tệp PDF vượt quá giới hạn 25 MB.");
  }

  const sha256 = await computeSha256Hex(file);

  return {
    kind: detected.kind,
    mimeType: detected.mimeType,
    ext: detected.ext,
    sizeBytes: file.size,
    sha256,
    safeOriginalName: sanitizeFileName(file.name, detected.ext),
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function saveAttachmentOfflineFirst(
  noteId: string,
  file: File,
): Promise<Attachment> {
  const validated = await validateAttachmentFileClient(file);
  const ts = nowIso();
  const id = crypto.randomUUID();
  const storageKey = `${crypto.randomUUID()}${validated.ext}`;

  const attachment: Attachment = {
    id,
    noteId,
    kind: validated.kind,
    originalName: validated.safeOriginalName,
    mimeType: validated.mimeType,
    sizeBytes: validated.sizeBytes,
    storageKey,
    sha256: validated.sha256,
    version: 1,
    createdAt: ts,
    updatedAt: ts,
    deletedAt: null,
  };

  await studaDb.transaction(
    "rw",
    studaDb.attachments,
    studaDb.fileCache,
    studaDb.syncOutbox,
    async () => {
      await studaDb.attachments.add(attachment);
      await studaDb.fileCache.put({
        attachmentId: id,
        mimeType: validated.mimeType,
        sizeBytes: validated.sizeBytes,
        blob: file,
        cachedAt: ts,
      });
      await enqueue(id, "upsert", attachment, 0, ts);
    },
  );

  // Best-effort upload when online; offline/401 keeps local copy intact.
  if (typeof navigator !== "undefined" && navigator.onLine && typeof fetch === "function") {
    try {
      const formData = new FormData();
      formData.append("id", id);
      formData.append("noteId", noteId);
      formData.append("file", file);
      const token = getStoredAccessToken();
      const response = await fetch(resolveApiUrl("/api/v1/attachments"), {
        method: "POST",
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });
      if (response.ok) {
        const body = (await response.json()) as { attachment?: Attachment };
        if (body.attachment) {
          await studaDb.attachments.put(body.attachment);
          return body.attachment;
        }
      }
    } catch {
      // Keep offline cache and outbox item for later sync.
    }
  }

  return attachment;
}

export async function getAttachmentBlob(
  attachmentId: string,
): Promise<{ blob: Blob; mimeType: string } | null> {
  const cached = await studaDb.fileCache.get(attachmentId);
  if (cached) {
    return { blob: cached.blob, mimeType: cached.mimeType };
  }

  if (typeof navigator !== "undefined" && navigator.onLine && typeof fetch === "function") {
    try {
      const token = getStoredAccessToken();
      const response = await fetch(resolveApiUrl(`/api/v1/attachments/${attachmentId}/file`), {
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (response.ok) {
        const blob = await response.blob();
        const mimeType = response.headers.get("content-type") ?? blob.type ?? "application/octet-stream";
        await studaDb.fileCache.put({
          attachmentId,
          mimeType,
          sizeBytes: blob.size,
          blob,
          cachedAt: nowIso(),
        });
        return { blob, mimeType };
      }
    } catch {
      return null;
    }
  }

  return null;
}

export async function softDeleteAttachment(attachmentId: string): Promise<void> {
  const ts = nowIso();
  await studaDb.transaction(
    "rw",
    studaDb.attachments,
    studaDb.fileCache,
    studaDb.syncOutbox,
    async () => {
      const existing = await studaDb.attachments.get(attachmentId);
      if (!existing) return;
      const updated: Attachment = {
        ...existing,
        version: existing.version + 1,
        updatedAt: ts,
        deletedAt: ts,
      };
      await studaDb.attachments.put(updated);
      await studaDb.fileCache.delete(attachmentId);
      await enqueue(attachmentId, "delete", updated, existing.version, ts);
    },
  );
}
