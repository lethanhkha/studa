import { getStoredAccessToken, resolveApiUrl } from "../api/client";

export interface RealtimeSyncOptions {
  onSyncEvent: () => void;
  onAuthRequired?: () => void;
  fetchImpl?: typeof fetch;
}

export function subscribeRealtimeSync(options: RealtimeSyncOptions): () => void {
  const fetchImpl = options.fetchImpl ?? fetch;
  let stopped = false;
  let controller: AbortController | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let backoffMs = 1500;

  const clearReconnect = () => {
    if (reconnectTimer !== null) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const scheduleReconnect = () => {
    if (stopped) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    clearReconnect();
    const delay = backoffMs;
    backoffMs = Math.min(backoffMs * 2, 30000);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      if (!stopped) {
        void connect();
      }
    }, delay);
  };

  const processFrame = (frame: string) => {
    if (!frame.trim()) return;
    let isSyncFrame = false;
    for (const rawLine of frame.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (line === "event: sync" || line === "event:sync") {
        isSyncFrame = true;
      } else if (line.startsWith("data:")) {
        const data = line.slice(5).trim();
        if (
          data.includes("type:sync") ||
          /"type"\s*:\s*"sync"/.test(data)
        ) {
          isSyncFrame = true;
        }
      }
    }
    if (isSyncFrame) {
      options.onSyncEvent();
    }
  };

  const connect = async () => {
    if (stopped) return;
    clearReconnect();
    controller = new AbortController();
    const token = getStoredAccessToken();

    try {
      const response = await fetchImpl(resolveApiUrl("/api/v1/sync/events"), {
        method: "GET",
        credentials: "include",
        headers: {
          Accept: "text/event-stream",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        signal: controller.signal,
      });

      if (stopped) return;

      if (response.status === 401) {
        options.onAuthRequired?.();
        stopped = true;
        return;
      }

      if (!response.ok || !response.body) {
        throw new Error(`Realtime sync failed with status ${response.status}`);
      }

      backoffMs = 1500;

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      while (!stopped) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop() ?? "";
        for (const frame of frames) {
          processFrame(frame);
        }
      }

      if (!stopped) {
        buffer += decoder.decode();
        if (buffer.trim()) {
          processFrame(buffer);
        }
        scheduleReconnect();
      }
    } catch {
      if (!stopped) {
        scheduleReconnect();
      }
    } finally {
      controller = null;
    }
  };

  const handleOnline = () => {
    if (stopped || controller) return;
    clearReconnect();
    backoffMs = 1500;
    void connect();
  };

  if (typeof window !== "undefined") {
    window.addEventListener("online", handleOnline);
  }

  void connect();

  return () => {
    stopped = true;
    clearReconnect();
    controller?.abort();
    controller = null;
    if (typeof window !== "undefined") {
      window.removeEventListener("online", handleOnline);
    }
  };
}
