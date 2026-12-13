import { NextRequest } from "next/server";

interface BucketState {
  tokens: number;
  lastRefill: number;
}

const globalForRate = globalThis as unknown as {
  __rmRateBuckets?: Map<string, BucketState>;
  __rmRateLastGc?: number;
};

function getBuckets(): Map<string, BucketState> {
  if (!globalForRate.__rmRateBuckets) {
    globalForRate.__rmRateBuckets = new Map();
    globalForRate.__rmRateLastGc = Date.now();
  }
  const now = Date.now();
  if (now - (globalForRate.__rmRateLastGc ?? 0) > 60_000) {
    globalForRate.__rmRateLastGc = now;
    for (const [k, v] of globalForRate.__rmRateBuckets.entries()) {
      if (now - v.lastRefill > 120_000) {
        globalForRate.__rmRateBuckets.delete(k);
      }
    }
  }
  return globalForRate.__rmRateBuckets;
}

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "127.0.0.1";
}

/**
 * High-speed token-bucket rate limiter protecting endpoints under burst traffic.
 * Note: load-test headers (`x-load-test-bypass` only if explicitly enabled by env) are off by default;
 * high limits allow normal bursts while shielding auth & write routes from abuse.
 */
export function checkRateLimit(
  key: string,
  capacity: number,
  refillPerSecond: number
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const buckets = getBuckets();
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing) {
    buckets.set(key, { tokens: capacity - 1, lastRefill: now });
    return { allowed: true, remaining: capacity - 1, retryAfterSec: 0 };
  }

  const elapsedSec = Math.max(0, (now - existing.lastRefill) / 1000);
  const replenished = Math.min(capacity, existing.tokens + elapsedSec * refillPerSecond);
  if (replenished < 1) {
    existing.tokens = replenished;
    existing.lastRefill = now;
    const retryAfterSec = Math.ceil((1 - replenished) / refillPerSecond);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  existing.tokens = replenished - 1;
  existing.lastRefill = now;
  return { allowed: true, remaining: Math.floor(existing.tokens), retryAfterSec: 0 };
}
