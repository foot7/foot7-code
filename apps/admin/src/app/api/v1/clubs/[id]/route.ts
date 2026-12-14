import { NextResponse } from 'next/server';
import { cachedSnapshot, edgeJsonResponse, extractSyncVersion } from '@/lib/cache';
import { fetchClubDetail } from '@/lib/queries';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const syncV = extractSyncVersion(request);
    const { data, cacheHit } = await cachedSnapshot({
      key: `snap:club:${id}${syncV}`,
      ttlSeconds: 10,
      fetcher: () => fetchClubDetail(id)
    });

    if (!data) {
      return NextResponse.json({ error: 'Club not found' }, { status: 404 });
    }

    return edgeJsonResponse(data, {
      request,
      sMaxAge: 10,
      swr: 30,
      cacheHit,
      dataSource: data.source
    });
  } catch (err) {
    console.error('[api/v1/clubs/[id]] error:', err);
    return NextResponse.json({ error: 'Failed to load club detail' }, { status: 500 });
  }
}
