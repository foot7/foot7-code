import { NextResponse } from 'next/server';
import { z } from 'zod';
import { parseJsonBody } from '@/lib/admin-guard';
import { fetchAdminRecordByUserId, getAdminSession } from '@/lib/auth';
import { checkWriteRateLimit, getClientIp } from '@/lib/ratelimit';
import { normalizeAdminRole } from '@/lib/roles';
import {
  createAdminSsrClient,
  createServiceSupabaseClient,
  hasServiceSupabaseEnv,
  hasSupabaseEnv,
  isDemoFallbackAllowed
} from '@/lib/supabase';

const AdminLoginSchema = z.object({
  email: z.string().trim().toLowerCase().email('أدخل بريداً إلكترونياً صحيحاً'),
  password: z.string().min(1, 'أدخل كلمة المرور').max(128)
});

/** Verifies whether the current Supabase browser cookie belongs to an active Admin. */
export async function GET() {
  if (!hasSupabaseEnv() || !hasServiceSupabaseEnv()) {
    if (!isDemoFallbackAllowed()) {
      return NextResponse.json(
        { ok: false, error: 'الخدمة غير مهيأة بالكامل في بيئة الإنتاج' },
        { status: 503 }
      );
    }
    return NextResponse.json({
      ok: true,
      mode: 'demo',
      role: 'super_admin',
      fullName: 'وضع العرض',
      jobTitle: 'مدير عام'
    });
  }
  const admin = await getAdminSession();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: 'هذا الحساب غير مسجل أو تم تعطيله من الإدارة' },
      { status: 403 }
    );
  }
  return NextResponse.json({
    ok: true,
    email: admin.email,
    role: admin.role,
    fullName: admin.fullName,
    jobTitle: admin.jobTitle
  });
}

/**
 * Server-side Admin Sign-In: authenticates with Supabase Auth, verifies active status in `admin_users`,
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
    if (!isDemoFallbackAllowed()) {
      return NextResponse.json(
        { ok: false, error: 'الخدمة غير مهيأة بالكامل في بيئة الإنتاج' },
        { status: 503 }
      );
    }
    return NextResponse.json({ ok: true, mode: 'demo', role: 'super_admin' });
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
  const adminRow = await fetchAdminRecordByUserId(service, data.user.id);
  const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;

  if (!adminRow) {
    await ssr.auth.signOut().catch(() => {});
    return NextResponse.json(
      { ok: false, error: 'هذا الحساب غير مسجل ضمن المشرفين (admin_users)' },
      { status: 403 }
    );
  }

  if (adminRow.is_active === false || meta.staff_active === false) {
    await ssr.auth.signOut().catch(() => {});
    return NextResponse.json(
      { ok: false, error: 'تم إيقاف هذا الحساب الإداري — راجع المدير العام' },
      { status: 403 }
    );
  }

  return NextResponse.json({
    ok: true,
    email: adminRow.email,
    role: normalizeAdminRole(adminRow.role),
    fullName:
      (adminRow.full_name && adminRow.full_name.trim()) ||
      (typeof meta.full_name === 'string' ? meta.full_name.trim() : '') ||
      adminRow.email.split('@')[0],
    jobTitle:
      (adminRow.job_title && adminRow.job_title.trim()) ||
      (typeof meta.job_title === 'string' ? meta.job_title.trim() : '') ||
      ''
  });
}

/** Signs the current Admin out cleanly by clearing SSR auth cookies. */
export async function DELETE() {
  if (hasSupabaseEnv()) {
    const ssr = await createAdminSsrClient();
    await ssr.auth.signOut().catch(() => {});
  }
  return NextResponse.json({ ok: true });
}
