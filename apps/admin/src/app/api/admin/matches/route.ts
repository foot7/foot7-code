import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  dbErrorResponse,
  parseJsonBody,
  requireAdminOrResponse,
  validateUuidParam
} from '@/lib/admin-guard';
import {
  isLegacyMatchSchemaError,
  MATCH_SELECT,
  purgeMatchCaches,
  stripLegacyMatchFields
} from '@/lib/match-helpers';
import { broadcastLiveMatch } from '@/lib/realtime';
import { recalculateLeagueStandings } from '@/lib/standings';
import { createServiceSupabaseClient, resolveDefaultLeagueGroupId } from '@/lib/supabase';

const MatchCreateSchema = z.object({
  slug: z.string().trim().min(2),
  group_id: z.string().uuid().optional(),
  home_club_id: z.string().uuid(),
  away_club_id: z.string().uuid(),
  match_day: z.string().trim().min(1).default('اليوم'),
  round_number: z.number().int().min(1).optional(),
  match_date: z.string().trim().nullable().optional(),
  status: z.enum(['live', 'upcoming', 'finished', 'postponed']).default('upcoming'),
  kickoff_time: z.string().trim().min(1).default('20:00'),
  home_score: z.number().int().min(0).default(0),
  away_score: z.number().int().min(0).default(0),
  current_minute: z.string().nullable().optional(),
  stadium_name: z.string().trim().min(2, 'يرجى كتابة اسم الملعب'),
  referee_name: z.string().trim().nullable().optional(),
  mvp_player_id: z.string().uuid().nullable().optional(),
  mvp_player_name: z.string().trim().nullable().optional(),
  half_duration: z.number().int().min(10).max(45).default(25),
  match_notes: z.string().trim().nullable().optional(),
  scorers: z.array(z.string()).default([]),
  team_stats: z
    .array(
      z.object({
        label: z.string().trim().min(1),
        home: z.string().trim().min(1),
        away: z.string().trim().min(1)
      })
    )
    .default([]),
  show_on_home: z.boolean().default(true)
});

const MatchPatchSchema = MatchCreateSchema.partial().extend({
  id: z.string().uuid(),
  autoRecalculate: z.boolean().default(true)
});

export async function POST(request: Request) {
  const auth = await requireAdminOrResponse({
    allowedRoles: ['super_admin', 'admin', 'match_operator']
  });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, MatchCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  if (parsed.data.home_club_id === parsed.data.away_club_id) {
    return NextResponse.json(
      { error: 'لا يمكن اختيار نفس النادي طرفاً في نفس المباراة' },
      { status: 400 }
    );
  }

  const db = createServiceSupabaseClient();
  const resolvedGroupId = parsed.data.group_id ?? (await resolveDefaultLeagueGroupId(db));
  const insertPayload = { ...parsed.data, group_id: resolvedGroupId };

  let fallbackApplied = false;
  let { data, error } = await db
    .from('matches')
    .insert(insertPayload)
    .select(MATCH_SELECT)
    .single();

  if (isLegacyMatchSchemaError(error)) {
    fallbackApplied = true;
    const retry = await db
      .from('matches')
      .insert(stripLegacyMatchFields(insertPayload))
      .select(MATCH_SELECT)
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return dbErrorResponse(error, 'تعذر إنشاء المباراة');
  }

  const shouldRecalc = data.status === 'finished';
  let clubs = undefined;
  if (shouldRecalc) {
    const recalc = await recalculateLeagueStandings(db, { mode: 'from_matches' });
    clubs = recalc.clubs;
  }

  await Promise.all([
    purgeMatchCaches([data.match_day], shouldRecalc, { broadcast: false }),
    broadcastLiveMatch({
      matchId: data.id,
      slug: data.slug,
      status: data.status,
      homeScore: data.home_score,
      awayScore: data.away_score,
      currentMinute: data.current_minute,
      scorers: data.scorers ?? [],
      updatedAt: new Date().toISOString()
    })
  ]);

  return NextResponse.json(
    {
      match: data,
      clubs,
      standingsRecalculated: Boolean(clubs),
      fallbackApplied
    },
    { status: 201 }
  );
}

