import crypto from "node:crypto";
import argon2 from "argon2";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { PURGED_SENTINEL_ISO, type SyncPullResponse, type SyncPushResponse } from "@studa/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import type { AppConfig } from "../src/config/env.js";
import type { StudaDb } from "../src/db/client.js";
import * as schema from "../src/db/schema.js";

const TEST_EMAIL = "owner@studa.local";
const TEST_PASSWORD = "StrongTestPassword!123";

describe("S6 Delta Sync & Conflict Copy — TC-13 & TC-14", () => {
  let pg: PGlite;
  let db: StudaDb;
  let app: ReturnType<typeof createApp>;
  let bearerToken: string;

  beforeAll(async () => {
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
      CREATE TABLE tags (
        id uuid PRIMARY KEY,
        name text NOT NULL UNIQUE,
        slug text NOT NULL UNIQUE,
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz
      );
      CREATE TABLE note_tags (
        note_id uuid NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
        tag_id uuid NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
        updated_at timestamptz NOT NULL DEFAULT now(),
        deleted_at timestamptz,
        PRIMARY KEY (note_id, tag_id)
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
      CREATE TABLE reminders (
        id uuid PRIMARY KEY,
        subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
        note_id uuid REFERENCES notes(id) ON DELETE SET NULL,
        title text NOT NULL,
        kind text NOT NULL DEFAULT 'deadline',
        priority text NOT NULL DEFAULT 'medium',
        due_at timestamptz NOT NULL,
        notify_before_minutes integer NOT NULL DEFAULT 60,
        is_completed boolean NOT NULL DEFAULT false,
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

    const config: AppConfig = {
      NODE_ENV: "test",
      PORT: 3300,
      DATABASE_URL: "postgres://test:test@localhost:5432/studa_test",
      AUTH_SECRET: "a-very-long-test-secret-with-at-least-32-chars",
      UPLOAD_DIR: "./tmp-sync-uploads",
      CORS_ORIGINS: ["http://localhost:5173"],
    };

    app = createApp({ db, checkHealth: async () => true, config });

    const loginRes = await app.request("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Real-IP": "10.0.1.1" },
      body: JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD, platform: "android" }),
    });
    const loginBody = (await loginRes.json()) as { accessToken: string };
    bearerToken = loginBody.accessToken;
  });

  afterAll(async () => {
    await pg.close();
  });

  it("TC-13 & TC-14: syncs push/pull deltas and creates [Xung đột] copy without data loss", async () => {
    const semId = crypto.randomUUID();
    const subId = crypto.randomUUID();
    const noteId = crypto.randomUUID();
    const t0 = "2026-12-29T08:00:00.000Z";
    const t1 = "2026-12-29T08:05:00.000Z";
    const t2 = "2026-12-29T08:10:00.000Z";

    // Device A creates semester, subject, and note v1
    const pushInitial = await app.request("/api/v1/sync/push", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${bearerToken}`,
      },
      body: JSON.stringify({
        changes: [
          {
            entity: "semesters",
            entityId: semId,
            operation: "upsert",
            baseVersion: 0,
            payload: { id: semId, name: "HK1 2026-2027", isCurrent: true, version: 1, createdAt: t0, updatedAt: t0 },
          },
          {
            entity: "subjects",
            entityId: subId,
            operation: "upsert",
            baseVersion: 0,
            payload: { id: subId, semesterId: semId, name: "Giải tích", colorToken: "cobalt", version: 1, createdAt: t0, updatedAt: t0 },
          },
          {
            entity: "notes",
            entityId: noteId,
            operation: "upsert",
            baseVersion: 0,
            payload: {
              id: noteId,
              subjectId: subId,
              title: "Chuỗi số",
              contentJson: { type: "doc", content: [] },
              contentText: "Bản gốc v1",
              version: 1,
              createdAt: t0,
              updatedAt: t0,
            },
          },
        ],
      }),
    });
    expect(pushInitial.status).toBe(200);
    const initialBody = (await pushInitial.json()) as SyncPushResponse;
    expect(initialBody.appliedCount).toBe(3);
    expect(initialBody.conflicts).toHaveLength(0);

    // Device B pulls full state
    const pull1 = await app.request("/api/v1/sync/pull", {
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
    expect(pull1.status).toBe(200);
    const pull1Body = (await pull1.json()) as SyncPullResponse;
    expect(pull1Body.records.notes).toHaveLength(1);
    expect(pull1Body.nextCursor).toBeTruthy();

    // Device A updates note to v2 at t2
    const pushA = await app.request("/api/v1/sync/push", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${bearerToken}` },
      body: JSON.stringify({
        changes: [
          {
            entity: "notes",
            entityId: noteId,
            operation: "upsert",
            baseVersion: 1,
            payload: {
              id: noteId,
              subjectId: subId,
              title: "Chuỗi số",
              contentJson: { type: "doc", content: [] },
              contentText: "Bản mới từ Web (T+2)",
              version: 2,
              createdAt: t0,
              updatedAt: t2,
            },
          },
        ],
      }),
    });
    expect(pushA.status).toBe(200);

    // Device B concurrently edited offline from baseVersion 1 at t1
    const pushB = await app.request("/api/v1/sync/push", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${bearerToken}` },
      body: JSON.stringify({
        changes: [
          {
            entity: "notes",
            entityId: noteId,
            operation: "upsert",
            baseVersion: 1,
            payload: {
              id: noteId,
              subjectId: subId,
              title: "Chuỗi số",
              contentJson: { type: "doc", content: [] },
              contentText: "Bản offline từ Android (T+1)",
              version: 2,
              createdAt: t0,
              updatedAt: t1,
            },
          },
        ],
      }),
    });
    expect(pushB.status).toBe(200);
    const bodyB = (await pushB.json()) as SyncPushResponse;
    expect(bodyB.conflicts).toHaveLength(1);
    expect(bodyB.conflicts[0]?.winningNote.contentText).toBe("Bản mới từ Web (T+2)");
    expect(bodyB.conflicts[0]?.conflictCopy.title).toContain("[Xung đột]");
    expect(bodyB.conflicts[0]?.conflictCopy.contentText).toBe("Bản offline từ Android (T+1)");
    expect(bodyB.conflicts[0]?.conflictCopy.isConflictCopy).toBe(true);
    expect(bodyB.conflicts[0]?.conflictCopy.conflictSourceId).toBe(noteId);
  });

  it("syncs note isArchived flag round-trip via push and pull", async () => {
    const semId = crypto.randomUUID();
    const subId = crypto.randomUUID();
    const noteId = crypto.randomUUID();
    const now = new Date().toISOString();

    const push = await app.request("/api/v1/sync/push", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${bearerToken}` },
      body: JSON.stringify({
        changes: [
          {
            entity: "semesters",
            entityId: semId,
            operation: "upsert",
            baseVersion: 0,
            payload: { id: semId, name: "HK8", isCurrent: true, version: 1, createdAt: now, updatedAt: now },
          },
          {
            entity: "subjects",
            entityId: subId,
            operation: "upsert",
            baseVersion: 0,
            payload: { id: subId, semesterId: semId, name: "CNM", version: 1, createdAt: now, updatedAt: now },
          },
          {
            entity: "notes",
            entityId: noteId,
            operation: "upsert",
            baseVersion: 0,
            payload: {
              id: noteId,
              subjectId: subId,
              title: "Ghi chú lưu trữ",
              contentJson: { type: "doc", content: [] },
              contentText: "Nội dung đã xong",
              isArchived: true,
              version: 1,
              createdAt: now,
              updatedAt: now,
            },
          },
        ],
      }),
    });
    expect(push.status).toBe(200);

    const pull = await app.request("/api/v1/sync/pull?limit=200", {
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
    expect(pull.status).toBe(200);
    const body = (await pull.json()) as SyncPullResponse;
    const pulledNote = body.records.notes.find((n) => n.id === noteId);
    expect(pulledNote?.isArchived).toBe(true);
  });

  it("purges a note with sentinel timestamp, scrubs content, and pulls the tombstone", async () => {
    const semId = crypto.randomUUID();
    const subId = crypto.randomUUID();
    const noteId = crypto.randomUUID();
    const now = "2026-12-29T09:00:00.000Z";

    const seed = await app.request("/api/v1/sync/push", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${bearerToken}` },
      body: JSON.stringify({
        changes: [
          {
            entity: "semesters",
            entityId: semId,
            operation: "upsert",
            baseVersion: 0,
            payload: { id: semId, name: "HK Purge", isCurrent: true, version: 1, createdAt: now, updatedAt: now },
          },
          {
            entity: "subjects",
            entityId: subId,
            operation: "upsert",
            baseVersion: 0,
            payload: { id: subId, semesterId: semId, name: "Môn Purge", version: 1, createdAt: now, updatedAt: now },
          },
          {
            entity: "notes",
            entityId: noteId,
            operation: "upsert",
            baseVersion: 0,
            payload: {
              id: noteId,
              subjectId: subId,
              title: "Bí mật",
              contentJson: { type: "doc", content: [{ type: "paragraph" }] },
              contentText: "Nội dung nhạy cảm",
              version: 1,
              createdAt: now,
              updatedAt: now,
            },
          },
        ],
      }),
    });
    expect(seed.status).toBe(200);

    const purge = await app.request("/api/v1/sync/push", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${bearerToken}` },
      body: JSON.stringify({
        changes: [
          {
            entity: "notes",
            entityId: noteId,
            operation: "purge",
            baseVersion: 1,
            payload: { id: noteId, deletedAt: PURGED_SENTINEL_ISO, updatedAt: now },
          },
        ],
      }),
    });
    expect(purge.status).toBe(200);
    expect(((await purge.json()) as SyncPushResponse).appliedCount).toBe(1);

    const pull = await app.request("/api/v1/sync/pull?limit=200", {
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
    expect(pull.status).toBe(200);
    const body = (await pull.json()) as SyncPullResponse;
    const purged = body.records.notes.find((n) => n.id === noteId);
    expect(purged?.deletedAt).toBe(PURGED_SENTINEL_ISO);
    expect(purged?.title).toBe("");
    expect(purged?.contentText).toBe("");
    expect(purged?.contentJson).toEqual({ type: "doc", content: [] });
  });
});
