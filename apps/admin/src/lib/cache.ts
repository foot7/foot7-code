import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { Redis } from '@upstash/redis';
import { broadcastLeagueSync } from './realtime';
import { createServiceSupabaseClient, hasServiceSupabaseEnv } from './supabase';

// Process-local singleflight & bounded warm memory fallback when Upstash env vars are absent
const inflightRequests = new Map<string, Promise<unknown>>();
const localFallbackCache = new Map<string, { value: unknown; expiresAt: number }>();
const MAX_LOCAL_CACHE_KEYS = 250;

let cachedRedis: Redis | null | undefined;

export function getRedis(): Redis | null {
  if (cachedRedis !== undefined) return cachedRedis;
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    cachedRedis = Redis.fromEnv();
  } else {
    cachedRedis = null;
  }
  return cachedRedis;
}

function setBoundedLocalCache(key: string, value: unknown, ttlSeconds: number) {
  const now = Date.now();
  if (localFallbackCache.size >= MAX_LOCAL_CACHE_KEYS) {
    for (const [k, v] of localFallbackCache) {
      if (v.expiresAt <= now) localFallbackCache.delete(k);
    }
    if (localFallbackCache.size >= MAX_LOCAL_CACHE_KEYS) {
      const oldestKey = localFallbackCache.keys().next().value;
      if (oldestKey) localFallbackCache.delete(oldestKey);
    }
  }
  localFallbackCache.set(key, { value, expiresAt: now + ttlSeconds * 1000 });
}

interface CacheAsideOptions<T> {
  key: string;
  ttlSeconds: number;
  fetcher: () => Promise<T>;
}

/**
 * Multi-layer cache-aside helper designed for high-concurrency read bursts:
 * 1) Reads distributed Upstash Redis snapshot safely (falls back gracefully on transient Redis errors).
 * 2) Coalesces concurrent cold-cache misses per instance via singleflight + short lock.
 * 3) Skips caching null/undefined misses so invalid IDs never bloat cache.
 */
export async function cachedSnapshot<T>({
  key,
  ttlSeconds,
  fetcher
}: CacheAsideOptions<T>): Promise<{ data: T; cacheHit: boolean }> {
  const redis = getRedis();

  if (redis) {
    try {
      const existing = await redis.get<T>(key);
      if (existing !== null && existing !== undefined) {
        return { data: existing, cacheHit: true };
      }
    } catch {
      // Fallback to local memory / DB on Redis network glitch
    }
  } else {
    const localHit = localFallbackCache.get(key);
    if (localHit && localHit.expiresAt > Date.now() && localHit.value !== null && localHit.value !== undefined) {
      return { data: localHit.value as T, cacheHit: true };
    }
  }

  const inflight = inflightRequests.get(key);
  if (inflight) {
    const data = (await inflight) as T;
    return { data, cacheHit: true };
  }

  const promise = (async () => {
    const lockKey = `${key}:lock`;
    let acquiredLock = false;

    if (redis) {
      try {
        acquiredLock = Boolean(await redis.set(lockKey, '1', { nx: true, px: 3000 }));
        if (!acquiredLock) {
          await new Promise((r) => setTimeout(r, 120));
          const warmed = await redis.get<T>(key);
          if (warmed !== null && warmed !== undefined) return warmed;
        }
      } catch {
        acquiredLock = false;
      }
    }

    try {
      const fresh = await fetcher();
      if (fresh !== null && fresh !== undefined) {
        if (redis) {
          await redis.set(key, fresh, { ex: ttlSeconds }).catch(() => {});
        } else {
          setBoundedLocalCache(key, fresh, ttlSeconds);
        }
      }
      return fresh;
    } finally {
      if (redis && acquiredLock) {
        await redis.del(lockKey).catch(() => {});
      }
    }
  })();

  inflightRequests.set(key, promise);
  try {
    const data = await promise;
    return { data, cacheHit: false };
  } finally {
    inflightRequests.delete(key);
  }
}

interface EdgeResponseOptions {
  request: Request;
  sMaxAge: number;
  swr: number;
  cacheHit: boolean;
  dataSource: 'supabase' | 'demo-fallback';
}

export function extractSyncVersion(request: Request): string {
  const v = new URL(request.url).searchParams.get('v')?.trim() ?? '';
  return /^[a-zA-Z0-9_-]{1,24}$/.test(v) ? `:v=${v}` : '';
}

/** Emits CDN-ready Cache-Control + ETag/304 JSON responses for React Native & Edge PoPs. */
export function edgeJsonResponse(
  payload: unknown,
  { request, sMaxAge, swr, cacheHit, dataSource }: EdgeResponseOptions
) {
  const body = JSON.stringify(payload);
  const etag = `"${crypto.createHash('sha1').update(body).digest('base64url')}"`;
  const cacheControl = `public, max-age=0, s-maxage=${sMaxAge}, stale-while-revalidate=${swr}`;

  if (request.headers.get('if-none-match') === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        'Cache-Control': cacheControl
      }
    });
  }

  return new NextResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl,
      ETag: etag,
      'X-Foot7-Cache': cacheHit ? 'HIT' : 'MISS',
      'X-Foot7-Source': dataSource
    }
  });
}

