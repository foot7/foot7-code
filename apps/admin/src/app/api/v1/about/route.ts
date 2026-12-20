import { extractSyncVersion, serveEdgeSnapshot } from '@/lib/cache';
import { fetchAboutSnapshot } from '@/lib/queries';

export async function GET(request: Request) {
  const syncV = extractSyncVersion(request);
  return serveEdgeSnapshot(request, {
    key: `snap:about${syncV}`,
    ttlSeconds: 15,
    sMaxAge: 15,
    swr: 60,
    fetcher: fetchAboutSnapshot,
    errorLabel: 'api/v1/about',
    failureMessage: 'Failed to load app info'
  });
}
