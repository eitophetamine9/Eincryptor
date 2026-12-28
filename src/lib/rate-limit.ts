interface RateWindow {
  readonly count: number;
  readonly resetAt: number;
}

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 20;
const MAX_TRACKED_CLIENTS = 1000;
const MAX_CLIENT_KEY_LENGTH = 64;

const store = new Map<string, RateWindow>();

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly retryAfterSeconds: number;
}

function normalizeClientKey(rawKey: string): string {
  const trimmed = rawKey.trim().slice(0, MAX_CLIENT_KEY_LENGTH);
  return trimmed || "local";
}

function evictToCapacity(now: number): void {
  if (store.size < MAX_TRACKED_CLIENTS) {
    return;
  }

  for (const [key, entry] of store.entries()) {
    if (entry.resetAt <= now) {
      store.delete(key);
    }
    if (store.size < MAX_TRACKED_CLIENTS) {
      return;
    }
  }

  while (store.size >= MAX_TRACKED_CLIENTS) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    store.delete(oldestKey);
  }
}

export function checkRateLimit(
  rawClientKey: string,
  now: number = Date.now()
): RateLimitResult {
  const clientKey = normalizeClientKey(rawClientKey);
  const current = store.get(clientKey);

  if (!current || current.resetAt <= now) {
    if (current) {
      store.delete(clientKey);
    } else {
      evictToCapacity(now);
    }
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

  store.delete(clientKey);
  store.set(clientKey, {
    count: current.count + 1,
    resetAt: current.resetAt,
  });
  return { allowed: true, retryAfterSeconds: 0 };
}

export function getRateLimitStoreSize(): number {
  return store.size;
}

export function resetRateLimitStore(): void {
  store.clear();
}
