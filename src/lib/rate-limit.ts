export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

interface BucketEntry {
  hits: number[];
}

const MAX_BUCKETS = 5000;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

const buckets = new Map<string, BucketEntry>();
let lastCleanup = Date.now();

function pruneExpired(now: number, windowMs: number): void {
  if (now - lastCleanup < CLEANUP_INTERVAL_MS && buckets.size < MAX_BUCKETS) {
    return;
  }
  lastCleanup = now;
  const cutoff = now - windowMs;
  for (const [key, entry] of buckets) {
    const active = entry.hits.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      buckets.delete(key);
    } else {
      entry.hits = active;
    }
  }
  // If still oversized under heavy abuse, drop oldest entries
  if (buckets.size >= MAX_BUCKETS) {
    const toDelete = buckets.size - Math.floor(MAX_BUCKETS * 0.8);
    let removed = 0;
    for (const key of buckets.keys()) {
      buckets.delete(key);
      removed += 1;
      if (removed >= toDelete) break;
    }
  }
}

export function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

/**
 * Simple sliding-window in-memory rate limiter for Next.js API routes.
 * Trade-off: state is per warm serverless instance (resets on cold start).
 * Blocks rapid guessing/spam bursts without adding a DB round-trip per call.
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  pruneExpired(now, windowMs);

  const cutoff = now - windowMs;
  const existing = buckets.get(key);
  const recent = existing ? existing.hits.filter((ts) => ts > cutoff) : [];

  if (recent.length >= limit) {
    const oldest = recent[0];
    const retryAfterMs = Math.max(1000, oldest + windowMs - now);
    buckets.set(key, { hits: recent });
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  recent.push(now);
  buckets.set(key, { hits: recent });
  return { allowed: true, retryAfterSeconds: 0 };
}
