import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dbErrorResponse, parseJsonBody, requireAdminOrResponse } from '@/lib/admin-guard';
import {
  addMinutesToTime,
  isLegacyMatchSchemaError,
  LEGACY_DAY_SLOTS,
  MATCH_SELECT,
  purgeMatchCaches,
  stripLegacyMatchFields
} from '@/lib/match-helpers';
import { createServiceSupabaseClient, resolveDefaultLeagueGroupId } from '@/lib/supabase';

const GenerateFixturesSchema = z.object({
  groupId: z.string().uuid().optional(),
  doubleRound: z.boolean().default(false),
  clearExistingUpcoming: z.boolean().default(true),
  defaultTime: z.string().trim().min(1).default('20:00'),
  intervalMinutes: z.number().int().min(0).max(180).default(60),
  halfDuration: z.number().int().min(10).max(45).default(25),
  startDate: z.string().trim().optional(),
  defaultStadium: z.string().trim().min(2).default('ملعب FOOT7'),
  defaultReferee: z.string().trim().optional()
});

interface ClubLite {
  id: string;
  slug?: string;
  stadium_name: string;
  is_active?: boolean;
}

/** Circle-method Round-Robin pairing supporting any number of teams >= 2 (odd or even). */
function buildRoundRobinPairs(clubs: ClubLite[], doubleRound: boolean) {
  const list: (ClubLite | null)[] = [...clubs];
  if (list.length % 2 === 1) list.push(null);

  const totalSlots = list.length;
  const roundsPerHalf = totalSlots - 1;
  const firstHalf: { round: number; home: ClubLite; away: ClubLite }[][] = [];

  const rot = [...list];
  for (let r = 0; r < roundsPerHalf; r++) {
    const pairings: { round: number; home: ClubLite; away: ClubLite }[] = [];
    for (let i = 0; i < totalSlots / 2; i++) {
      const t1 = rot[i];
      const t2 = rot[totalSlots - 1 - i];
      if (!t1 || !t2) continue;
      const flip = (r + i) % 2 === 1;
      pairings.push({
        round: r + 1,
        home: flip ? t2 : t1,
        away: flip ? t1 : t2
      });
    }
    firstHalf.push(pairings);
    const fixed = rot[0];
    const rest = rot.slice(1);
    const last = rest.pop()!;
    rot.splice(0, rot.length, fixed, last, ...rest);
  }

  if (!doubleRound) return firstHalf;

  const secondHalf = firstHalf.map((pairings, idx) =>
    pairings.map((p) => ({
      round: roundsPerHalf + idx + 1,
      home: p.away,
      away: p.home
    }))
  );

  return [...firstHalf, ...secondHalf];
}

export async function POST(request: Request) {
  const auth = await requireAdminOrResponse({
    allowedRoles: ['super_admin', 'admin', 'match_operator'],
    rateLimit: { scope: 'admin-heavy', max: 20, windowSec: 60 }
  });
  if (auth.errorResponse) return auth.errorResponse;

  const parsed = await parseJsonBody(request, GenerateFixturesSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const {
    groupId,
    doubleRound,
    clearExistingUpcoming,
    defaultTime,
    intervalMinutes,
    halfDuration,
    startDate,
    defaultStadium,
    defaultReferee
  } = parsed.data;

  const db = createServiceSupabaseClient();
  const resolvedGroupId = groupId ?? (await resolveDefaultLeagueGroupId(db));

  const { data: clubsData, error: clubsError } = await db
    .from('clubs')
    .select('id, slug, stadium_name, is_active')
    .order('rank_order', { ascending: true });

  if (clubsError) {
    console.error('[matches/generate/clubs]', clubsError.message);
    return NextResponse.json({ error: 'تعذر تحميل قائمة الأندية لتوليد الجدول' }, { status: 500 });
  }

  const activeClubs = ((clubsData ?? []) as ClubLite[]).filter(
    (c) => c.is_active !== false && c.slug !== '__free_agent_market__'
  );
  if (activeClubs.length < 2) {
    return NextResponse.json(
      { error: 'يلزم وجود ناديين نشطين على الأقل في الدوري لتوليد جدول المباريات' },
      { status: 400 }
    );
  }

  // Snapshot old upcoming IDs BEFORE generating so failed insert never wipes existing fixtures
  let oldUpcomingIds: string[] = [];
  if (clearExistingUpcoming) {
    const oldRes = await db
      .from('matches')
      .select('id')
      .in('status', ['upcoming', 'postponed']);
    if (oldRes.error) return dbErrorResponse(oldRes.error, 'تعذر تحميل المباريات الحالية');
    oldUpcomingIds = (oldRes.data ?? []).map((r) => String(r.id));
  }

  const rounds = buildRoundRobinPairs(activeClubs, doubleRound);
  const stamp = Date.now();
  let seq = 0;

  const rowsWithRounds = rounds.flatMap((pairings) =>
    pairings.map((p, matchIdx) => ({
      slug: `rr-${stamp}-${++seq}`,
      group_id: resolvedGroupId,
      home_club_id: p.home.id,
      away_club_id: p.away.id,
      match_day: `الجولة ${p.round}`,
      round_number: p.round,
      match_date: p.round === 1 && startDate ? startDate : null,
      status: 'upcoming' as const,
      kickoff_time: addMinutesToTime(defaultTime, matchIdx * intervalMinutes),
      stadium_name: p.home.stadium_name || defaultStadium,
      referee_name: defaultReferee || null,
      half_duration: halfDuration,
      scorers: [],
      team_stats: [],
      show_on_home: p.round === 1
    }))
  );

  let fallbackApplied = false;
  let { data: inserted, error: insertError } = await db
    .from('matches')
    .insert(rowsWithRounds)
    .select(MATCH_SELECT);

  if (isLegacyMatchSchemaError(insertError)) {
    fallbackApplied = true;
    const legacyRows = rowsWithRounds.map((row) => {
      const stripped = stripLegacyMatchFields(row);
      if (stripped.match_day === 'اليوم') {
        stripped.match_day = LEGACY_DAY_SLOTS[(row.round_number - 1) % LEGACY_DAY_SLOTS.length];
      }
      return stripped;
    });
    const retry = await db.from('matches').insert(legacyRows).select(MATCH_SELECT);
    inserted = retry.data;
    insertError = retry.error;
  }

  if (insertError) {
    console.error('[matches/generate/insert]', insertError.message);
    return NextResponse.json({ error: 'تعذر حفظ جدول المباريات المولد' }, { status: 500 });
  }

  if (clearExistingUpcoming && oldUpcomingIds.length > 0) {
    await db.from('matches').delete().in('id', oldUpcomingIds);
  }

  await purgeMatchCaches(Array.from(new Set(rowsWithRounds.map((r) => r.match_day))));

  return NextResponse.json({
    createdCount: inserted?.length ?? 0,
    roundsCount: rounds.length,
    teamsCount: activeClubs.length,
    matches: inserted ?? [],
    fallbackApplied
  });
}
