import fs from "node:fs";
import path from "node:path";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { serveStatic } from "@hono/node-server/serve-static";
import type { AppConfig } from "./config/env.js";
import type { StudaDb } from "./db/client.js";
import { handleAppError, requestIdMiddleware } from "./middleware/error.js";
import { createAttachmentsRouter } from "./routes/attachments.js";
import { createAuthRouter } from "./routes/auth.js";
import { createHealthRouter } from "./routes/health.js";
import { createSyncRouter } from "./routes/sync.js";

import type { AppEnv } from "./types.js";

export interface AppDependencies {
  db: StudaDb;
  checkHealth: () => Promise<boolean>;
  config: AppConfig;
}

export function createApp(deps: AppDependencies) {
  const { db, checkHealth, config } = deps;
  const app = new Hono<AppEnv>();

  app.onError(handleAppError);
  app.use("*", requestIdMiddleware);

  app.use("*", async (c, next) => {
    await next();
    c.header("X-Content-Type-Options", "nosniff");
    c.header("X-Frame-Options", "DENY");
    c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  });

  app.use(
    "/api/*",
    cors({
      origin: (origin) => {
        if (!origin) return null;
        return config.CORS_ORIGINS.includes(origin) ? origin : null;
      },
      credentials: true,
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
    }),
  );

  app.route("/api/v1/health", createHealthRouter(checkHealth));
  app.route(
    "/api/v1/auth",
    createAuthRouter({
      db,
      isProduction: config.NODE_ENV === "production",
    }),
  );
  app.route(
    "/api/v1/attachments",
    createAttachmentsRouter({
      db,
      uploadDir: config.UPLOAD_DIR,
    }),
  );
  app.route("/api/v1/sync", createSyncRouter({ db }));

  app.all("/api/*", (c) =>
    c.json(
      {
        error: {
          code: "NOT_FOUND",
          message: "Không tìm thấy endpoint yêu cầu.",
          requestId: c.get("requestId") ?? "unknown",
        },
      },
      404,
    ),
  );

  const clientDist =
    config.CLIENT_DIST_DIR ?? path.resolve(process.cwd(), "../client/dist");
  if (fs.existsSync(clientDist)) {
    app.use("/*", serveStatic({ root: clientDist }));
    app.get("*", serveStatic({ root: clientDist, path: "index.html" }));
  }

  return app;
}
