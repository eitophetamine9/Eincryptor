interface RateWindow {
  readonly count: number;
  readonly resetAt: number;
}

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 20;
const MAX_TRACKED_CLIENTS = 1000;

const store = new Map<string, RateWindow>();

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
}

export function checkRateLimit(
  clientKey: string,
  now: number = Date.now()
): RateLimitResult {
  if (store.size > MAX_TRACKED_CLIENTS) {
    for (const [key, entry] of store.entries()) {
      if (entry.resetAt <= now) {
        store.delete(key);
      }
    }
  }

  const current = store.get(clientKey);
  if (!current || current.resetAt <= now) {
    store.set(clientKey, { count: 1, resetAt: now + WINDOW_MS });
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (current.count >= MAX_REQUESTS_PER_WINDOW) {
    const remainingMs = Math.max(1000, current.resetAt - now);
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(remainingMs / 1000),
    };
  }

  store.set(clientKey, {
    count: current.count + 1,
    resetAt: current.resetAt,
  });
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetRateLimitStore(): void {
  store.clear();
}
