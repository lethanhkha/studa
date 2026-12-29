import "dotenv/config";
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { parseEnv } from "./config/env.js";
import { createPgDb } from "./db/client.js";

function bootstrap(): void {
  let config;
  try {
    config = parseEnv(process.env);
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  }

  const { db, checkHealth, close } = createPgDb(config.DATABASE_URL);
  const app = createApp({ db, checkHealth, config });

  const server = serve(
    {
      fetch: app.fetch,
      port: config.PORT,
    },
    (info) => {
      console.log(`Studa server listening on http://127.0.0.1:${info.port}`);
    },
  );

  let shuttingDown = false;
  const shutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

bootstrap();
