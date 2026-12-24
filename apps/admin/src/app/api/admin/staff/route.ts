import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  dbErrorResponse,
  parseJsonBody,
  requireSuperAdminOrResponse,
  safeErrorResponse,
  validateUuidParam
} from '@/lib/admin-guard';
import type { AdminRole } from '@/lib/roles';
import { listMergedStaffMembers } from '@/lib/staff-helpers';
import { createServiceSupabaseClient, listAllAuthUsers } from '@/lib/supabase';

const ROLE_ENUM = z.enum(['super_admin', 'admin', 'editor', 'match_operator']);

const StaffCreateSchema = z.object({
  email: z.string().trim().toLowerCase().email('أدخل بريداً إلكترونياً صحيحاً'),
  password: z.string().min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل').max(128),
  full_name: z.string().trim().min(2, 'اسم الموظف مطلوب').max(80),
  job_title: z.string().trim().max(80).default(''),
  role: ROLE_ENUM.default('editor')
});

const StaffPatchSchema = z.object({
  user_id: z.string().uuid('معرف الموظف غير صالح'),
  role: ROLE_ENUM.optional(),
  full_name: z.string().trim().min(2).max(80).optional(),
  job_title: z.string().trim().max(80).optional(),
  is_active: z.boolean().optional(),
  new_password: z.string().min(8, 'كلمة المرور الجديدة 8 أحرف على الأقل').max(128).optional()
});

async function upsertAdminRow(
  db: ReturnType<typeof createServiceSupabaseClient>,
  payload: {
    user_id: string;
    email: string;
    role: AdminRole;
    full_name: string;
    job_title: string;
    is_active: boolean;
    created_by: string;
  }
) {
  const fullAttempt = await db
    .from('admin_users')
    .upsert(
      { ...payload, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    )
    .select('user_id, email, role, created_at')
    .single();

  if (!fullAttempt.error) return fullAttempt;

  return db
    .from('admin_users')
    .upsert(
      { user_id: payload.user_id, email: payload.email, role: payload.role },
      { onConflict: 'user_id' }
    )
    .select('user_id, email, role, created_at')
    .single();
}

export async function GET() {
  const auth = await requireSuperAdminOrResponse();
  if (auth.errorResponse) return auth.errorResponse;

  const db = createServiceSupabaseClient();
  const staff = await listMergedStaffMembers(db);
  return NextResponse.json({ staff });
}

export async function POST(request: Request) {
  const auth = await requireSuperAdminOrResponse({ scope: 'admin-staff', max: 25, windowSec: 60 });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, StaffCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { email, password, full_name, job_title, role } = parsed.data;
  const db = createServiceSupabaseClient();

  const existingAdmin = await db
    .from('admin_users')
    .select('user_id')
    .eq('email', email)
    .maybeSingle();
  if (existingAdmin.data?.user_id) {
    return NextResponse.json(
      { error: 'هذا البريد مسجل بالفعل ضمن الحسابات الإدارية' },
      { status: 409 }
    );
  }

  let targetUserId: string | null = null;

  const createdAuth = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name,
      job_title,
      staff_active: true
    }
  });

  if (createdAuth.data?.user) {
    targetUserId = createdAuth.data.user.id;
  } else {
    // If email already existed in auth.users (e.g. an existing account being promoted), resolve its ID
    const allUsers = await listAllAuthUsers(db);
    const match = allUsers.find(
      (u) => (u.email ?? '').toLowerCase() === email
    );
    if (!match) {
      return safeErrorResponse(
        'staff/createUser',
        createdAuth.error,
        'تعذر إنشاء حساب الموظف في نظام المصادقة',
        400
      );
    }
    targetUserId = match.id;
    await db.auth.admin.updateUserById(targetUserId, {
      password,
      email_confirm: true,
      ban_duration: 'none',
      user_metadata: {
        ...(match.user_metadata ?? {}),
        full_name,
        job_title,
        staff_active: true
      }
    });
  }

  const saved = await upsertAdminRow(db, {
    user_id: targetUserId,
    email,
    role,
    full_name,
    job_title,
    is_active: true,
    created_by: auth.admin.userId
  });
  if (saved.error) return dbErrorResponse(saved.error, 'تعذر حفظ صلاحيات الموظف');

  const staff = await listMergedStaffMembers(db);
  const member = staff.find((m) => m.user_id === targetUserId) ?? {
    user_id: targetUserId,
    email,
    role,
    full_name,
    job_title,
    is_active: true,
    created_at: new Date().toISOString(),
    last_sign_in_at: null
  };

  return NextResponse.json({ member, staff }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireSuperAdminOrResponse({ scope: 'admin-staff', max: 25, windowSec: 60 });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, StaffPatchSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { user_id, role, full_name, job_title, is_active, new_password } = parsed.data;
  const db = createServiceSupabaseClient();

  const currentList = await listMergedStaffMembers(db);
  const target = currentList.find((m) => m.user_id === user_id);
  if (!target) {
    return NextResponse.json({ error: 'حساب الموظف غير موجود' }, { status: 404 });
  }

  const activeSuperAdmins = currentList.filter(
    (m) => m.role === 'super_admin' && m.is_active
  );
  const isTargetOnlyActiveSuper =
    target.role === 'super_admin' && target.is_active && activeSuperAdmins.length <= 1;

  if (user_id === auth.admin.userId && role && role !== 'super_admin') {
    return NextResponse.json(
      { error: 'لا يمكنك تخفيض صلاحية حسابك الحالي بنفسك' },
      { status: 400 }
    );
  }
  if (user_id === auth.admin.userId && is_active === false) {
    return NextResponse.json(
      { error: 'لا يمكنك تعطيل حسابك الحالي أثناء تسجيل الدخول' },
      { status: 400 }
    );
  }
  if (isTargetOnlyActiveSuper && ((role && role !== 'super_admin') || is_active === false)) {
    return NextResponse.json(
      { error: 'يجب الإبقاء على حساب مدير عام (Super Admin) نشط واحد على الأقل' },
      { status: 400 }
    );
  }

  const existingAuth = await db.auth.admin.getUserById(user_id);
  const existingMeta = (existingAuth.data?.user?.user_metadata ?? {}) as Record<string, unknown>;
  const nextActive = is_active !== undefined ? is_active : target.is_active;
  const nextFullName = full_name !== undefined ? full_name : target.full_name;
  const nextJobTitle = job_title !== undefined ? job_title : target.job_title;

  const authUpdate: Parameters<typeof db.auth.admin.updateUserById>[1] = {
    ban_duration: nextActive ? 'none' : '876000h',
    user_metadata: {
      ...existingMeta,
      full_name: nextFullName,
      job_title: nextJobTitle,
      staff_active: nextActive
    }
  };
  if (new_password) {
    authUpdate.password = new_password;
  }

  const authRes = await db.auth.admin.updateUserById(user_id, authUpdate);
  if (authRes.error) {
    return safeErrorResponse(
      'staff/updateUserById',
      authRes.error,
      'تعذر تحديث بيانات دخول الموظف',
      400
    );
  }

  const fullDbPatch = await db
    .from('admin_users')
    .update({
      role: role ?? target.role,
      full_name: nextFullName,
      job_title: nextJobTitle,
      is_active: nextActive,
      updated_at: new Date().toISOString()
    })
    .eq('user_id', user_id);

  if (fullDbPatch.error) {
    const baseDbPatch = await db
      .from('admin_users')
      .update({ role: role ?? target.role })
      .eq('user_id', user_id);
    if (baseDbPatch.error) {
      return dbErrorResponse(baseDbPatch.error, 'تعذر تحديث بيانات الموظف');
    }
  }

  const staff = await listMergedStaffMembers(db);
  const member = staff.find((m) => m.user_id === user_id);
  return NextResponse.json({ member, staff });
}

