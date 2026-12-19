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
  ensureClubSquadCapacity,
  ensureFreeAgentPoolClubId,
  formatPlayerRow,
  isLegacyPlayerSchemaError,
  mergePlayerGalleryUrls,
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

const PlayerVideoSchema = z.object({
  id: z.string().trim().min(1),
  title: z.string().trim().max(120).default('فيديو مهارات'),
  url: z
    .string()
    .trim()
    .refine((v) => /^https?:\/\/.+/i.test(v), 'رابط الفيديو غير صالح')
});

const PlayerCreateSchema = z.object({
  slug: z.string().trim().min(2),
  club_id: z
    .string()
    .uuid()
    .nullable()
    .optional()
    .transform((v) => (v === '' ? null : v ?? null)),
  is_free_agent: z.boolean().optional(),
  contact_phone: z
    .string()
    .trim()
    .max(40)
    .nullable()
    .optional()
    .transform((v) => (v === '' ? null : v)),
  name_ar: z.string().trim().min(2, 'اسم اللاعب مطلوب'),
  position_ar: z.enum(['حارس', 'دفاع', 'وسط', 'هجوم']),
  pos_code: z.string().trim().min(1).max(6),
  pos_title: z.string().trim().min(2),
  shirt_number: z.number().int().min(1).max(99).default(10),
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
  video_title: z.string().trim().max(120).nullable().optional(),
  video_url: optionalUrl,
  videos: z.array(PlayerVideoSchema).max(12).optional(),
  gallery_urls: z
    .array(
      z
        .string()
        .trim()
        .refine((v) => /^https?:\/\/.+/i.test(v), 'رابط الصورة غير صالح')
    )
    .max(12)
    .optional(),
  bio: z.string().default(''),
  previous_clubs: z.array(PreviousClubSchema).optional(),
  is_featured: z.boolean().default(true)
});

const PlayerPatchSchema = PlayerCreateSchema.partial().extend({
  id: z.string().uuid()
});

function resolveVideoPayloadFields(input: {
  videos?: { id: string; title: string; url: string }[];
  video_url?: string | null;
  video_title?: string | null;
}) {
  if (input.videos !== undefined) {
    const cleanVideos = input.videos;
    return {
      videos: cleanVideos,
      video_url: cleanVideos[0]?.url ?? null,
      video_title: cleanVideos[0]?.title ?? null
    };
  }
  if (input.video_url !== undefined) {
    const cleanUrl = input.video_url?.trim() || null;
    const cleanVideos = cleanUrl
      ? [
          {
            id: 'v-main',
            title: input.video_title?.trim() || 'فيديو مهارات وأهداف',
            url: cleanUrl
          }
        ]
      : [];
    return {
      videos: cleanVideos,
      video_url: cleanUrl,
      video_title: cleanVideos[0]?.title ?? null
    };
  }
  return null;
}

