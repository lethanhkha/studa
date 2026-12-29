import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { and, eq, isNull } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import type { StudaDb } from "../db/client.js";
import { attachments, notes } from "../db/schema.js";
import { inspectUploadedFile, resolveSafeUploadPath } from "../lib/file-guard.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import type { AppEnv } from "../types.js";

const uuidSchema = z.string().uuid();

export interface AttachmentsRouterDeps {
  db: StudaDb;
  uploadDir: string;
}

export function createAttachmentsRouter(deps: AttachmentsRouterDeps) {
  const { db, uploadDir } = deps;
  const router = new Hono<AppEnv>();

  router.use("*", createAuthMiddleware(db));

  router.post("/", async (c) => {
    const formData = await c.req.formData();
    const rawFile = formData.get("file");
    const rawNoteId = formData.get("noteId");
    const rawId = formData.get("id");

    if (!(rawFile instanceof Blob)) {
      throw new AppError(400, "MISSING_FILE", "Thiếu tệp đính kèm trong trường 'file'.");
    }

    const parsedNoteId = uuidSchema.safeParse(rawNoteId);
    if (!parsedNoteId.success) {
      throw new AppError(400, "INVALID_NOTE_ID", "noteId phải là UUID hợp lệ.");
    }

    let attachmentId: string;
    if (rawId !== null && String(rawId).trim().length > 0) {
      const parsedId = uuidSchema.safeParse(String(rawId).trim());
      if (!parsedId.success) {
        throw new AppError(400, "INVALID_ATTACHMENT_ID", "id phải là UUID hợp lệ.");
      }
      attachmentId = parsedId.data;
    } else {
      attachmentId = crypto.randomUUID();
    }

    const noteRows = await db
      .select({ id: notes.id })
      .from(notes)
      .where(and(eq(notes.id, parsedNoteId.data), isNull(notes.deletedAt)))
      .limit(1);

    if (!noteRows[0]) {
      throw new AppError(404, "NOTE_NOT_FOUND", "Không tìm thấy ghi chú để đính kèm tệp.");
    }

    const fileName = rawFile instanceof File ? rawFile.name : "attachment";
    const buffer = Buffer.from(await rawFile.arrayBuffer());
    const validated = inspectUploadedFile(buffer, fileName);

    const storageKey = `${crypto.randomUUID()}${validated.ext}`;
    await fs.mkdir(path.resolve(uploadDir), { recursive: true });
    const targetPath = resolveSafeUploadPath(uploadDir, storageKey);
    await fs.writeFile(targetPath, buffer);

    const now = new Date();
    const [inserted] = await db
      .insert(attachments)
      .values({
        id: attachmentId,
        noteId: parsedNoteId.data,
        kind: validated.kind,
        originalName: validated.safeOriginalName,
        mimeType: validated.mimeType,
        sizeBytes: validated.sizeBytes,
        storageKey,
        sha256: validated.sha256,
        version: 1,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      })
      .returning();

    if (!inserted) {
      await fs.unlink(targetPath).catch(() => undefined);
      throw new AppError(500, "ATTACHMENT_SAVE_FAILED", "Không thể lưu thông tin tệp đính kèm.");
    }

    return c.json(
      {
        attachment: {
          ...inserted,
          createdAt: inserted.createdAt.toISOString(),
          updatedAt: inserted.updatedAt.toISOString(),
          deletedAt: inserted.deletedAt ? inserted.deletedAt.toISOString() : null,
        },
      },
      201,
    );
  });

  router.get("/:id/file", async (c) => {
    const parsedId = uuidSchema.safeParse(c.req.param("id"));
    if (!parsedId.success) {
      throw new AppError(400, "INVALID_ATTACHMENT_ID", "id tệp đính kèm không hợp lệ.");
    }

    const rows = await db
      .select()
      .from(attachments)
      .where(and(eq(attachments.id, parsedId.data), isNull(attachments.deletedAt)))
      .limit(1);

    const row = rows[0];
    if (!row) {
      throw new AppError(404, "ATTACHMENT_NOT_FOUND", "Không tìm thấy tệp đính kèm.");
    }

    const filePath = resolveSafeUploadPath(uploadDir, row.storageKey);
    let data: Buffer;
    try {
      data = await fs.readFile(filePath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === "ENOENT") {
        throw new AppError(404, "FILE_NOT_FOUND", "Tệp đính kèm không tồn tại trên máy chủ.");
      }
      throw error;
    }

    const ext = path.extname(row.storageKey);
    return new Response(new Uint8Array(data), {
      status: 200,
      headers: {
        "Content-Type": row.mimeType,
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `inline; filename="attachment${ext}"`,
        "Cache-Control": "private, max-age=86400",
      },
    });
  });

  router.delete("/:id", async (c) => {
    const parsedId = uuidSchema.safeParse(c.req.param("id"));
    if (!parsedId.success) {
      throw new AppError(400, "INVALID_ATTACHMENT_ID", "id tệp đính kèm không hợp lệ.");
    }

    const rows = await db
      .select()
      .from(attachments)
      .where(and(eq(attachments.id, parsedId.data), isNull(attachments.deletedAt)))
      .limit(1);

    const existing = rows[0];
    if (!existing) {
      throw new AppError(404, "ATTACHMENT_NOT_FOUND", "Không tìm thấy tệp đính kèm.");
    }

    const now = new Date();
    await db
      .update(attachments)
      .set({
        deletedAt: now,
        updatedAt: now,
        version: existing.version + 1,
      })
      .where(eq(attachments.id, existing.id));

    const filePath = resolveSafeUploadPath(uploadDir, existing.storageKey);
    await fs.unlink(filePath).catch((error) => {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "ENOENT") {
        throw error;
      }
    });

    return c.json({ deleted: true, id: existing.id }, 200);
  });

  return router;
}
