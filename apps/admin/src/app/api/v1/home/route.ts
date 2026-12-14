import { NextResponse } from 'next/server';
import { cachedSnapshot, edgeJsonResponse, extractSyncVersion } from '@/lib/cache';
import { fetchHomeSnapshot } from '@/lib/queries';

export async function GET(request: Request) {
  try {
    const syncV = extractSyncVersion(request);
    const { data, cacheHit } = await cachedSnapshot({
      key: `snap:home${syncV}`,
      ttlSeconds: 5,
      fetcher: fetchHomeSnapshot
    });

    return edgeJsonResponse(data, {
      request,
      sMaxAge: 5,
      swr: 15,
      cacheHit,
      dataSource: data.source
    });
  } catch (err) {
    console.error('[api/v1/home] error:', err);
    return NextResponse.json({ error: 'Failed to load home feed' }, { status: 500 });
  }
}
