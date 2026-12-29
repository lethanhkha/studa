import crypto from "node:crypto";
import argon2 from "argon2";
import { eq } from "drizzle-orm";
import { Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import { loginRequestSchema, type AuthUser } from "@studa/shared";
import type { StudaDb } from "../db/client.js";
import { authSessions, ownerAccount } from "../db/schema.js";
import {
  createAuthMiddleware,
  hashSessionToken,
  SESSION_COOKIE_NAME,
} from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import { createLoginRateLimiter } from "../middleware/rate-limit.js";

import type { AppEnv } from "../types.js";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface AuthRouterOptions {
  db: StudaDb;
  isProduction: boolean;
  rateLimiter?: ReturnType<typeof createLoginRateLimiter>;
}

export function createAuthRouter(options: AuthRouterOptions) {
  const { db, isProduction } = options;
  const rateLimiter = options.rateLimiter ?? createLoginRateLimiter();
  const requireAuth = createAuthMiddleware(db);
  const router = new Hono<AppEnv>();

  router.post("/login", async (c) => {
    const ipKey =
      c.req.header("x-real-ip") ??
      c.req.header("x-forwarded-for")?.split(",")[0]?.trim() ??
      "local";

    const check = rateLimiter.check(ipKey);
    if (!check.allowed) {
      c.header("retry-after", String(check.retryAfterSec));
      throw new AppError(
        429,
        "TOO_MANY_ATTEMPTS",
        "Bạn đã đăng nhập sai quá nhiều lần. Vui lòng thử lại sau.",
        { retryAfterSec: check.retryAfterSec },
      );
    }

    const body = await c.req.json().catch(() => {
      throw new AppError(400, "INVALID_JSON", "Nội dung JSON không hợp lệ.");
    });
    const parsed = loginRequestSchema.parse(body);
    const normalizedEmail = parsed.email.toLowerCase();

    const rows = await db
      .select({
        id: ownerAccount.id,
        email: ownerAccount.email,
        passwordHash: ownerAccount.passwordHash,
      })
      .from(ownerAccount)
      .where(eq(ownerAccount.email, normalizedEmail))
      .limit(1);

    const owner = rows[0];
    if (!owner) {
      rateLimiter.recordFailure(ipKey);
      throw new AppError(401, "INVALID_CREDENTIALS", "Email hoặc mật khẩu không đúng.");
    }

    const valid = await argon2.verify(owner.passwordHash, parsed.password);
    if (!valid) {
      rateLimiter.recordFailure(ipKey);
      throw new AppError(401, "INVALID_CREDENTIALS", "Email hoặc mật khẩu không đúng.");
    }

    rateLimiter.reset(ipKey);

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = hashSessionToken(rawToken);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

    await db.insert(authSessions).values({
      id: crypto.randomUUID(),
      ownerId: owner.id,
      tokenHash,
      deviceType: parsed.platform,
      expiresAt,
    });

    if (parsed.platform === "web") {
      setCookie(c, SESSION_COOKIE_NAME, rawToken, {
        httpOnly: true,
        secure: isProduction,
        sameSite: "Lax",
        path: "/",
        expires: expiresAt,
      });
    }

    const user: AuthUser = { id: owner.id, email: owner.email };
    return c.json({
      user,
      expiresAt: expiresAt.toISOString(),
      ...(parsed.platform === "android" ? { accessToken: rawToken } : {}),
    });
  });

  router.post("/logout", requireAuth, async (c) => {
    const sessionId = c.get("sessionId");
    await db.delete(authSessions).where(eq(authSessions.id, sessionId));
    deleteCookie(c, SESSION_COOKIE_NAME, { path: "/" });
    return c.json({ ok: true });
  });

  router.get("/me", requireAuth, (c) => {
    const owner = c.get("owner");
    return c.json({ user: owner });
  });

  return router;
}
