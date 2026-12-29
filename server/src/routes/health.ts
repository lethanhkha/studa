import { Hono } from "hono";

export function createHealthRouter(checkHealth: () => Promise<boolean>) {
  const router = new Hono();

  router.get("/", async (c) => {
    const dbUp = await checkHealth();
    if (!dbUp) {
      return c.json(
        {
          status: "error",
          db: "down",
          timestamp: new Date().toISOString(),
        },
        503,
      );
    }

    return c.json({
      status: "ok",
      db: "up",
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}
