import { NextResponse } from 'next/server';
import { extractSyncVersion, serveEdgeSnapshot } from '@/lib/cache';
import { fetchClubDetail } from '@/lib/queries';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const cleanId = String(id || '').trim().slice(0, 120);
  if (!cleanId) {
    return NextResponse.json({ error: 'Club not found' }, { status: 404 });
  }

  const syncV = extractSyncVersion(request);
  return serveEdgeSnapshot(request, {
    key: `snap:club:${cleanId}${syncV}`,
    ttlSeconds: 10,
    sMaxAge: 10,
    swr: 30,
    fetcher: () => fetchClubDetail(cleanId),
    notFoundError: 'Club not found',
    errorLabel: 'api/v1/clubs/[id]',
    failureMessage: 'Failed to load club detail'
  });
}