/**
 * Template Method helper for public Edge snapshot endpoints:
 * combines singleflight + Redis/memory caching, 404 handling, ETag/304 negotiation, and error containment.
 */
export async function serveEdgeSnapshot<T extends { source: 'supabase' | 'demo-fallback' }>(
  request: Request,
  options: {
    key: string;
    ttlSeconds: number;
    sMaxAge: number;
    swr: number;
    fetcher: () => Promise<T | null>;
    notFoundError?: string;
    errorLabel: string;
    failureMessage: string;
  }
) {
  try {
    const { data, cacheHit } = await cachedSnapshot<T | null>({
      key: options.key,
      ttlSeconds: options.ttlSeconds,
      fetcher: options.fetcher
    });

    if (!data) {
      return NextResponse.json(
        { error: options.notFoundError ?? 'Not found' },
        { status: 404 }
      );
    }

    return edgeJsonResponse(data, {
      request,
      sMaxAge: options.sMaxAge,
      swr: options.swr,
      cacheHit,
      dataSource: data.source
    });
  } catch (err) {
    console.error(`[${options.errorLabel}] error:`, err);
    return NextResponse.json({ error: options.failureMessage }, { status: 500 });
  }
}

/** Write-through invalidation invoked immediately by Admin mutations. */
export async function invalidateFoot7Cache(keys: string[], _tags: string[] = []) {
  const redis = getRedis();
  if (redis && keys.length > 0) {
    await redis.del(...keys).catch(() => {});
  }
  keys.forEach((k) => localFallbackCache.delete(k));
}

/**
 * Dynamically invalidates snapshots across Redis and local memory,
 * covering all groups, match days, club/player detail snapshots when needed.
 */
export async function invalidateAllLeagueCaches(
  extraKeys: string[] = [],
  extraTags: string[] = [],
  options?: { broadcast?: boolean }
) {
  const keySet = new Set<string>([
    'snap:home',
    'snap:about',
    'snap:league:default',
    'snap:league:group1',
    'snap:league:group2',
    'snap:clubs:all',
    'snap:clubs:group1',
    'snap:clubs:group2',
    'snap:players:all',
    'snap:matches:الكل',
    'snap:matches:all',
    'snap:matches:اليوم',
    'snap:matches:غدا',
    'snap:matches:الخميس',
    'snap:matches:الجمعة',
    ...extraKeys
  ]);

  if (hasServiceSupabaseEnv()) {
    try {
      const db = createServiceSupabaseClient();
      const [groupsRes, matchDaysRes] = await Promise.all([
        db.from('league_groups').select('id, slug'),
        extraTags.includes('matches') || extraKeys.some((k) => k.startsWith('snap:matches:'))
          ? db.from('matches').select('match_day')
          : Promise.resolve({ data: [] as { match_day: string }[] })
      ]);
      for (const g of groupsRes.data ?? []) {
        if (g.slug) {
          keySet.add(`snap:league:${g.slug}`);
          keySet.add(`snap:clubs:${g.slug}`);
        }
        if (g.id) {
          keySet.add(`snap:league:${g.id}`);
          keySet.add(`snap:clubs:${g.id}`);
        }
      }
      for (const m of matchDaysRes.data ?? []) {
        if (m.match_day) keySet.add(`snap:matches:${m.match_day}`);
      }
    } catch {
      // Fallback to static + prefix invalidation if lookup fails
    }
  }

  for (const k of localFallbackCache.keys()) {
    if (
      k.startsWith('snap:league:') ||
      k.startsWith('snap:clubs:') ||
      k.startsWith('snap:matches:') ||
      k.startsWith('snap:club:') ||
      k.startsWith('snap:player:')
    ) {
      keySet.add(k);
    }
  }

  const redis = getRedis();
  if (redis && (extraTags.includes('full-purge') || extraTags.includes('clubs') || extraTags.includes('players'))) {
    try {
      const prefixes = [
        ...(extraTags.includes('full-purge') || extraTags.includes('clubs') ? ['snap:club:*'] : []),
        ...(extraTags.includes('full-purge') || extraTags.includes('players') ? ['snap:player:*'] : [])
      ];
      for (const pattern of prefixes) {
        const matched = await redis.keys(pattern);
        for (const k of matched) keySet.add(k);
      }
    } catch {
      // Ignore scan failure cleanly
    }
  }

  await Promise.all([
    invalidateFoot7Cache(Array.from(keySet), extraTags),
    options?.broadcast !== false
      ? broadcastLeagueSync(extraTags.join(',') || 'all').catch(() => {})
      : Promise.resolve()
  ]);
}
