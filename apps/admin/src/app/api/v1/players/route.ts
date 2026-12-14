import { NextResponse } from 'next/server';
import { cachedSnapshot, edgeJsonResponse, extractSyncVersion } from '@/lib/cache';
import { fetchPlayersDirectory } from '@/lib/queries';

export async function GET(request: Request) {
  try {
    const syncV = extractSyncVersion(request);
    const { data, cacheHit } = await cachedSnapshot({
      key: `snap:players:all${syncV}`,
      ttlSeconds: 10,
      fetcher: fetchPlayersDirectory
    });

    return edgeJsonResponse(data, {
      request,
      sMaxAge: 10,
      swr: 30,
      cacheHit,
      dataSource: data.source
    });
  } catch (err) {
    console.error('[api/v1/players] error:', err);
    return NextResponse.json({ error: 'Failed to load players' }, { status: 500 });
  }
}
