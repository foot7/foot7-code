import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  dbErrorResponse,
  parseJsonBody,
  requireAdminOrResponse,
  validateUuidParam
} from '@/lib/admin-guard';
import { invalidateAllLeagueCaches } from '@/lib/cache';
import { recalculateLeagueStandings } from '@/lib/standings';
import { createServiceSupabaseClient, resolveDefaultLeagueGroupId } from '@/lib/supabase';
import type { Club } from '@/lib/types';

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

async function purgeClubCaches(clubs: Club[], slug?: string, id?: string) {
  const keys = new Set<string>();
  if (slug) keys.add(`snap:club:${slug}`);
  if (id) keys.add(`snap:club:${id}`);
  for (const c of clubs) {
    keys.add(`snap:club:${c.id}`);
    keys.add(`snap:club:${c.slug}`);
  }
  await invalidateAllLeagueCaches(Array.from(keys), ['clubs', 'league', 'players', 'matches']);
}

export async function POST(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: ['super_admin', 'admin', 'editor'] });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, ClubCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const db = createServiceSupabaseClient();

  // Prevent duplicate club creation on double-submits or repeated clicks within 10s
  const recentThreshold = new Date(Date.now() - 10_000).toISOString();
  const [bySlugRes, recentDupRes] = await Promise.all([
    db.from('clubs').select('*').eq('slug', parsed.data.slug).maybeSingle(),
    db
      .from('clubs')
      .select('*')
      .eq('name_ar', parsed.data.name_ar)
      .eq('city', parsed.data.city)
      .gte('created_at', recentThreshold)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
  ]);

  const existingDuplicate = (bySlugRes.data ?? recentDupRes.data) as Club | null;
  if (existingDuplicate) {
    const allRes = await db.from('clubs').select('*').order('rank_order', { ascending: true });
    return NextResponse.json({
      club: existingDuplicate,
      clubs: (allRes.data ?? []) as Club[],
      deduplicated: true
    });
  }

  const resolvedGroupId = parsed.data.group_id ?? (await resolveDefaultLeagueGroupId(db));
  const { data, error } = await db
    .from('clubs')
    .insert({ ...parsed.data, group_id: resolvedGroupId })
    .select('*')
    .single();

  if (error?.code === '23505') {
    const existingOnRace = await db
      .from('clubs')
      .select('*')
      .eq('slug', parsed.data.slug)
      .maybeSingle();
    if (existingOnRace.data) {
      const allRes = await db.from('clubs').select('*').order('rank_order', { ascending: true });
      return NextResponse.json({
        club: existingOnRace.data as Club,
        clubs: (allRes.data ?? []) as Club[],
        deduplicated: true
      });
    }
  }

  if (error || !data) return dbErrorResponse(error, 'تعذر إضافة النادي');

  const recalc = await recalculateLeagueStandings(db, { mode: 'sort' });
  const freshClub = recalc.clubs.find((c) => c.id === data.id) ?? (data as Club);
  await purgeClubCaches(recalc.clubs, freshClub.slug, freshClub.id);

  return NextResponse.json({ club: freshClub, clubs: recalc.clubs }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: ['super_admin', 'admin', 'editor'] });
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

  const standingsAffected =
    fields.points !== undefined ||
    fields.played !== undefined ||
    fields.won !== undefined ||
    fields.goal_diff !== undefined ||
    fields.is_active !== undefined ||
    fields.name_ar !== undefined ||
    fields.rank_order !== undefined;

  let sortedClubs: Club[] = [];
  let freshClub = data as Club;
  if (standingsAffected) {
    const recalc = await recalculateLeagueStandings(db, { mode: 'sort' });
    sortedClubs = recalc.clubs;
    freshClub = sortedClubs.find((c) => c.id === data.id) ?? freshClub;
  }

  await purgeClubCaches(sortedClubs, freshClub.slug, freshClub.id);
  return NextResponse.json({
    club: freshClub,
    clubs: sortedClubs.length > 0 ? sortedClubs : undefined
  });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: ['super_admin', 'admin'] });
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

  const recalc = await recalculateLeagueStandings(db, { mode: 'sort' });
  await purgeClubCaches(recalc.clubs, data?.slug, valid.id);
  return NextResponse.json({ deleted: true, id: valid.id, clubs: recalc.clubs });
}