export async function DELETE(request: Request) {
  const auth = await requireSuperAdminOrResponse({ scope: 'admin-staff', max: 25, windowSec: 60 });
  if (auth.errorResponse) return auth.errorResponse;

  const valid = validateUuidParam(
    new URL(request.url).searchParams.get('userId'),
    'معرف الموظف مطلوب'
  );
  if (valid.errorResponse) return valid.errorResponse;

  if (valid.id === auth.admin.userId) {
    return NextResponse.json(
      { error: 'لا يمكنك حذف حسابك الإداري الحالي أثناء تسجيل الدخول' },
      { status: 400 }
    );
  }

  const db = createServiceSupabaseClient();
  const currentList = await listMergedStaffMembers(db);
  const target = currentList.find((m) => m.user_id === valid.id);
  if (!target) {
    return NextResponse.json({ error: 'الموظف غير موجود' }, { status: 404 });
  }

  const activeSupers = currentList.filter((m) => m.role === 'super_admin' && m.is_active);
  if (target.role === 'super_admin' && target.is_active && activeSupers.length <= 1) {
    return NextResponse.json(
      { error: 'لا يمكن حذف آخر مدير عام في المنصة' },
      { status: 400 }
    );
  }

  const { error } = await db.from('admin_users').delete().eq('user_id', valid.id);
  if (error) return dbErrorResponse(error, 'تعذر سحب صلاحية الموظف');

  // Delete auth account only if the user is not also a registered fan profile
  const fanRow = await db
    .from('fan_profiles')
    .select('id')
    .eq('user_id', valid.id)
    .maybeSingle();
  if (!fanRow.data?.id) {
    await db.auth.admin.deleteUser(valid.id).catch(() => {});
  }

  const staff = await listMergedStaffMembers(db);
  return NextResponse.json({ deleted: true, userId: valid.id, staff });
}
