import { extractSyncVersion, serveEdgeSnapshot } from '@/lib/cache';
import { fetchMatchesByDay } from '@/lib/queries';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const dayParam = ((searchParams.get('day') || 'الكل').trim() || 'الكل').slice(0, 64);
  const syncV = extractSyncVersion(request);

  return serveEdgeSnapshot(request, {
    key: `snap:matches:${dayParam}${syncV}`,
    ttlSeconds: 5,
    sMaxAge: 5,
    swr: 15,
    fetcher: () => fetchMatchesByDay(dayParam),
    errorLabel: 'api/v1/matches',
    failureMessage: 'Failed to load matches'
  });
}
