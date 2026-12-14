import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  dbErrorResponse,
  parseJsonBody,
  requireAdminOrResponse,
  validateUuidParam
} from '@/lib/admin-guard';
import {
  computePlayerRating10,
  formatPlayerRow,
  PLAYER_SELECT,
  purgePlayerCaches
} from '@/lib/player-helpers';
import { createServiceSupabaseClient } from '@/lib/supabase';

const optionalUrl = z
  .string()
  .trim()
  .transform((v) => (v === '' ? null : v))
  .refine((v) => v === null || /^https?:\/\/.+/i.test(v), 'رابط الصورة غير صالح')
  .nullable()
  .optional();

const PreviousClubSchema = z.object({
  period: z.string().trim().min(1),
  club: z.string().trim().min(1),
  en: z.string().trim().default(''),
  crest: z.string().trim().default('')
});

const PlayerCreateSchema = z.object({
  slug: z.string().trim().min(2),
  club_id: z.string().uuid(),
  name_ar: z.string().trim().min(2, 'اسم اللاعب مطلوب'),
  position_ar: z.enum(['حارس', 'دفاع', 'وسط', 'هجوم']),
  pos_code: z.string().trim().min(1).max(6),
  pos_title: z.string().trim().min(2),
  shirt_number: z.number().int().min(1).max(99),
  ovr_rating: z.number().int().min(40).max(99).optional(),
  market_value: z.string().default('5,000 ج.م'),
  match_rating: z.number().min(1).max(10).optional(),
  goals: z.number().int().min(0).default(0),
  assists: z.number().int().min(0).default(0),
  matches_played: z.number().int().min(0).default(0),
  age: z.string().default('٢٢ سنة'),
  height: z.string().default('178 سم'),
  country: z.string().default('مصر'),
  city: z.string().default('القاهرة'),
  preferred_foot: z.string().default('اليمنى'),
  portrait_key: z.string().default('playerP1'),
  portrait_url: optionalUrl,
  bio: z.string().default(''),
  previous_clubs: z.array(PreviousClubSchema).optional(),
  is_featured: z.boolean().default(true)
});

const PlayerPatchSchema = PlayerCreateSchema.partial().extend({
  id: z.string().uuid()
});

export async function POST(request: Request) {
  const auth = await requireAdminOrResponse();
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, PlayerCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const computedRating =
    parsed.data.match_rating ??
    computePlayerRating10({
      goals: parsed.data.goals,
      assists: parsed.data.assists,
      matches_played: parsed.data.matches_played,
      position_ar: parsed.data.position_ar
    });

  const payload = {
    ...parsed.data,
    match_rating: computedRating,
    ovr_rating:
      parsed.data.ovr_rating ?? Math.min(99, Math.max(40, Math.round(computedRating * 10)))
  };

  const db = createServiceSupabaseClient();
  const { data, error } = await db
    .from('players')
    .insert(payload)
    .select(PLAYER_SELECT)
    .single();
  if (error || !data) return dbErrorResponse(error, 'تعذر إضافة اللاعب');

  await purgePlayerCaches([data.slug], [data.id], [data.club_id]);
  return NextResponse.json({ player: formatPlayerRow(data) }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminOrResponse();
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, PlayerPatchSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { id, ...fields } = parsed.data;
  const db = createServiceSupabaseClient();

  const statsTouched =
    fields.goals !== undefined ||
    fields.assists !== undefined ||
    fields.matches_played !== undefined ||
    fields.position_ar !== undefined;

  let prevClubId: string | undefined;
  const updateFields: Record<string, unknown> = { ...fields };

  if (fields.club_id || (statsTouched && fields.match_rating === undefined)) {
    const { data: existing } = await db
      .from('players')
      .select('club_id, goals, assists, matches_played, position_ar')
      .eq('id', id)
      .maybeSingle();

    prevClubId = existing?.club_id as string | undefined;

    if (statsTouched && fields.match_rating === undefined && existing) {
      const nextRating = computePlayerRating10({
        goals: fields.goals ?? (existing.goals as number),
        assists: fields.assists ?? (existing.assists as number),
        matches_played: fields.matches_played ?? (existing.matches_played as number),
        position_ar: fields.position_ar ?? (existing.position_ar as string)
      });
      updateFields.match_rating = nextRating;
      if (fields.ovr_rating === undefined) {
        updateFields.ovr_rating = Math.min(99, Math.max(40, Math.round(nextRating * 10)));
      }
    }
  } else if (fields.match_rating !== undefined && fields.ovr_rating === undefined) {
    updateFields.ovr_rating = Math.min(
      99,
      Math.max(40, Math.round(fields.match_rating * 10))
    );
  }

  const { data, error } = await db
    .from('players')
    .update({ ...updateFields, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(PLAYER_SELECT)
    .single();
  if (error || !data) return dbErrorResponse(error, 'تعذر تعديل اللاعب', 'اللاعب غير موجود');

  await purgePlayerCaches([data.slug], [data.id], [prevClubId, data.club_id]);
  return NextResponse.json({ player: formatPlayerRow(data) });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminOrResponse();
  if (auth.errorResponse) return auth.errorResponse;

  const valid = validateUuidParam(
    new URL(request.url).searchParams.get('id'),
    'معرف اللاعب مطلوب'
  );
  if (valid.errorResponse) return valid.errorResponse;

  const db = createServiceSupabaseClient();
  const { data, error } = await db
    .from('players')
    .delete()
    .eq('id', valid.id)
    .select('id, slug, club_id')
    .single();
  if (error) return dbErrorResponse(error, 'تعذر حذف اللاعب', 'اللاعب غير موجود');

  await purgePlayerCaches([data?.slug], [valid.id], [data?.club_id]);
  return NextResponse.json({ deleted: true, id: valid.id });
}
