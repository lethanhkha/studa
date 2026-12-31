import { syncPushRequestSchema } from "@studa/shared";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import type { StudaDb } from "../db/client.js";
import { SyncEventHub } from "../lib/sync-events.js";
import { applySyncPush, fetchSyncPull } from "../lib/sync-service.js";
import { createAuthMiddleware } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import type { AppEnv } from "../types.js";

export function createSyncRouter(deps: { db: StudaDb; syncHub?: SyncEventHub }) {
  const { db } = deps;
  const hub = deps.syncHub ?? new SyncEventHub();
  const router = new Hono<AppEnv>();

  router.use("*", createAuthMiddleware(db));

  router.post("/push", async (c) => {
    const body = await c.req.json().catch(() => {
      throw new AppError(400, "INVALID_JSON", "Nội dung JSON không hợp lệ.");
    });
    const parsed = syncPushRequestSchema.parse(body);
    const result = await applySyncPush(db, parsed.changes);
    if (result.appliedCount > 0 || result.conflicts.length > 0) {
      hub.notify(c.get("owner").id, c.get("sessionId"), result.serverTime);
    }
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

  router.get("/events", (c) => {
    c.header("Cache-Control", "no-cache, no-transform");
    c.header("Connection", "keep-alive");
    c.header("X-Accel-Buffering", "no");

    return streamSSE(c, async (stream) => {
      const owner = c.get("owner");
      const sessionId = c.get("sessionId");
      let aborted = false;
      let unsubscribe: (() => void) | null = null;

      stream.onAbort(() => {
        aborted = true;
        unsubscribe?.();
      });

      unsubscribe = hub.subscribe(owner.id, (evt) => {
        if (aborted || evt.sourceSessionId === sessionId) return;
        void stream.writeSSE({
          event: "sync",
          data: JSON.stringify({ type: "sync", serverTime: evt.serverTime }),
        });
      });

      try {
        await stream.writeSSE({
          event: "connected",
          data: JSON.stringify({ ok: true, serverTime: new Date().toISOString() }),
        });

        while (!aborted) {
          await stream.sleep(25_000);
          if (!aborted) {
            await stream.writeSSE({ event: "ping", data: String(Date.now()) });
          }
        }
      } finally {
        unsubscribe?.();
      }
    });
  });

  return router;
}
