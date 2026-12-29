import crypto from "node:crypto";
import path from "node:path";
import { MAX_IMAGE_BYTES, MAX_PDF_BYTES } from "@studa/shared";
import { AppError } from "../middleware/error.js";

export type AllowedMimeType =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "application/pdf";

export type AllowedExtension = ".jpg" | ".png" | ".webp" | ".pdf";

export interface ValidatedUpload {
  kind: "image" | "pdf";
  mimeType: AllowedMimeType;
  ext: AllowedExtension;
  sizeBytes: number;
  sha256: string;
  safeOriginalName: string;
}

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const STORAGE_KEY_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|pdf)$/i;

function sanitizeOriginalName(rawName: string, fallbackExt: AllowedExtension): string {
  const withoutPath = rawName.replaceAll("\\", "/").split("/").pop() ?? "";
  const cleaned = [...withoutPath]
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 0x20 && code !== 0x7f;
    })
    .join("")
    .trim();
  if (!cleaned) {
    return `attachment${fallbackExt}`;
  }
  return cleaned.length > 255 ? cleaned.slice(0, 255) : cleaned;
}

function isBlockedMarkupHeader(buffer: Buffer): boolean {
  const head = buffer
    .subarray(0, Math.min(buffer.length, 512))
    .toString("utf8")
    .replace(/^\uFEFF/, "")
    .trimStart()
    .toLowerCase();

  return (
    head.startsWith("<svg") ||
    head.startsWith("<?xml") ||
    head.startsWith("<!doctype html") ||
    head.startsWith("<html") ||
    head.includes("<svg")
  );
}

function detectFileSignature(
  buffer: Buffer,
): { kind: "image" | "pdf"; mimeType: AllowedMimeType; ext: AllowedExtension } | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { kind: "image", mimeType: "image/jpeg", ext: ".jpg" };
  }

  if (buffer.length >= PNG_MAGIC.length && PNG_MAGIC.every((byte, idx) => buffer[idx] === byte)) {
    return { kind: "image", mimeType: "image/png", ext: ".png" };
  }

  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { kind: "image", mimeType: "image/webp", ext: ".webp" };
  }

  if (buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return { kind: "pdf", mimeType: "application/pdf", ext: ".pdf" };
  }

  return null;
}

export function inspectUploadedFile(buffer: Buffer, originalName: string): ValidatedUpload {
  if (buffer.length === 0) {
    throw new AppError(400, "EMPTY_FILE", "Tệp tải lên đang rỗng.");
  }

  if (isBlockedMarkupHeader(buffer)) {
    throw new AppError(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "Không hỗ trợ tệp SVG hoặc HTML vì lý do bảo mật.",
    );
  }

  const detected = detectFileSignature(buffer);
  if (!detected) {
    throw new AppError(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "Định dạng tệp không hợp lệ. Chỉ chấp nhận JPG, PNG, WEBP hoặc PDF.",
    );
  }

  if (detected.kind === "image" && buffer.length > MAX_IMAGE_BYTES) {
    throw new AppError(413, "PAYLOAD_TOO_LARGE", "Ảnh vượt quá giới hạn 10 MB.");
  }

  if (detected.kind === "pdf" && buffer.length > MAX_PDF_BYTES) {
    throw new AppError(413, "PAYLOAD_TOO_LARGE", "Tệp PDF vượt quá giới hạn 25 MB.");
  }

  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");

  return {
    kind: detected.kind,
    mimeType: detected.mimeType,
    ext: detected.ext,
    sizeBytes: buffer.length,
    sha256,
    safeOriginalName: sanitizeOriginalName(originalName, detected.ext),
  };
}

export function resolveSafeUploadPath(uploadDir: string, storageKey: string): string {
  if (!STORAGE_KEY_PATTERN.test(storageKey)) {
    throw new AppError(400, "INVALID_STORAGE_KEY", "Tên lưu trữ tệp không hợp lệ.");
  }
  const baseDir = path.resolve(uploadDir);
  const resolved = path.resolve(baseDir, storageKey);
  if (!resolved.startsWith(`${baseDir}${path.sep}`)) {
    throw new AppError(400, "INVALID_STORAGE_KEY", "Đường dẫn tệp không hợp lệ.");
  }
  return resolved;
}
