import { extractSyncVersion, serveEdgeSnapshot } from '@/lib/cache';
import { fetchHomeSnapshot } from '@/lib/queries';

export async function GET(request: Request) {
  const syncV = extractSyncVersion(request);
  return serveEdgeSnapshot(request, {
    key: `snap:home${syncV}`,
    ttlSeconds: 5,
    sMaxAge: 5,
    swr: 15,
    fetcher: fetchHomeSnapshot,
    errorLabel: 'api/v1/home',
    failureMessage: 'Failed to load home feed'
  });
}
