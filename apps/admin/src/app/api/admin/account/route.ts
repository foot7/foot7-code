import { NextResponse } from 'next/server';
import { z } from 'zod';
import { parseJsonBody, requireAdminOrResponse } from '@/lib/admin-guard';
import { checkRateLimit } from '@/lib/ratelimit';
import {
  createPublicSupabaseClient,
  createServiceSupabaseClient
} from '@/lib/supabase';

const AccountUpdateSchema = z
  .object({
    full_name: z.string().trim().min(2, 'الاسم الكامل يجب أن يكون حرفين على الأقل').max(80),
    job_title: z.string().trim().max(80).default(''),
    current_password: z.string().optional(),
    new_password: z.string().min(8, 'كلمة المرور الجديدة 8 أحرف على الأقل').max(128).optional()
  })
  .refine(
    (d) => !d.new_password || Boolean(d.current_password && d.current_password.length > 0),
    { message: 'أدخل كلمة المرور الحالية لتأكيد تغيير كلمة المرور', path: ['current_password'] }
  );

export async function PATCH(request: Request) {
  const auth = await requireAdminOrResponse();
  if (auth.errorResponse) return auth.errorResponse;

  const { allowed } = await checkRateLimit(`admin-account:${auth.admin.userId}`, 10, 60);
  if (!allowed) {
    return NextResponse.json(
      { error: 'تم تجاوز حد محاولات تحديث الحساب، انتظر دقيقة وأعد المحاولة' },
      { status: 429 }
    );
  }

  const parsed = await parseJsonBody(request, AccountUpdateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { full_name, job_title, current_password, new_password } = parsed.data;
  const service = createServiceSupabaseClient();

  if (new_password && current_password) {
    const publicClient = createPublicSupabaseClient();
    const check = await publicClient.auth.signInWithPassword({
      email: auth.admin.email,
      password: current_password
    });
    if (check.error || !check.data.user) {
      return NextResponse.json(
        { error: 'كلمة المرور الحالية غير صحيحة' },
        { status: 400 }
      );
    }
  }

  const currentAuth = await service.auth.admin.getUserById(auth.admin.userId);
  const existingMeta = (currentAuth.data?.user?.user_metadata ?? {}) as Record<string, unknown>;

  const updatePayload: Parameters<typeof service.auth.admin.updateUserById>[1] = {
    user_metadata: {
      ...existingMeta,
      full_name,
      job_title,
      staff_active: true
    }
  };
  if (new_password) {
    updatePayload.password = new_password;
  }

  const res = await service.auth.admin.updateUserById(auth.admin.userId, updatePayload);
  if (res.error) {
    return NextResponse.json({ error: res.error.message }, { status: 400 });
  }

  // Also sync optional columns in admin_users when migration 006 is applied
  await service
    .from('admin_users')
    .update({
      full_name,
      job_title,
      updated_at: new Date().toISOString()
    })
    .eq('user_id', auth.admin.userId)
    .then(() => {});

  return NextResponse.json({
    ok: true,
    passwordChanged: Boolean(new_password),
    profile: {
      email: auth.admin.email,
      role: auth.admin.role,
      fullName: full_name,
      jobTitle: job_title
    }
  });
}
