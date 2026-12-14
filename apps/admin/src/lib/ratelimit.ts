import { Ratelimit } from '@upstash/ratelimit';
import { getRedis } from './cache';

const localBucket = new Map<string, { count: number; resetAt: number }>();

let cachedFanLimiter: Ratelimit | null | undefined;

function getFanRateLimiter(): Ratelimit | null {
  if (cachedFanLimiter !== undefined) return cachedFanLimiter;
  const redis = getRedis();
  cachedFanLimiter = redis
    ? new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(8, '60 s'),
        prefix: 'rl:fan'
      })
    : null;
  return cachedFanLimiter;
}

export async function checkWriteRateLimit(ipKey: string): Promise<{ allowed: boolean }> {
  const limiter = getFanRateLimiter();
  if (limiter) {
    try {
      const { success } = await limiter.limit(ipKey);
      return { allowed: success };
    } catch {
      // Fallback to in-memory window if Redis temporarily errors
    }
  }

  const now = Date.now();
  if (localBucket.size > 300) {
    for (const [k, v] of localBucket) {
      if (v.resetAt <= now) localBucket.delete(k);
    }
  }

  const entry = localBucket.get(ipKey);
  if (!entry || entry.resetAt <= now) {
    localBucket.set(ipKey, { count: 1, resetAt: now + 60_000 });
    return { allowed: true };
  }
  entry.count += 1;
  return { allowed: entry.count <= 8 };
}
