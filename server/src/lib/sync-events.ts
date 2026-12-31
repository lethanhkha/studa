export interface SyncNotificationEvent {
  type: "sync";
  serverTime: string;
  sourceSessionId: string;
}

type SyncListener = (event: SyncNotificationEvent) => void;

export class SyncEventHub {
  private readonly listeners = new Map<string, Set<SyncListener>>();

  subscribe(ownerId: string, listener: SyncListener): () => void {
    let set = this.listeners.get(ownerId);
    if (!set) {
      set = new Set<SyncListener>();
      this.listeners.set(ownerId, set);
    }
    set.add(listener);
    return () => {
      const current = this.listeners.get(ownerId);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) {
        this.listeners.delete(ownerId);
      }
    };
  }

  notify(ownerId: string, sourceSessionId: string, serverTime: string): void {
    const set = this.listeners.get(ownerId);
    if (!set || set.size === 0) return;
    const event: SyncNotificationEvent = {
      type: "sync",
      serverTime,
      sourceSessionId,
    };
    for (const listener of set) {
      listener(event);
    }
  }

  getSubscriberCount(ownerId: string): number {
    return this.listeners.get(ownerId)?.size ?? 0;
  }
}
