import { NextResponse } from 'next/server';
import { z } from 'zod';
import { parseJsonBody } from '@/lib/admin-guard';
import { getAdminSession } from '@/lib/auth';
import { checkWriteRateLimit } from '@/lib/ratelimit';
import {
  createAdminSsrClient,
  createServiceSupabaseClient,
  hasServiceSupabaseEnv,
  hasSupabaseEnv
} from '@/lib/supabase';

const AdminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('أدخل بريداً إلكترونياً صحيحاً'),
  password: z.string().min(1, 'أدخل كلمة المرور').max(128)
});

function getClientIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip')?.trim() ||
    request.headers.get('x-real-ip')?.trim() ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'local'
  );
}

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

/**
 * Server-side Admin Sign-In: authenticates with Supabase Auth, verifies `admin_users`,
 * and sets SSR session cookies on the same origin without relying on browser-to-Supabase calls.
 */
export async function POST(request: Request) {
  const { allowed } = await checkWriteRateLimit(`admin-login:${getClientIp(request)}`);
  if (!allowed) {
    return NextResponse.json(
      { ok: false, error: 'محاولات دخول كثيرة، انتظر دقيقة وأعد المحاولة' },
      { status: 429 }
    );
  }

  const parsed = await parseJsonBody(request, AdminLoginSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  if (!hasSupabaseEnv() || !hasServiceSupabaseEnv()) {
    return NextResponse.json({ ok: true, mode: 'demo' });
  }

  const ssr = await createAdminSsrClient();
  const { data, error } = await ssr.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password
  });

  if (error || !data.user) {
    return NextResponse.json(
      { ok: false, error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' },
      { status: 401 }
    );
  }

  const service = createServiceSupabaseClient();
  const { data: adminRow } = await service
    .from('admin_users')
    .select('user_id, email')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (!adminRow) {
    await ssr.auth.signOut().catch(() => {});
    return NextResponse.json(
      { ok: false, error: 'هذا الحساب غير مسجل ضمن المشرفين (admin_users)' },
      { status: 403 }
    );
  }

  return NextResponse.json({ ok: true, email: adminRow.email });
}

/** Signs the current Admin out cleanly by clearing SSR auth cookies. */
export async function DELETE() {
  if (hasSupabaseEnv()) {
    const ssr = await createAdminSsrClient();
    await ssr.auth.signOut().catch(() => {});
  }
  return NextResponse.json({ ok: true });
}
