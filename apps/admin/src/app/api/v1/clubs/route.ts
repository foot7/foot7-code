import { NextResponse } from 'next/server';
import { cachedSnapshot, edgeJsonResponse, extractSyncVersion } from '@/lib/cache';
import { fetchClubsDirectory } from '@/lib/queries';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const groupFilter = (searchParams.get('group') || 'all').trim().slice(0, 64) || 'all';
    const syncV = extractSyncVersion(request);

    const { data, cacheHit } = await cachedSnapshot({
      key: `snap:clubs:${groupFilter}${syncV}`,
      ttlSeconds: 10,
      fetcher: () => fetchClubsDirectory(groupFilter)
    });

    return edgeJsonResponse(data, {
      request,
      sMaxAge: 10,
      swr: 30,
      cacheHit,
      dataSource: data.source
    });
  } catch (err) {
    console.error('[api/v1/clubs] error:', err);
    return NextResponse.json({ error: 'Failed to load clubs' }, { status: 500 });
  }
}