export async function PATCH(request: Request) {
  const auth = await requireAdminOrResponse({
    allowedRoles: ['super_admin', 'admin', 'match_operator']
  });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, MatchPatchSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { id, autoRecalculate, ...fields } = parsed.data;
  const db = createServiceSupabaseClient();

  const { data: existingMatch } = await db
    .from('matches')
    .select('status, match_day, home_club_id, away_club_id')
    .eq('id', id)
    .maybeSingle();

  const nextHomeId = fields.home_club_id ?? existingMatch?.home_club_id;
  const nextAwayId = fields.away_club_id ?? existingMatch?.away_club_id;
  if (nextHomeId && nextAwayId && nextHomeId === nextAwayId) {
    return NextResponse.json(
      { error: 'لا يمكن اختيار نفس النادي طرفاً في نفس المباراة' },
      { status: 400 }
    );
  }

  let fallbackApplied = false;
  let { data, error } = await db
    .from('matches')
    .update({ ...fields, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select(MATCH_SELECT)
    .single();

  if (isLegacyMatchSchemaError(error)) {
    fallbackApplied = true;
    const retry = await db
      .from('matches')
      .update({ ...stripLegacyMatchFields(fields), updated_at: new Date().toISOString() })
      .eq('id', id)
      .select(MATCH_SELECT)
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) {
    return dbErrorResponse(error, 'تعذر تحديث المباراة', 'المباراة غير موجودة');
  }

  const touchedStandings =
    autoRecalculate &&
    (existingMatch?.status === 'finished' || data.status === 'finished');

  let clubs = undefined;
  if (touchedStandings) {
    const recalc = await recalculateLeagueStandings(db, { mode: 'from_matches' });
    clubs = recalc.clubs;
  }

  await Promise.all([
    purgeMatchCaches([existingMatch?.match_day ?? '', data.match_day], touchedStandings, { broadcast: false }),
    broadcastLiveMatch({
      matchId: data.id,
      slug: data.slug,
      status: data.status,
      homeScore: data.home_score,
      awayScore: data.away_score,
      currentMinute: data.current_minute,
      scorers: data.scorers ?? [],
      updatedAt: new Date().toISOString()
    })
  ]);

  return NextResponse.json({
    match: data,
    clubs,
    standingsRecalculated: Boolean(clubs),
    fallbackApplied
  });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminOrResponse({
    allowedRoles: ['super_admin', 'admin', 'match_operator']
  });
  if (auth.errorResponse) return auth.errorResponse;

  const url = new URL(request.url);
  const clearUpcoming = url.searchParams.get('clearUpcoming') === 'true';
  const db = createServiceSupabaseClient();

  if (clearUpcoming) {
    const { data, error } = await db
      .from('matches')
      .delete()
      .in('status', ['upcoming', 'postponed'])
      .select('id, match_day');
    if (error) return dbErrorResponse(error);
    await purgeMatchCaches((data ?? []).map((r) => String(r.match_day ?? '')));
    return NextResponse.json({ deletedCount: data?.length ?? 0, clearUpcoming: true });
  }

  const valid = validateUuidParam(url.searchParams.get('id'), 'معرف المباراة مطلوب');
  if (valid.errorResponse) return valid.errorResponse;

  const { data, error } = await db
    .from('matches')
    .delete()
    .eq('id', valid.id)
    .select('id, slug, match_day, status')
    .single();
  if (error) return dbErrorResponse(error, 'تعذر حذف المباراة', 'المباراة غير موجودة');

  const wasFinished = data?.status === 'finished';
  let clubs = undefined;
  if (wasFinished) {
    const recalc = await recalculateLeagueStandings(db, { mode: 'from_matches' });
    clubs = recalc.clubs;
  }

  await Promise.all([
    purgeMatchCaches([data?.match_day ?? ''], wasFinished, { broadcast: false }),
    broadcastLiveMatch({
      matchId: valid.id,
      slug: data?.slug ?? '',
      status: 'finished',
      homeScore: 0,
      awayScore: 0,
      currentMinute: null,
      scorers: [],
      updatedAt: new Date().toISOString()
    })
  ]);

  return NextResponse.json({
    deleted: true,
    id: valid.id,
    clubs,
    standingsRecalculated: Boolean(clubs)
  });
}
