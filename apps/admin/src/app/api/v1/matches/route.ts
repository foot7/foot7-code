import { NextResponse } from 'next/server';
import { cachedSnapshot, edgeJsonResponse } from '@/lib/cache';
import { fetchMatchesByDay } from '@/lib/queries';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dayParam = ((searchParams.get('day') || 'الكل').trim() || 'الكل').slice(0, 64);

    const { data, cacheHit } = await cachedSnapshot({
      key: `snap:matches:${dayParam}`,
      ttlSeconds: 5,
      fetcher: () => fetchMatchesByDay(dayParam)
    });

    return edgeJsonResponse(data, {
      request,
      sMaxAge: 5,
      swr: 15,
      cacheHit,
      dataSource: data.source
    });
  } catch (err) {
    console.error('[api/v1/matches] error:', err);
    return NextResponse.json({ error: 'Failed to load matches' }, { status: 500 });
  }
}
