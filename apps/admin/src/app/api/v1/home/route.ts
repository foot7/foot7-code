import { NextResponse } from 'next/server';
import { cachedSnapshot, edgeJsonResponse } from '@/lib/cache';
import { fetchHomeSnapshot } from '@/lib/queries';

export async function GET(request: Request) {
  try {
    const { data, cacheHit } = await cachedSnapshot({
      key: 'snap:home',
      ttlSeconds: 20,
      fetcher: fetchHomeSnapshot
    });

    return edgeJsonResponse(data, {
      request,
      sMaxAge: 20,
      swr: 60,
      cacheHit,
      dataSource: data.source
    });
  } catch (err) {
    console.error('[api/v1/home] error:', err);
    return NextResponse.json({ error: 'Failed to load home feed' }, { status: 500 });
  }
}
