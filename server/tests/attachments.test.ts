import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import argon2 from "argon2";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { MAX_IMAGE_BYTES, MAX_PDF_BYTES } from "@studa/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import type { AppConfig } from "../src/config/env.js";
import type { StudaDb } from "../src/db/client.js";
import * as schema from "../src/db/schema.js";
import { inspectUploadedFile } from "../src/lib/file-guard.js";
import { AppError } from "../src/middleware/error.js";

const TEST_EMAIL = "owner@studa.local";
const TEST_PASSWORD = "StrongTestPassword!123";

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

const VALID_PDF = Buffer.from("%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n", "utf8");

describe("S3 Attachments — TC-08 & TC-09", () => {
  let pg: PGlite;
  let db: StudaDb;
  let app: ReturnType<typeof createApp>;
  let tempUploadDir: string;
  let bearerToken: string;
  let noteId: string;

  beforeAll(async () => {
    tempUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), "studa-s3-uploads-"));
    pg = new PGlite();
    await pg.exec(`
      CREATE TABLE owner_account (
        id uuid PRIMARY KEY,
        email text NOT NULL UNIQUE,
        password_hash text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE auth_sessions (
        id uuid PRIMARY KEY,
        owner_id uuid NOT NULL REFERENCES owner_account(id) ON DELETE CASCADE,
        token_hash text NOT NULL UNIQUE,
        device_type text NOT NULL,
        expires_at timestamptz NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE semesters (
        id uuid PRIMARY KEY,
        name text NOT NULL,
        start_date text,
        end_date text,
        is_current boolean NOT NULL DEFAULT false,
        is_archived boolean NOT NULL DEFAULT false,
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz
      );
      CREATE TABLE subjects (
        id uuid PRIMARY KEY,
        semester_id uuid NOT NULL REFERENCES semesters(id) ON DELETE CASCADE,
        code text NOT NULL DEFAULT '',
        name text NOT NULL,
        color_token text NOT NULL DEFAULT 'cobalt',
        sort_order integer NOT NULL DEFAULT 0,
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz
      );
      CREATE TABLE chapters (
        id uuid PRIMARY KEY,
        subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        title text NOT NULL,
        sort_order integer NOT NULL DEFAULT 0,
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz
      );
      CREATE TABLE notes (
        id uuid PRIMARY KEY,
        subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        chapter_id uuid REFERENCES chapters(id) ON DELETE SET NULL,
        title text NOT NULL,
        content_json jsonb NOT NULL DEFAULT '{}'::jsonb,
        content_text text NOT NULL DEFAULT '',
        is_pinned boolean NOT NULL DEFAULT false,
        is_archived boolean NOT NULL DEFAULT false,
        is_conflict_copy boolean NOT NULL DEFAULT false,
        conflict_source_id uuid,
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz
      );
      CREATE TABLE attachments (
        id uuid PRIMARY KEY,
        note_id uuid NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
        kind text NOT NULL,
        original_name text NOT NULL,
        mime_type text NOT NULL,
        size_bytes bigint NOT NULL,
        storage_key text NOT NULL UNIQUE,
        sha256 text NOT NULL,
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz
      );
    `);

    db = drizzle(pg, { schema }) as unknown as StudaDb;

    const hash = await argon2.hash(TEST_PASSWORD, { type: argon2.argon2id });
    await db.insert(schema.ownerAccount).values({
      id: crypto.randomUUID(),
      email: TEST_EMAIL,
      passwordHash: hash,
    });

    const semesterId = crypto.randomUUID();
    const subjectId = crypto.randomUUID();
    noteId = crypto.randomUUID();
    await db.insert(schema.semesters).values({ id: semesterId, name: "HK1 2026-2027" });
    await db.insert(schema.subjects).values({ id: subjectId, semesterId, name: "Giải tích" });
    await db.insert(schema.notes).values({ id: noteId, subjectId, title: "Buổi 1" });

    const config: AppConfig = {
      NODE_ENV: "test",
      PORT: 3300,
      DATABASE_URL: "postgres://test:test@localhost:5432/studa_test",
      AUTH_SECRET: "a-very-long-test-secret-with-at-least-32-chars",
      UPLOAD_DIR: tempUploadDir,
      CORS_ORIGINS: ["http://localhost:5173"],
    };

    app = createApp({
      db,
      checkHealth: async () => true,
      config,
    });

    const loginRes = await app.request("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Real-IP": "10.0.0.99" },
      body: JSON.stringify({
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
        platform: "android",
      }),
    });
    expect(loginRes.status).toBe(200);
    const loginBody = (await loginRes.json()) as { accessToken: string };
    bearerToken = loginBody.accessToken;
  });

  afterAll(async () => {
    await pg.close();
    fs.rmSync(tempUploadDir, { recursive: true, force: true });
  });

  it("TC-08: uploads valid PNG and PDF as UUID files, serves with nosniff, and soft-deletes", async () => {
    const pngForm = new FormData();
    pngForm.append("noteId", noteId);
    pngForm.append("file", new File([VALID_PNG], "whiteboard-buoi-1.png", { type: "image/png" }));

    const uploadPngRes = await app.request("/api/v1/attachments", {
      method: "POST",
      headers: { Authorization: `Bearer ${bearerToken}` },
      body: pngForm,
    });
    expect(uploadPngRes.status).toBe(201);
    const pngJson = (await uploadPngRes.json()) as { attachment: schema.AttachmentRow };
    expect(pngJson.attachment.storageKey).not.toBe("whiteboard-buoi-1.png");
    expect(pngJson.attachment.storageKey).toMatch(/\.png$/);
    expect(fs.existsSync(path.join(tempUploadDir, pngJson.attachment.storageKey))).toBe(true);

    const getPngRes = await app.request(`/api/v1/attachments/${pngJson.attachment.id}/file`, {
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
    expect(getPngRes.status).toBe(200);
    expect(getPngRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(getPngRes.headers.get("content-type")).toBe("image/png");
    expect(Buffer.from(await getPngRes.arrayBuffer())).toEqual(VALID_PNG);

    const pdfForm = new FormData();
    pdfForm.append("noteId", noteId);
    pdfForm.append("file", new File([VALID_PDF], "slides.pdf", { type: "application/pdf" }));

    const uploadPdfRes = await app.request("/api/v1/attachments", {
      method: "POST",
      headers: { Authorization: `Bearer ${bearerToken}` },
      body: pdfForm,
    });
    expect(uploadPdfRes.status).toBe(201);
    const pdfJson = (await uploadPdfRes.json()) as { attachment: schema.AttachmentRow };
    expect(pdfJson.attachment.kind).toBe("pdf");
    expect(pdfJson.attachment.storageKey).toMatch(/\.pdf$/);

    const delRes = await app.request(`/api/v1/attachments/${pngJson.attachment.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
    expect(delRes.status).toBe(200);
    expect(fs.existsSync(path.join(tempUploadDir, pngJson.attachment.storageKey))).toBe(false);

    const getAfterDel = await app.request(`/api/v1/attachments/${pngJson.attachment.id}/file`, {
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
    expect(getAfterDel.status).toBe(404);
  });

  it("TC-09: blocks unauthenticated requests, spoofed SVG/PDF bytes, and oversized files", async () => {
    const unauthRes = await app.request("/api/v1/attachments", { method: "POST" });
    expect(unauthRes.status).toBe(401);

    const svgBytes = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const svgForm = new FormData();
    svgForm.append("noteId", noteId);
    svgForm.append("file", new File([svgBytes], "board.jpg", { type: "image/jpeg" }));

    const svgRes = await app.request("/api/v1/attachments", {
      method: "POST",
      headers: { Authorization: `Bearer ${bearerToken}` },
      body: svgForm,
    });
    expect(svgRes.status).toBe(415);

    const bogusPdfForm = new FormData();
    bogusPdfForm.append("noteId", noteId);
    bogusPdfForm.append("file", new File([Buffer.from("not a pdf")], "fake.pdf", { type: "application/pdf" }));

    const bogusPdfRes = await app.request("/api/v1/attachments", {
      method: "POST",
      headers: { Authorization: `Bearer ${bearerToken}` },
      body: bogusPdfForm,
    });
    expect(bogusPdfRes.status).toBe(415);

    const bigPng = Buffer.alloc(MAX_IMAGE_BYTES + 1);
    VALID_PNG.copy(bigPng);
    try {
      inspectUploadedFile(bigPng, "huge.png");
      expect.unreachable("Should have thrown 413 for huge PNG");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).status).toBe(413);
    }

    const bigPdf = Buffer.alloc(MAX_PDF_BYTES + 1);
    VALID_PDF.copy(bigPdf);
    try {
      inspectUploadedFile(bigPdf, "huge.pdf");
      expect.unreachable("Should have thrown 413 for huge PDF");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).status).toBe(413);
    }
  });
});
