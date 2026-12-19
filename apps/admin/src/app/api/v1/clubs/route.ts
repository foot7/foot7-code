import { extractSyncVersion, serveEdgeSnapshot } from '@/lib/cache';
import { fetchClubsDirectory } from '@/lib/queries';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const groupFilter = (searchParams.get('group') || 'all').trim().slice(0, 64) || 'all';
  const syncV = extractSyncVersion(request);

  return serveEdgeSnapshot(request, {
    key: `snap:clubs:${groupFilter}${syncV}`,
    ttlSeconds: 10,
    sMaxAge: 10,
    swr: 30,
    fetcher: () => fetchClubsDirectory(groupFilter),
    errorLabel: 'api/v1/clubs',
    failureMessage: 'Failed to load clubs'
  });
}
