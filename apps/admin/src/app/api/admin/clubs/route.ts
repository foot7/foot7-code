import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  dbErrorResponse,
  parseJsonBody,
  requireAdminOrResponse,
  validateUuidParam
} from '@/lib/admin-guard';
import { invalidateAllLeagueCaches } from '@/lib/cache';
import { createServiceSupabaseClient, resolveDefaultLeagueGroupId } from '@/lib/supabase';

const optionalUrl = z
  .string()
  .trim()
  .transform((v) => (v === '' ? null : v))
  .refine((v) => v === null || /^https?:\/\/.+/i.test(v), 'رابط الصورة غير صالح')
  .nullable()
  .optional();

const ClubCreateSchema = z.object({
  slug: z.string().trim().min(2),
  group_id: z.string().uuid().optional(),
  name_ar: z.string().trim().min(2, 'اسم النادي بالعربية مطلوب'),
  name_en: z.string().trim().min(2).default('FOOT7 Club'),
  crest_key: z.string().default('agamy'),
  crest_url: optionalUrl,
  city: z.string().trim().min(2, 'المحافظة مطلوبة'),
  country: z.string().default('مصر'),
  founded_year: z.number().int().min(1900).max(2030).default(2020),
  stadium_name: z.string().trim().min(2, 'اسم الملعب مطلوب'),
  stadium_capacity: z.string().default('٢,٠٠٠ متفرج'),
  stadium_surface: z.string().default('نجيل صناعي'),
  stadium_image_url: optionalUrl,
  president_name: z.string().trim().min(2, 'اسم رئيس النادي مطلوب'),
  president_role: z.string().default('رئيس النادي'),
  bio: z.string().default(''),
  points: z.number().int().min(0).default(0),
  played: z.number().int().min(0).default(0),
  won: z.number().int().min(0).default(0),
  goal_diff: z.string().default('0'),
  rank_order: z.number().int().min(1).default(1),
  rank_label: z.string().default('الأول'),
  rank_zone: z.enum(['qualify', 'playoff', 'out']).default('qualify'),
  market_value: z.string().default('15,000 ج.م'),
  value_growth: z.string().default('+5.0%'),
  is_featured: z.boolean().default(true),
  is_active: z.boolean().optional()
});

const ClubPatchSchema = ClubCreateSchema.partial().extend({
  id: z.string().uuid()
});

async function purgeClubCaches(slug?: string, id?: string) {
  const keys: string[] = [];
  if (slug) keys.push(`snap:club:${slug}`);
  if (id) keys.push(`snap:club:${id}`);
  await invalidateAllLeagueCaches(keys, ['clubs', 'league', 'players', 'matches']);
}

export async function POST(request: Request) {
  const auth = await requireAdminOrResponse();
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, ClubCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const db = createServiceSupabaseClient();
  const resolvedGroupId = parsed.data.group_id ?? (await resolveDefaultLeagueGroupId(db));
  const { data, error } = await db
    .from('clubs')
    .insert({ ...parsed.data, group_id: resolvedGroupId })
    .select('*')
    .single();
  if (error || !data) return dbErrorResponse(error, 'تعذر إضافة النادي');

  await purgeClubCaches(data.slug, data.id);
  return NextResponse.json({ club: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminOrResponse();
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, ClubPatchSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { id, ...fields } = parsed.data;
  const db = createServiceSupabaseClient();
  let { data, error } = await db
    .from('clubs')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single();

  if (error && error.message.includes('is_active')) {
    if (fields.is_active !== undefined && Object.keys(fields).length === 1) {
      return NextResponse.json(
        { error: 'لتفعيل أرشفة الأندية المنسحبة شغّل ملف الترحيل 004_scalable_league.sql في Supabase أولاً' },
        { status: 400 }
      );
    }
    const { is_active: _ignored, ...restFields } = fields;
    const retry = await db
      .from('clubs')
      .update({ ...restFields, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) return dbErrorResponse(error, 'تعذر تحديث بيانات النادي', 'النادي غير موجود');

  await purgeClubCaches(data.slug, data.id);
  return NextResponse.json({ club: data });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminOrResponse();
  if (auth.errorResponse) return auth.errorResponse;

  const valid = validateUuidParam(
    new URL(request.url).searchParams.get('id'),
    'معرف النادي مطلوب'
  );
  if (valid.errorResponse) return valid.errorResponse;

  const db = createServiceSupabaseClient();
  const { data, error } = await db
    .from('clubs')
    .delete()
    .eq('id', valid.id)
    .select('id, slug')
    .single();

  if (error) {
    return dbErrorResponse(
      error,
      'تعذر حذف النادي — تأكد من عدم ارتباطه بمباريات نشطة أولاً',
      'النادي غير موجود'
    );
  }

  await purgeClubCaches(data?.slug, valid.id);
  return NextResponse.json({ deleted: true, id: valid.id });
}
