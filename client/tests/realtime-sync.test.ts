import { describe, expect, it, vi } from "vitest";
import { subscribeRealtimeSync } from "../src/lib/sync/realtime-sync";

describe("subscribeRealtimeSync", () => {
  it("parses an SSE event: sync frame from a streamed response and invokes onSyncEvent", async () => {
    const encoder = new TextEncoder();
    let stop: (() => void) | null = null;

    try {
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(
            encoder.encode(
              'event: sync\ndata: {"type":"sync","serverTime":"2026-12-31T10:00:00.000Z"}\n\n',
            ),
          );
          controller.close();
        },
      });

      const fetchImpl = vi.fn(
        async () =>
          new Response(stream, {
            status: 200,
            headers: { "Content-Type": "text/event-stream" },
          }),
      ) as unknown as typeof fetch;

      let resolveSync: (() => void) | null = null;
      const syncReceived = new Promise<void>((resolve) => {
        resolveSync = resolve;
      });

      stop = subscribeRealtimeSync({
        fetchImpl,
        onSyncEvent: () => resolveSync?.(),
      });

      await syncReceived;
      expect(fetchImpl).toHaveBeenCalledTimes(1);
      const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toContain("/api/v1/sync/events");
      expect(init.method).toBe("GET");
      expect(init.credentials).toBe("include");
    } finally {
      stop?.();
    }
  });

  it("handles HTTP 401 by calling onAuthRequired and stopping", async () => {
    const fetchImpl = vi.fn(
      async () => new Response(null, { status: 401 }),
    ) as unknown as typeof fetch;
    const onAuthRequired = vi.fn();
    const onSyncEvent = vi.fn();

    const stop = subscribeRealtimeSync({
      fetchImpl,
      onSyncEvent,
      onAuthRequired,
    });

    try {
      await vi.waitFor(() => {
        expect(onAuthRequired).toHaveBeenCalledTimes(1);
      });
      expect(fetchImpl).toHaveBeenCalledTimes(1);
      expect(onSyncEvent).not.toHaveBeenCalled();
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(fetchImpl).toHaveBeenCalledTimes(1);
    } finally {
      stop();
    }
  });
});
