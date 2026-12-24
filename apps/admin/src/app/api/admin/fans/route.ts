import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  dbErrorResponse,
  parseJsonBody,
  requireAdminOrResponse,
  safeErrorResponse,
  validateUuidParam
} from '@/lib/admin-guard';
import { listMergedFans } from '@/lib/fan-helpers';
import { upsertFanProfile } from '@/lib/fan-profile';
import { createServiceSupabaseClient } from '@/lib/supabase';

const FanCreateSchema = z.object({
  full_name: z.string().trim().min(2, 'اسم المشجع مطلوب (حرفين على الأقل)').max(80),
  email: z.string().trim().toLowerCase().email('صيغة البريد الإلكتروني غير صحيحة'),
  password: z.string().min(8, 'كلمة المرور يجب أن تكون 8 أحرف على الأقل').max(72),
  fav_club_id: z.string().uuid().nullable().optional()
});

const FanPatchSchema = z.object({
  id: z.string().uuid('معرف المشجع غير صالح'),
  user_id: z.string().uuid().nullable().optional(),
  full_name: z.string().trim().min(2, 'الاسم مطلوب').max(80).optional(),
  fav_club_id: z.string().uuid().nullable().optional(),
  is_active: z.boolean().optional(),
  new_password: z.string().min(8, 'كلمة المرور الجديدة 8 أحرف على الأقل').max(72).optional()
});