export async function POST(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: ['super_admin', 'admin', 'editor'] });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, PlayerCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const isFreeAgent = parsed.data.is_free_agent ?? !parsed.data.club_id;
  if (!isFreeAgent && !parsed.data.club_id) {
    return NextResponse.json(
      { error: 'اختر النادي أو أضف اللاعب ضمن سوق الانتقالات' },
      { status: 400 }
    );
  }

  const computedRating =
    parsed.data.match_rating ??
    computePlayerRating10({
      goals: parsed.data.goals,
      assists: parsed.data.assists,
      matches_played: parsed.data.matches_played,
      position_ar: parsed.data.position_ar
    });

  const videoFields = resolveVideoPayloadFields(parsed.data) ?? {
    videos: [],
    video_url: null,
    video_title: null
  };
  const mergedGallery = mergePlayerGalleryUrls({
    photos: parsed.data.gallery_urls ?? [],
    videos: videoFields.videos,
    contactPhone: parsed.data.contact_phone,
    existingGallery: []
  });

  const payload: Record<string, unknown> = {
    ...parsed.data,
    ...videoFields,
    gallery_urls: mergedGallery,
    club_id: isFreeAgent ? null : parsed.data.club_id,
    is_free_agent: isFreeAgent,
    match_rating: computedRating,
    ovr_rating:
      parsed.data.ovr_rating ?? Math.min(99, Math.max(40, Math.round(computedRating * 10)))
  };

  const db = createServiceSupabaseClient();

  // Prevent duplicate player creation on double-clicks / concurrent retries within 10s
  const recentThreshold = new Date(Date.now() - 10_000).toISOString();
  const recentQuery = db
    .from('players')
    .select(PLAYER_SELECT)
    .eq('name_ar', parsed.data.name_ar)
    .gte('created_at', recentThreshold)
    .order('created_at', { ascending: false })
    .limit(1);

  const [bySlugRes, recentDupRes] = await Promise.all([
    db.from('players').select(PLAYER_SELECT).eq('slug', parsed.data.slug).maybeSingle(),
    isFreeAgent
      ? recentQuery.is('club_id', null).maybeSingle()
      : recentQuery.eq('club_id', parsed.data.club_id as string).maybeSingle()
  ]);

  const existingDuplicate = bySlugRes.data ?? recentDupRes.data ?? null;
  if (existingDuplicate) {
    return NextResponse.json({
      player: formatPlayerRow(existingDuplicate as unknown as Record<string, unknown>),
      deduplicated: true
    });
  }

  if (!isFreeAgent && parsed.data.club_id) {
    const cap = await ensureClubSquadCapacity(db, parsed.data.club_id, [], 1);
    if (!cap.ok) {
      return NextResponse.json({ error: cap.message }, { status: 400 });
    }
  }

  let { data, error } = await db
    .from('players')
    .insert(payload)
    .select(PLAYER_SELECT)
    .single();

  if (error?.code === '23505') {
    const existingOnRace = await db
      .from('players')
      .select(PLAYER_SELECT)
      .eq('slug', parsed.data.slug)
      .maybeSingle();
    if (existingOnRace.data) {
      return NextResponse.json({
        player: formatPlayerRow(existingOnRace.data as unknown as Record<string, unknown>),
        deduplicated: true
      });
    }
  }

  if (error && error.message.includes('videos')) {
    const { videos: _v, ...withoutVideos } = payload;
    const retryNoVideos = await db
      .from('players')
      .insert(withoutVideos)
      .select(PLAYER_SELECT)
      .single();
    data = retryNoVideos.data;
    error = retryNoVideos.error;
  }

  if (error && isLegacyPlayerSchemaError(error.message)) {
    const { is_free_agent: _fa, contact_phone: _cp, videos: _v, ...legacyPayload } = payload;
    const fallbackClubId = isFreeAgent
      ? await ensureFreeAgentPoolClubId(db)
      : (parsed.data.club_id as string);
    const retry = await db
      .from('players')
      .insert({ ...legacyPayload, club_id: fallbackClubId })
      .select(PLAYER_SELECT)
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) return dbErrorResponse(error, 'تعذر إضافة اللاعب');

  const formatted = formatPlayerRow(data);
  await purgePlayerCaches([formatted.slug], [formatted.id], [formatted.club_id]);
  return NextResponse.json({ player: formatted }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: ['super_admin', 'admin', 'editor'] });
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
  const videosTouched = fields.videos !== undefined || fields.video_url !== undefined;

  let prevClubId: string | null | undefined;
  const updateFields: Record<string, unknown> = { ...fields };
  const becomingFreeAgent =
    fields.is_free_agent === true ||
    (fields.club_id === null && fields.is_free_agent !== false);
  const signingToClub =
    typeof fields.club_id === 'string' && fields.club_id.length > 0 && fields.is_free_agent !== true;

  if (becomingFreeAgent) {
    updateFields.club_id = null;
    updateFields.is_free_agent = true;
  } else if (signingToClub) {
    updateFields.is_free_agent = false;
  }

  if (
    fields.club_id !== undefined ||
    fields.is_free_agent !== undefined ||
    fields.contact_phone !== undefined ||
    fields.gallery_urls !== undefined ||
    videosTouched ||
    (statsTouched && fields.match_rating === undefined)
  ) {
    const { data: existing } = await db
      .from('players')
      .select('club_id, goals, assists, matches_played, position_ar, gallery_urls')
      .eq('id', id)
      .maybeSingle();

    prevClubId = (existing?.club_id as string | null | undefined) ?? null;

    if (signingToClub && fields.club_id && prevClubId !== fields.club_id) {
      const cap = await ensureClubSquadCapacity(db, fields.club_id, [id], 1);
      if (!cap.ok) {
        return NextResponse.json({ error: cap.message }, { status: 400 });
      }
    }

    let resolvedVideosForGallery: { id: string; title: string; url: string }[] | undefined;
    if (videosTouched) {
      const videoUpdate = resolveVideoPayloadFields(fields);
      if (videoUpdate) {
        resolvedVideosForGallery = videoUpdate.videos;
        Object.assign(updateFields, videoUpdate);
      }
    }

    if (
      fields.gallery_urls !== undefined ||
      videosTouched ||
      fields.contact_phone !== undefined
    ) {
      updateFields.gallery_urls = mergePlayerGalleryUrls({
        photos: fields.gallery_urls,
        videos: resolvedVideosForGallery,
        contactPhone: fields.contact_phone,
        existingGallery: existing?.gallery_urls
      });
    }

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

  const nowIso = new Date().toISOString();
  let { data, error } = await db
    .from('players')
    .update({ ...updateFields, updated_at: nowIso })
    .eq('id', id)
    .select(PLAYER_SELECT)
    .single();

  if (error && error.message.includes('videos')) {
    const { videos: _v, ...withoutVideos } = updateFields;
    const retryNoVideos = await db
      .from('players')
      .update({ ...withoutVideos, updated_at: nowIso })
      .eq('id', id)
      .select(PLAYER_SELECT)
      .single();
    data = retryNoVideos.data;
    error = retryNoVideos.error;
  }

  if (error && isLegacyPlayerSchemaError(error.message)) {
    const { is_free_agent: _fa, contact_phone: _cp, videos: _v, ...legacyUpdate } = updateFields;
    if (becomingFreeAgent) {
      legacyUpdate.club_id = await ensureFreeAgentPoolClubId(db);
    }
    const retry = await db
      .from('players')
      .update({ ...legacyUpdate, updated_at: nowIso })
      .eq('id', id)
      .select(PLAYER_SELECT)
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) return dbErrorResponse(error, 'تعذر تعديل اللاعب', 'اللاعب غير موجود');

  const formatted = formatPlayerRow(data);
  await purgePlayerCaches([formatted.slug], [formatted.id], [prevClubId, formatted.club_id]);
  return NextResponse.json({ player: formatted });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminOrResponse({ allowedRoles: ['super_admin', 'admin', 'editor'] });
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
