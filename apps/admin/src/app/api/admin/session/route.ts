import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth';
import { hasServiceSupabaseEnv, hasSupabaseEnv } from '@/lib/supabase';

/** Verifies whether the current Supabase browser cookie belongs to a registered Admin. */
export async function GET() {
  if (!hasSupabaseEnv() || !hasServiceSupabaseEnv()) {
    return NextResponse.json({ ok: true, mode: 'demo' });
  }
  const admin = await getAdminSession();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: 'هذا الحساب غير مسجل ضمن المشرفين (admin_users)' },
      { status: 403 }
    );
  }
  return NextResponse.json({ ok: true, email: admin.email });
}
