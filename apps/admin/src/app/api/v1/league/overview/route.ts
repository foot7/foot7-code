import { NextResponse } from 'next/server';
import { cachedSnapshot, edgeJsonResponse } from '@/lib/cache';
import { fetchLeagueOverview } from '@/lib/queries';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const groupSlug = (searchParams.get('group') || 'group1').trim().slice(0, 64) || 'group1';

    const { data, cacheHit } = await cachedSnapshot({
      key: `snap:league:${groupSlug}`,
      ttlSeconds: 30,
      fetcher: () => fetchLeagueOverview(groupSlug)
    });

    return edgeJsonResponse(data, {
      request,
      sMaxAge: 30,
      swr: 120,
      cacheHit,
      dataSource: data.source
    });
  } catch (err) {
    console.error('[api/v1/league/overview] error:', err);
    return NextResponse.json({ error: 'Failed to load league overview' }, { status: 500 });
  }
}
