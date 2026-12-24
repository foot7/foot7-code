import { Redis } from '@upstash/redis';

let cachedRedis: Redis | null | undefined;

/** Shared lazy Upstash Redis singleton used by both edge snapshot caching and rate limiting. */
export function getRedis(): Redis | null {
  if (cachedRedis !== undefined) return cachedRedis;
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    cachedRedis = Redis.fromEnv();
  } else {
    cachedRedis = null;
  }
  return cachedRedis;
}
