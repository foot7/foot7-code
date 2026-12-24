import { NextResponse } from 'next/server';
import { Ratelimit } from '@upstash/ratelimit';
import { getRedis } from './redis';

const localBucket = new Map<string, { count: number; resetAt: number }>();
const limiterCache = new Map<string, Ratelimit | null>();
let warnedMissingRedis = false;

function warnIfRedisMissingInProd() {
  if (warnedMissingRedis || process.env.NODE_ENV !== 'production') return;
  warnedMissingRedis = true;
  console.warn(
    '[ratelimit] UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN are not configured; using per-instance memory rate limiting.'
  );
}

/** Extracts a sanitized client IP prioritizing platform-verified headers over spoofable proxy headers. */
export function getClientIp(request: Request): string {
  const realIp = request.headers.get('x-real-ip')?.trim();
  const vercelForwarded = request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim();
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const raw = realIp || vercelForwarded || forwarded || 'unknown';
  return raw.replace(/[^a-zA-Z0-9.:_-]/g, '').slice(0, 64) || 'unknown';
}

function getRateLimiter(maxRequests: number, windowSec: number): Ratelimit | null {
  const bucketKey = `${maxRequests}:${windowSec}`;
  if (limiterCache.has(bucketKey)) {
    return limiterCache.get(bucketKey) ?? null;
  }
  const redis = getRedis();
  if (!redis) {
    warnIfRedisMissingInProd();
  }
  const instance = redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(maxRequests, `${windowSec} s`),
        prefix: `rl:${bucketKey}`
      })
    : null;
  limiterCache.set(bucketKey, instance);
  return instance;
}

/** Parameterized distributed rate limiter (Upstash Redis with bounded in-memory fallback). */
export async function checkRateLimit(
  key: string,
  maxRequests = 8,
  windowSec = 60
): Promise<{ allowed: boolean }> {
  const limiter = getRateLimiter(maxRequests, windowSec);
  if (limiter) {
    try {
      const { success } = await limiter.limit(key);
      return { allowed: success };
    } catch {
      // Fallback to in-memory window if Redis temporarily errors
    }
  }

  const now = Date.now();
  const windowMs = windowSec * 1000;
  if (localBucket.size > 500) {
    for (const [k, v] of localBucket) {
      if (v.resetAt <= now) localBucket.delete(k);
    }
  }

  const scopedKey = `${maxRequests}:${windowSec}:${key}`;
  const entry = localBucket.get(scopedKey);
  if (!entry || entry.resetAt <= now) {
    localBucket.set(scopedKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }
  entry.count += 1;
  return { allowed: entry.count <= maxRequests };
}

export async function checkWriteRateLimit(ipKey: string): Promise<{ allowed: boolean }> {
  return checkRateLimit(ipKey, 8, 60);
}

/** Shared helper returning a uniform HTTP 429 response when a rate limit is exceeded. */
export async function rateLimitOrResponse(
  key: string,
  maxRequests: number,
  windowSec: number,
  message = 'تم تجاوز الحد المسموح للطلبات، انتظر قليلاً ثم أعد المحاولة'
): Promise<NextResponse | null> {
  const { allowed } = await checkRateLimit(key, maxRequests, windowSec);
  if (allowed) return null;
  return NextResponse.json(
    { error: message },
    { status: 429, headers: { 'Retry-After': String(windowSec) } }
  );
}
