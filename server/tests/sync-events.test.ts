import { describe, expect, it } from "vitest";
import { SyncEventHub, type SyncNotificationEvent } from "../src/lib/sync-events.js";

describe("SyncEventHub", () => {
  it("notifies subscribers matching ownerId with the event payload", () => {
    const hub = new SyncEventHub();
    const received: SyncNotificationEvent[] = [];
    hub.subscribe("owner-1", (event) => received.push(event));

    hub.notify("owner-1", "session-a", "2026-12-31T10:00:00.000Z");

    expect(received).toEqual([
      {
        type: "sync",
        serverTime: "2026-12-31T10:00:00.000Z",
        sourceSessionId: "session-a",
      },
    ]);
  });

  it("ignores subscribers for a different ownerId", () => {
    const hub = new SyncEventHub();
    let otherCalls = 0;
    let targetCalls = 0;
    hub.subscribe("owner-2", () => {
      otherCalls += 1;
    });
    hub.subscribe("owner-1", () => {
      targetCalls += 1;
    });

    hub.notify("owner-1", "session-a", "2026-12-31T10:00:00.000Z");

    expect(targetCalls).toBe(1);
    expect(otherCalls).toBe(0);
  });

  it("unsubscribe removes listener and updates getSubscriberCount", () => {
    const hub = new SyncEventHub();
    const listener = () => {};
    const unsubscribe = hub.subscribe("owner-1", listener);

    expect(hub.getSubscriberCount("owner-1")).toBe(1);

    unsubscribe();

    expect(hub.getSubscriberCount("owner-1")).toBe(0);
  });
});
