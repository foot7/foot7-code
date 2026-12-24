import { NextResponse } from 'next/server';
import { requireAdminOrResponse } from '@/lib/admin-guard';
import { invalidateAllLeagueCaches } from '@/lib/cache';

/**
 * Full Edge + Redis cache purge tool for Admin emergency refreshes.
 */
export async function POST() {
  const auth = await requireAdminOrResponse({
    allowedRoles: ['super_admin', 'admin'],
    rateLimit: { scope: 'admin-purge', max: 10, windowSec: 60 }
  });
  if (auth.errorResponse) return auth.errorResponse;

  await invalidateAllLeagueCaches(
    [
      'snap:matches:الكل',
      'snap:matches:اليوم',
      'snap:matches:غدا',
      'snap:matches:الخميس',
      'snap:matches:الجمعة'
    ],
    ['matches', 'news', 'players', 'clubs', 'full-purge']
  );

  return NextResponse.json({ purged: true, at: new Date().toISOString() });
}
