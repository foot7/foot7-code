import { NextResponse } from 'next/server';
import { isFanUserSuspended } from '@/lib/fan-helpers';
import { resolveFanProfileFromUser } from '@/lib/fan-profile';
import { createPublicSupabaseClient, hasServiceSupabaseEnv, hasSupabaseEnv } from '@/lib/supabase';

/**
 * Verifies the Fan's Supabase JWT on cold mobile app startup so disabled/deleted accounts
 * are bounced back to the mandatory login screen.
 */
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!hasSupabaseEnv() || !hasServiceSupabaseEnv()) {
    if (token === 'demo-fan-token') {
      // In demo mode, accept demo token without overwriting user's saved display name
      return NextResponse.json(
        { ok: true, source: 'demo-fallback' },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const publicClient = createPublicSupabaseClient();
  const { data, error } = await publicClient.auth.getUser(token);
  if (error || !data.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (isFanUserSuspended(data.user)) {
    return NextResponse.json({ error: 'تم إيقاف هذا الحساب من الإدارة' }, { status: 401 });
  }

  const fan = await resolveFanProfileFromUser(data.user);
  return NextResponse.json({ fan }, { headers: { 'Cache-Control': 'no-store' } });
}
