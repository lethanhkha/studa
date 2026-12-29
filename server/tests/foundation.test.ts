import crypto from "node:crypto";
import argon2 from "argon2";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { parseEnv, type AppConfig } from "../src/config/env.js";
import type { StudaDb } from "../src/db/client.js";
import * as schema from "../src/db/schema.js";

const TEST_EMAIL = "owner@studa.local";
const TEST_PASSWORD = "StrongTestPassword!123";

const baseConfig: AppConfig = {
  NODE_ENV: "test",
  PORT: 3300,
  DATABASE_URL: "postgres://test:test@localhost:5432/studa_test",
  AUTH_SECRET: "a-very-long-test-secret-with-at-least-32-chars",
  UPLOAD_DIR: "./tmp-uploads",
  CORS_ORIGINS: ["http://localhost:5173", "https://localhost"],
};

describe("S0 Foundation — TC-01 & TC-02", () => {
  let pg: PGlite;
  let db: StudaDb;
  let app: ReturnType<typeof createApp>;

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
    `);

    db = drizzle(pg, { schema }) as unknown as StudaDb;

    const hash = await argon2.hash(TEST_PASSWORD, { type: argon2.argon2id });
    await db.insert(schema.ownerAccount).values({
      id: crypto.randomUUID(),
      email: TEST_EMAIL,
      passwordHash: hash,
    });

    app = createApp({
      db,
      checkHealth: async () => {
        await pg.query("SELECT 1");
        return true;
      },
      config: baseConfig,
    });
  });

  afterAll(async () => {
    await pg.close();
  });

  it("TC-01: parseEnv fails closed when required env vars are missing", () => {
    expect(() => parseEnv({})).toThrow(/DATABASE_URL/i);
    expect(() =>
      parseEnv({
        DATABASE_URL: "postgres://u:p@localhost:5432/db",
        AUTH_SECRET: "short",
        UPLOAD_DIR: "./uploads",
        CORS_ORIGINS: "http://localhost:5173",
      }),
    ).toThrow(/AUTH_SECRET/i);
  });

  it("TC-01: GET /api/v1/health returns 200 ok when DB is up", async () => {
    const res = await app.request("/api/v1/health");
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string; db: string };
    expect(body.status).toBe("ok");
    expect(body.db).toBe("up");
  });

  it("TC-02: /api/v1/auth/register does not exist (returns 404)", async () => {
    const res = await app.request("/api/v1/auth/register", { method: "POST" });
    expect(res.status).toBe(404);
  });

  it("TC-02: Web login sets HttpOnly cookie, /me works, logout revokes session", async () => {
    const loginRes = await app.request("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Real-IP": "10.0.0.1" },
      body: JSON.stringify({
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
        platform: "web",
      }),
    });
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("studa_session=");
    expect(setCookie.toLowerCase()).toContain("httponly");

    const cookiePair = setCookie.split(";")[0] ?? "";
    const meRes = await app.request("/api/v1/auth/me", {
      headers: { Cookie: cookiePair },
    });
    expect(meRes.status).toBe(200);
    const meData = (await meRes.json()) as { user: { email: string } };
    expect(meData.user.email).toBe(TEST_EMAIL);

    const logoutRes = await app.request("/api/v1/auth/logout", {
      method: "POST",
      headers: { Cookie: cookiePair },
    });
    expect(logoutRes.status).toBe(200);

    const afterLogout = await app.request("/api/v1/auth/me", {
      headers: { Cookie: cookiePair },
    });
    expect(afterLogout.status).toBe(401);
  });

  it("TC-02: Android login returns Bearer accessToken and authenticates /me", async () => {
    const loginRes = await app.request("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Real-IP": "10.0.0.2" },
      body: JSON.stringify({
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
        platform: "android",
      }),
    });
    expect(loginRes.status).toBe(200);
    const body = (await loginRes.json()) as { accessToken?: string };
    expect(typeof body.accessToken).toBe("string");

    const meRes = await app.request("/api/v1/auth/me", {
      headers: { Authorization: `Bearer ${body.accessToken}` },
    });
    expect(meRes.status).toBe(200);
  });

  it("TC-02: Wrong password returns 401 and triggers 429 rate-limit after 5 failures", async () => {
    for (let i = 0; i < 5; i += 1) {
      const res = await app.request("/api/v1/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Real-IP": "10.0.0.99" },
        body: JSON.stringify({
          email: TEST_EMAIL,
          password: "wrong-password",
          platform: "web",
        }),
      });
      expect(res.status).toBe(401);
    }

    const blocked = await app.request("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Real-IP": "10.0.0.99" },
      body: JSON.stringify({
        email: TEST_EMAIL,
        password: TEST_PASSWORD,
        platform: "web",
      }),
    });
    expect(blocked.status).toBe(429);
  });
});
