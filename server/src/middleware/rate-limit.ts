interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export interface LoginRateLimiterOptions {
  maxAttempts?: number;
  windowMs?: number;
  maxKeys?: number;
}

export interface LoginRateLimiter {
  check: (key: string) => { allowed: boolean; retryAfterSec: number };
  recordFailure: (key: string) => void;
  reset: (key: string) => void;
}

export function createLoginRateLimiter(
  options: LoginRateLimiterOptions = {},
): LoginRateLimiter {
  const maxAttempts = options.maxAttempts ?? 5;
  const windowMs = options.windowMs ?? 15 * 60_000;
  const maxKeys = options.maxKeys ?? 500;
  const store = new Map<string, RateLimitEntry>();

  function pruneExpired(now: number): void {
    for (const [k, entry] of store.entries()) {
      if (entry.resetAt <= now) {
        store.delete(k);
      }
    }
  }

  function evictIfFull(): void {
    while (store.size >= maxKeys) {
      const oldestKey = store.keys().next().value;
      if (oldestKey === undefined) break;
      store.delete(oldestKey);
    }
  }

  function check(key: string): { allowed: boolean; retryAfterSec: number } {
    const now = Date.now();
    const entry = store.get(key);
    if (!entry) {
      return { allowed: true, retryAfterSec: 0 };
    }
    if (entry.resetAt <= now) {
      store.delete(key);
      return { allowed: true, retryAfterSec: 0 };
    }
    if (entry.count >= maxAttempts) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
      };
    }
    return { allowed: true, retryAfterSec: 0 };
  }

  function recordFailure(key: string): void {
    const now = Date.now();
    pruneExpired(now);
    const existing = store.get(key);
    if (!existing || existing.resetAt <= now) {
      evictIfFull();
      store.set(key, { count: 1, resetAt: now + windowMs });
      return;
    }
    existing.count += 1;
    store.set(key, existing);
  }

  function reset(key: string): void {
    store.delete(key);
  }

  return { check, recordFailure, reset };
}
