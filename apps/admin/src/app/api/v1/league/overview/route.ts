import { extractSyncVersion, serveEdgeSnapshot } from '@/lib/cache';
import { fetchLeagueOverview } from '@/lib/queries';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const groupSlug = (searchParams.get('group') || 'group1').trim().slice(0, 64) || 'group1';
  const syncV = extractSyncVersion(request);

  return serveEdgeSnapshot(request, {
    key: `snap:league:${groupSlug}${syncV}`,
    ttlSeconds: 10,
    sMaxAge: 10,
    swr: 30,
    fetcher: () => fetchLeagueOverview(groupSlug),
    errorLabel: 'api/v1/league/overview',
    failureMessage: 'Failed to load league overview'
  });
}
