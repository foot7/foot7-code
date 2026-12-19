import { extractSyncVersion, serveEdgeSnapshot } from '@/lib/cache';
import { fetchPlayersDirectory } from '@/lib/queries';

export async function GET(request: Request) {
  const syncV = extractSyncVersion(request);
  return serveEdgeSnapshot(request, {
    key: `snap:players:all${syncV}`,
    ttlSeconds: 10,
    sMaxAge: 10,
    swr: 30,
    fetcher: fetchPlayersDirectory,
    errorLabel: 'api/v1/players',
    failureMessage: 'Failed to load players'
  });
}
