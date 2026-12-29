import { syncPushRequestSchema } from "@studa/shared";
import { Hono } from "hono";
import type { StudaDb } from "../db/client.js";
import { applySyncPush, fetchSyncPull } from "../lib/sync-service.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import type { AppEnv } from "../types.js";

export function createSyncRouter(deps: { db: StudaDb }) {
  const { db } = deps;
  const router = new Hono<AppEnv>();

  router.use("*", createAuthMiddleware(db));

  router.post("/push", async (c) => {
    const body = await c.req.json().catch(() => {
      throw new AppError(400, "INVALID_JSON", "Nội dung JSON không hợp lệ.");
    });
    const parsed = syncPushRequestSchema.parse(body);
    const result = await applySyncPush(db, parsed.changes);
    return c.json(result, 200);
  });

  router.get("/pull", async (c) => {
    const cursor = c.req.query("cursor") ?? null;
    const rawLimit = c.req.query("limit");
    const limit = rawLimit ? Number.parseInt(rawLimit, 10) : 200;
    const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, 500) : 200;
    const result = await fetchSyncPull(db, cursor, safeLimit);
    return c.json(result, 200);
  });

  return router;
}