export async function GET() {
  const auth = await requireAdminOrResponse({
    allowedRoles: ['super_admin', 'admin'],
    rateLimit: { scope: 'admin-fans', max: 40, windowSec: 60 }
  });
  if (auth.errorResponse) return auth.errorResponse;

  const db = createServiceSupabaseClient();
  const fans = await listMergedFans(db);
  return NextResponse.json({ fans }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const auth = await requireAdminOrResponse({
    allowedRoles: ['super_admin', 'admin'],
    rateLimit: { scope: 'admin-fans', max: 40, windowSec: 60 }
  });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, FanCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { full_name, email, password, fav_club_id } = parsed.data;
  const db = createServiceSupabaseClient();

  const { data: created, error: createErr } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      role: 'fan',
      full_name,
      fav_club_id: fav_club_id ?? null,
      fan_active: true
    }
  });

  if (createErr || !created.user) {
    const msg = createErr?.message?.toLowerCase() ?? '';
    if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
      return NextResponse.json(
        { error: 'هذا البريد الإلكتروني مسجل بالفعل' },
        { status: 409 }
      );
    }
    return safeErrorResponse('fans/createUser', createErr, 'تعذر إنشاء حساب المشجع', 400);
  }

  const profile = await upsertFanProfile(
    created.user.id,
    email,
    full_name,
    fav_club_id ?? null
  );
  const fans = await listMergedFans(db);
  const fan = fans.find((f) => f.user_id === created.user.id || f.id === profile.id) ?? null;

  return NextResponse.json({ fan, fans }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminOrResponse({
    allowedRoles: ['super_admin', 'admin'],
    rateLimit: { scope: 'admin-fans', max: 40, windowSec: 60 }
  });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, FanPatchSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { id, user_id, full_name, fav_club_id, is_active, new_password } = parsed.data;
  const db = createServiceSupabaseClient();

  const byId = await db
    .from('fan_profiles')
    .select('id, user_id, email, full_name, fav_club_id')
    .eq('id', id)
    .maybeSingle();

  const existingProfile =
    byId.data ??
    (
      await db
        .from('fan_profiles')
        .select('id, user_id, email, full_name, fav_club_id')
        .eq('user_id', id)
        .maybeSingle()
    ).data ??
    null;

  const authUserId = existingProfile?.user_id ?? user_id ?? (!existingProfile ? id : null);
  const authLookup = authUserId ? await db.auth.admin.getUserById(authUserId) : null;
  const authUser = authLookup?.data?.user ?? null;

  if (!existingProfile && !authUser) {
    return NextResponse.json({ error: 'حساب المشجع غير موجود' }, { status: 404 });
  }

  if (!authUser && (is_active !== undefined || new_password !== undefined)) {
    return NextResponse.json(
      { error: 'هذا السجل غير مرتبط بحساب دخول لإيقافه أو تغيير كلمة مروره' },
      { status: 400 }
    );
  }

  if (authUser) {
    const existingMeta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
    const needsAuthUpdate =
      is_active !== undefined ||
      new_password !== undefined ||
      full_name !== undefined ||
      fav_club_id !== undefined;

    if (needsAuthUpdate) {
      const authPayload: Parameters<typeof db.auth.admin.updateUserById>[1] = {
        user_metadata: {
          ...existingMeta,
          role: existingMeta.role ?? 'fan',
          ...(full_name !== undefined ? { full_name } : {}),
          ...(fav_club_id !== undefined ? { fav_club_id } : {}),
          ...(is_active !== undefined ? { fan_active: is_active } : {})
        }
      };

      if (is_active !== undefined) {
        authPayload.ban_duration = is_active ? 'none' : '876000h';
      }
      if (new_password) {
        authPayload.password = new_password;
      }

      const authRes = await db.auth.admin.updateUserById(authUser.id, authPayload);
      if (authRes.error) {
        return safeErrorResponse(
          'fans/updateUserById',
          authRes.error,
          'تعذر تحديث بيانات دخول المشجع',
          400
        );
      }
    }
  }

  if (existingProfile) {
    const dbFields: Record<string, unknown> = {};
    if (full_name !== undefined) dbFields.full_name = full_name;
    if (fav_club_id !== undefined) dbFields.fav_club_id = fav_club_id;

    if (Object.keys(dbFields).length > 0) {
      const { error } = await db
        .from('fan_profiles')
        .update({ ...dbFields, updated_at: new Date().toISOString() })
        .eq('id', existingProfile.id)
        .select('id')
        .single();
      if (error) {
        return dbErrorResponse(error, 'تعذر تحديث حساب المشجع', 'المشجع غير موجود');
      }
    }
  } else if (authUser) {
    const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
    const resolvedName =
      full_name ??
      (typeof meta.full_name === 'string' && meta.full_name.trim()
        ? meta.full_name.trim()
        : authUser.email?.split('@')[0] || 'مشجع FOOT7');
    const resolvedClub =
      fav_club_id !== undefined
        ? fav_club_id
        : typeof meta.fav_club_id === 'string'
          ? meta.fav_club_id
          : null;
    await upsertFanProfile(authUser.id, authUser.email ?? '', resolvedName, resolvedClub);
  }

  const fans = await listMergedFans(db);
  const fan =
    fans.find((f) => f.id === id || (authUserId && f.user_id === authUserId)) ?? null;

  return NextResponse.json({ fan, fans });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminOrResponse({
    allowedRoles: ['super_admin', 'admin'],
    rateLimit: { scope: 'admin-fans', max: 40, windowSec: 60 }
  });
  if (auth.errorResponse) return auth.errorResponse;

  const url = new URL(request.url);
  const valid = validateUuidParam(url.searchParams.get('id'), 'معرف المشجع مطلوب');
  if (valid.errorResponse) return valid.errorResponse;

  const rawUserId = url.searchParams.get('userId');
  const optionalUserId =
    rawUserId && z.string().uuid().safeParse(rawUserId).success ? rawUserId : null;

  const db = createServiceSupabaseClient();

  const deletedById = await db
    .from('fan_profiles')
    .delete()
    .eq('id', valid.id)
    .select('id, user_id')
    .maybeSingle();

  if (deletedById.error) {
    return dbErrorResponse(deletedById.error, 'تعذر حذف حساب المشجع', 'المشجع غير موجود');
  }

  let deletedFan = deletedById.data;
  if (!deletedFan && optionalUserId) {
    const deletedByUser = await db
      .from('fan_profiles')
      .delete()
      .eq('user_id', optionalUserId)
      .select('id, user_id')
      .maybeSingle();
    deletedFan = deletedByUser.data ?? null;
  }

  const targetAuthUserId = deletedFan?.user_id ?? optionalUserId ?? (!deletedFan ? valid.id : null);

  if (targetAuthUserId) {
    const adminRow = await db
      .from('admin_users')
      .select('user_id')
      .eq('user_id', targetAuthUserId)
      .maybeSingle();

    if (!adminRow.data?.user_id) {
      const delAuth = await db.auth.admin.deleteUser(targetAuthUserId).catch(() => null);
      if (!deletedFan && delAuth?.error) {
        return NextResponse.json({ error: 'حساب المشجع غير موجود' }, { status: 404 });
      }
    }
  } else if (!deletedFan) {
    return NextResponse.json({ error: 'حساب المشجع غير موجود' }, { status: 404 });
  }

  const fans = await listMergedFans(db);
  return NextResponse.json({ deleted: true, id: valid.id, fans });
}
