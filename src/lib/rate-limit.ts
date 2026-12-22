/**
 * In-memory sliding-window rate limiter. Suitable for a single Node.js server
 * (Hostinger, VPS, Docker). On multi-instance or serverless hosting each
 * instance keeps its own window, which still blunts abuse.
 */
type Entry = { hits: number[]; windowMs: number };

const MAX_KEYS = 10_000;
const SWEEP_EVERY_MS = 60_000;

const globalStore = globalThis as unknown as { __primeRateLimitStore?: { entries: Map<string, Entry>; lastSweep: number } };
const state = (globalStore.__primeRateLimitStore ??= { entries: new Map<string, Entry>(), lastSweep: 0 });

export function rateLimit(key: string, { limit, windowMs }: { limit: number; windowMs: number }) {
  const now = Date.now();
  const hits = (state.entries.get(key)?.hits ?? []).filter((time) => now - time < windowMs);

  if (hits.length >= limit) {
    touch(key, { hits, windowMs });
    return { ok: false as const, retryAfter: Math.max(1, Math.ceil((windowMs - (now - hits[0])) / 1000)) };
  }

  hits.push(now);
  touch(key, { hits, windowMs });
  prune(now);
  return { ok: true as const, retryAfter: 0 };
}

/** Re-inserts the key so the map stays ordered from least to most recently used. */
function touch(key: string, entry: Entry) {
  state.entries.delete(key);
  state.entries.set(key, entry);
}

/** Keeps memory bounded when many different keys arrive, without scanning on every request. */
function prune(now: number) {
  if (state.entries.size <= MAX_KEYS) return;
  if (now - state.lastSweep > SWEEP_EVERY_MS) {
    state.lastSweep = now;
    for (const [key, entry] of state.entries) {
      const last = entry.hits[entry.hits.length - 1];
      if (last === undefined || now - last > entry.windowMs) state.entries.delete(key);
    }
  }
  // Still over the cap (a flood of distinct addresses): drop the least recently used keys,
  // so busy shared keys such as the overall sign-in limit are kept.
  let excess = state.entries.size - MAX_KEYS;
  for (const key of state.entries.keys()) {
    if (excess-- <= 0) break;
    state.entries.delete(key);
  }
}

export function resetRateLimits() {
  state.entries.clear();
  state.lastSweep = 0;
}
