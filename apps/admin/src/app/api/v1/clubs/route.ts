import { NextResponse } from 'next/server';
import { cachedSnapshot, edgeJsonResponse } from '@/lib/cache';
import { fetchClubsDirectory } from '@/lib/queries';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const groupFilter = (searchParams.get('group') || 'all').trim().slice(0, 64) || 'all';

    const { data, cacheHit } = await cachedSnapshot({
      key: `snap:clubs:${groupFilter}`,
      ttlSeconds: 60,
      fetcher: () => fetchClubsDirectory(groupFilter)
    });

    return edgeJsonResponse(data, {
      request,
      sMaxAge: 60,
      swr: 300,
      cacheHit,
      dataSource: data.source
    });
  } catch (err) {
    console.error('[api/v1/clubs] error:', err);
    return NextResponse.json({ error: 'Failed to load clubs' }, { status: 500 });
  }
}
