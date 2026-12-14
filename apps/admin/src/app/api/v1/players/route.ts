import { NextResponse } from 'next/server';
import { cachedSnapshot, edgeJsonResponse } from '@/lib/cache';
import { fetchPlayersDirectory } from '@/lib/queries';

export async function GET(request: Request) {
  try {
    const { data, cacheHit } = await cachedSnapshot({
      key: 'snap:players:all',
      ttlSeconds: 60,
      fetcher: fetchPlayersDirectory
    });

    return edgeJsonResponse(data, {
      request,
      sMaxAge: 60,
      swr: 300,
      cacheHit,
      dataSource: data.source
    });
  } catch (err) {
    console.error('[api/v1/players] error:', err);
    return NextResponse.json({ error: 'Failed to load players' }, { status: 500 });
  }
}
