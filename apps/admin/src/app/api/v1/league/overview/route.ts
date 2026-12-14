import { NextResponse } from 'next/server';
import { cachedSnapshot, edgeJsonResponse, extractSyncVersion } from '@/lib/cache';
import { fetchLeagueOverview } from '@/lib/queries';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const groupSlug = (searchParams.get('group') || 'group1').trim().slice(0, 64) || 'group1';
    const syncV = extractSyncVersion(request);

    const { data, cacheHit } = await cachedSnapshot({
      key: `snap:league:${groupSlug}${syncV}`,
      ttlSeconds: 10,
      fetcher: () => fetchLeagueOverview(groupSlug)
    });

    return edgeJsonResponse(data, {
      request,
      sMaxAge: 10,
      swr: 30,
      cacheHit,
      dataSource: data.source
    });
  } catch (err) {
    console.error('[api/v1/league/overview] error:', err);
    return NextResponse.json({ error: 'Failed to load league overview' }, { status: 500 });
  }
}
