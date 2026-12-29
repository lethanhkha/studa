import crypto from "node:crypto";
import type { MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import { and, eq, gt } from "drizzle-orm";
import type { AuthUser } from "@studa/shared";
import type { StudaDb } from "../db/client.js";
import { authSessions, ownerAccount } from "../db/schema.js";
import { AppError } from "./error.js";

export const SESSION_COOKIE_NAME = "studa_session";

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function extractSessionToken(c: Parameters<MiddlewareHandler>[0]): string | null {
  const authHeader = c.req.header("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) return token;
  }
  const cookieToken = getCookie(c, SESSION_COOKIE_NAME);
  return cookieToken && cookieToken.length > 0 ? cookieToken : null;
}

import type { AppEnv } from "../types.js";

export function createAuthMiddleware(db: StudaDb): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const token = extractSessionToken(c);
    if (!token) {
      throw new AppError(401, "UNAUTHORIZED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
    }

    const tokenHash = hashSessionToken(token);
    const now = new Date();
    const rows = await db
      .select({
        sessionId: authSessions.id,
        ownerId: ownerAccount.id,
        email: ownerAccount.email,
      })
      .from(authSessions)
      .innerJoin(ownerAccount, eq(authSessions.ownerId, ownerAccount.id))
      .where(and(eq(authSessions.tokenHash, tokenHash), gt(authSessions.expiresAt, now)))
      .limit(1);

    const row = rows[0];
    if (!row) {
      throw new AppError(401, "UNAUTHORIZED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
    }

    const owner: AuthUser = { id: row.ownerId, email: row.email };
    c.set("owner", owner);
    c.set("sessionId", row.sessionId);
    await next();
  };
}
