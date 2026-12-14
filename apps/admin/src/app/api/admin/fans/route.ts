import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  dbErrorResponse,
  parseJsonBody,
  requireAdminOrResponse,
  validateUuidParam
} from '@/lib/admin-guard';
import { createServiceSupabaseClient } from '@/lib/supabase';

const FanPatchSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string().trim().min(2, 'الاسم مطلوب').max(80).optional(),
  fav_club_id: z.string().uuid().nullable().optional()
});

export async function PATCH(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, FanPatchSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { id, ...fields } = parsed.data;
  const db = createServiceSupabaseClient();
  const { data, error } = await db
    .from('fan_profiles')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single();
  if (error || !data) return dbErrorResponse(error, 'تعذر تحديث حساب المشجع', 'المشجع غير موجود');

  return NextResponse.json({ fan: data });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: ['super_admin', 'admin'] });
  if (auth.errorResponse) return auth.errorResponse;

  const valid = validateUuidParam(
    new URL(request.url).searchParams.get('id'),
    'معرف المشجع مطلوب'
  );
  if (valid.errorResponse) return valid.errorResponse;

  const db = createServiceSupabaseClient();
  const { data: deletedFan, error } = await db
    .from('fan_profiles')
    .delete()
    .eq('id', valid.id)
    .select('id, user_id')
    .single();

  if (error) return dbErrorResponse(error, 'تعذر حذف حساب المشجع', 'المشجع غير موجود');

  if (deletedFan?.user_id) {
    const adminRow = await db
      .from('admin_users')
      .select('user_id')
      .eq('user_id', deletedFan.user_id)
      .maybeSingle();
    if (!adminRow.data?.user_id) {
      await db.auth.admin.deleteUser(deletedFan.user_id).catch(() => {});
    }
  }

  return NextResponse.json({ deleted: true, id: valid.id });
}
