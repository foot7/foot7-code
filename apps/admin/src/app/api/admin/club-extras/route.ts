import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  dbErrorResponse,
  parseJsonBody,
  requireAdminOrResponse,
  validateUuidParam
} from '@/lib/admin-guard';
import { invalidateAllLeagueCaches } from '@/lib/cache';
import { createServiceSupabaseClient } from '@/lib/supabase';

const optionalAvatarUrl = z
  .string()
  .trim()
  .transform((v) => (v === '' ? null : v))
  .refine((v) => v === null || /^https?:\/\/.+/i.test(v), 'رابط الصورة غير صالح')
  .nullable()
  .optional();

const ExtraCreateSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('staff'),
    club_id: z.string().uuid(),
    name: z.string().trim().min(2, 'اسم العضو مطلوب'),
    role: z.string().trim().min(2, 'المنصب مطلوب'),
    avatar_url: optionalAvatarUrl
  }),
  z.object({
    kind: z.literal('achievement'),
    club_id: z.string().uuid(),
    title: z.string().trim().min(2, 'عنوان البطولة مطلوب'),
    season_year: z.string().trim().min(2, 'السنة مطلوبة')
  }),
  z.object({
    kind: z.literal('media'),
    club_id: z.string().uuid(),
    media_type: z.enum(['photo', 'video']).default('photo'),
    media_url: z
      .string()
      .trim()
      .url('الرابط غير صالح')
      .refine((v) => /^https?:\/\/.+/i.test(v), 'الرابط غير صالح'),
    title: z.string().optional().nullable()
  })
]);

const StaffPatchSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2, 'اسم العضو مطلوب').optional(),
  role: z.string().trim().min(2, 'المنصب مطلوب').optional(),
  avatar_url: optionalAvatarUrl
});

const TABLE_BY_KIND = {
  staff: 'club_staff',
  achievement: 'club_achievements',
  media: 'club_media'
} as const;

const CLUB_EXTRAS_ROLES = ['super_admin', 'admin', 'editor'] as const;

export async function GET(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: [...CLUB_EXTRAS_ROLES] });
  if (auth.errorResponse) return auth.errorResponse;

  const valid = validateUuidParam(
    new URL(request.url).searchParams.get('clubId'),
    'clubId مطلوب'
  );
  if (valid.errorResponse) return valid.errorResponse;

  const db = createServiceSupabaseClient();
  const [staffRes, achRes, mediaRes] = await Promise.all([
    db.from('club_staff').select('*').eq('club_id', valid.id).order('sort_order', { ascending: true }),
    db.from('club_achievements').select('*').eq('club_id', valid.id).order('sort_order', { ascending: true }),
    db.from('club_media').select('*').eq('club_id', valid.id).order('sort_order', { ascending: true })
  ]);

  if (staffRes.error) return dbErrorResponse(staffRes.error);
  if (achRes.error) return dbErrorResponse(achRes.error);
  if (mediaRes.error) return dbErrorResponse(mediaRes.error);

  return NextResponse.json({
    staff: staffRes.data ?? [],
    achievements: achRes.data ?? [],
    media: mediaRes.data ?? []
  });
}

export async function POST(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: [...CLUB_EXTRAS_ROLES] });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, ExtraCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const db = createServiceSupabaseClient();
  const input = parsed.data;
  const { kind, ...payload } = input;

  // Idempotent guard: do not create duplicate staff / achievement / media rows on repeated Save clicks
  let existingDup: Record<string, unknown> | null = null;
  if (input.kind === 'staff') {
    const res = await db
      .from('club_staff')
      .select('*')
      .eq('club_id', input.club_id)
      .eq('name', input.name)
      .eq('role', input.role)
      .limit(1)
      .maybeSingle();
    existingDup = (res.data as Record<string, unknown> | null) ?? null;
  } else if (input.kind === 'media') {
    const res = await db
      .from('club_media')
      .select('*')
      .eq('club_id', input.club_id)
      .eq('media_type', input.media_type)
      .eq('media_url', input.media_url)
      .limit(1)
      .maybeSingle();
    existingDup = (res.data as Record<string, unknown> | null) ?? null;
  } else {
    const res = await db
      .from('club_achievements')
      .select('*')
      .eq('club_id', input.club_id)
      .eq('title', input.title)
      .eq('season_year', input.season_year)
      .limit(1)
      .maybeSingle();
    existingDup = (res.data as Record<string, unknown> | null) ?? null;
  }

  if (existingDup) {
    return NextResponse.json({ item: existingDup, deduplicated: true });
  }

  const { data, error } = await db
    .from(TABLE_BY_KIND[kind])
    .insert(payload as Record<string, unknown>)
    .select('*')
    .single();
  if (error || !data) return dbErrorResponse(error);

  const clubRow = await db.from('clubs').select('slug').eq('id', payload.club_id).maybeSingle();
  const keys = [`snap:club:${payload.club_id}`];
  if (clubRow.data?.slug) keys.push(`snap:club:${clubRow.data.slug}`);
  await invalidateAllLeagueCaches(keys, ['clubs']);
  return NextResponse.json({ item: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: [...CLUB_EXTRAS_ROLES] });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, StaffPatchSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { id, ...fields } = parsed.data;
  const db = createServiceSupabaseClient();
  const { data, error } = await db
    .from('club_staff')
    .update(fields)
    .eq('id', id)
    .select('*')
    .single();
  if (error || !data) return dbErrorResponse(error, 'تعذر تعديل عضو الإدارة');

  const keys: string[] = [];
  if (data.club_id) {
    keys.push(`snap:club:${data.club_id}`);
    const clubRow = await db.from('clubs').select('slug').eq('id', data.club_id).maybeSingle();
    if (clubRow.data?.slug) keys.push(`snap:club:${clubRow.data.slug}`);
  }
  await invalidateAllLeagueCaches(keys, ['clubs']);
  return NextResponse.json({ item: data });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: [...CLUB_EXTRAS_ROLES] });
  if (auth.errorResponse) return auth.errorResponse;

  const params = new URL(request.url).searchParams;
  const kind = params.get('kind') as keyof typeof TABLE_BY_KIND | null;
  const validId = validateUuidParam(params.get('id'), 'معرف العنصر مطلوب');

  if (!kind || !(kind in TABLE_BY_KIND) || validId.errorResponse) {
    return validId.errorResponse ?? NextResponse.json({ error: 'بيانات الحذف غير مكتملة' }, { status: 400 });
  }

  const db = createServiceSupabaseClient();
  const { data, error } = await db
    .from(TABLE_BY_KIND[kind])
    .delete()
    .eq('id', validId.id)
    .select('id, club_id')
    .single();
  if (error) return dbErrorResponse(error);

  const resolvedClubId = (data?.club_id as string | undefined) ?? params.get('clubId');
  const keys: string[] = [];
  if (resolvedClubId) {
    keys.push(`snap:club:${resolvedClubId}`);
    const clubRow = await db.from('clubs').select('slug').eq('id', resolvedClubId).maybeSingle();
    if (clubRow.data?.slug) keys.push(`snap:club:${clubRow.data.slug}`);
  }
  await invalidateAllLeagueCaches(keys, ['clubs']);
  return NextResponse.json({ deleted: true, id: validId.id });
}
