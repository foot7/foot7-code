import type { SupabaseClient } from '@supabase/supabase-js';
import type { Club } from './types';

const ARABIC_RANKS = [
  'الأول',
  'الثاني',
  'الثالث',
  'الرابع',
  'الخامس',
  'السادس',
  'السابع',
  'الثامن',
  'التاسع',
  'العاشر'
];

export function parseGoalDiff(val: string): number {
  const num = Number(String(val).replace(/[^\d-]/g, ''));
  return Number.isFinite(num) ? num : 0;
}

export function formatGoalDiff(diff: number): string {
  if (diff > 0) return `+${diff}`;
  return String(diff);
}

/**
 * Computes consistent W/D/L counts from stored points/won/played while clamping
 * draws so manual bonus or deduction points never produce impossible negative/overflow W+D > played.
 */
export function computeClubMatchRecord(club: Pick<Club, 'played' | 'won' | 'points'>) {
  const won = Math.max(0, Number(club.won) || 0);
  const played = Math.max(won, Number(club.played) || 0);
  const rawDrawn = Math.max(0, (Number(club.points) || 0) - won * 3);
  const drawn = Math.min(Math.max(0, played - won), rawDrawn);
  const lost = Math.max(0, played - won - drawn);
  return { played, won, drawn, lost };
}

/**
 * Canonical single-league comparator:
 * Active teams first -> Points DESC -> Wins DESC -> Played ASC -> Goal Diff DESC -> Arabic Name ASC.
 */
export function compareLeagueClubs(a: Club, b: Club): number {
  const aInactive = a.is_active === false ? 1 : 0;
  const bInactive = b.is_active === false ? 1 : 0;
  if (aInactive !== bInactive) return aInactive - bInactive;

  if (b.points !== a.points) return b.points - a.points;
  if (b.won !== a.won) return b.won - a.won;
  if (a.played !== b.played) return a.played - b.played;

  const gdDiff = parseGoalDiff(b.goal_diff) - parseGoalDiff(a.goal_diff);
  if (gdDiff !== 0) return gdDiff;

  return a.name_ar.localeCompare(b.name_ar, 'ar');
}

/**
 * Returns active clubs sorted by canonical standings order with guaranteed unique sequential
 * `rank_order` (1..N) and accurate Arabic rank labels, followed by withdrawn clubs.
 */
export function normalizeStandingsList(
  clubs: Club[],
  opts: { includeInactive?: boolean } = {}
): Club[] {
  const clean = clubs.filter((c) => c.slug !== '__free_agent_market__');
  const active = clean.filter((c) => c.is_active !== false).sort(compareLeagueClubs);
  const inactive = clean.filter((c) => c.is_active === false).sort(compareLeagueClubs);

  const normalizedActive = active.map((club, index) => ({
    ...club,
    rank_order: index + 1,
    rank_label: ARABIC_RANKS[index] ?? `#${index + 1}`
  }));

  if (!opts.includeInactive) {
    return normalizedActive;
  }

  const normalizedInactive = inactive.map((club, index) => ({
    ...club,
    rank_order: normalizedActive.length + index + 1,
    rank_label: 'منسحب'
  }));

  return [...normalizedActive, ...normalizedInactive];
}

interface RecalculateStandingsOptions {
  mode?: 'sort' | 'from_matches';
  qualifyCount?: number;
  playoffCount?: number;
}

/**
 * Shared standings engine used automatically on club/match mutations and manual recalculation.
 * Ensures `rank_order`, `rank_label`, and `rank_zone` remain consistent and duplicate-free in DB.
 */
export async function recalculateLeagueStandings(
  db: SupabaseClient,
  opts: RecalculateStandingsOptions = {}
): Promise<{ clubs: Club[]; finishedMatchesCount: number; mode: 'sort' | 'from_matches' }> {
  const mode = opts.mode ?? 'sort';
  const [{ data: clubs, error }, matchesRes] = await Promise.all([
    db.from('clubs').select('*'),
    mode === 'from_matches'
      ? db.from('matches').select('*').eq('status', 'finished')
      : Promise.resolve({ data: null, error: null })
  ]);

  if (error) throw new Error(error.message);
  if (matchesRes.error) throw new Error(matchesRes.error.message);

  const computedStats = new Map<
    string,
    { played: number; won: number; drawn: number; gf: number; ga: number; points: number }
  >();

  if (mode === 'from_matches') {
    for (const c of clubs ?? []) {
      computedStats.set(c.id, { played: 0, won: 0, drawn: 0, gf: 0, ga: 0, points: 0 });
    }
    for (const m of matchesRes.data ?? []) {
      const home = computedStats.get(m.home_club_id);
      const away = computedStats.get(m.away_club_id);
      const hs = Number(m.home_score) || 0;
      const as = Number(m.away_score) || 0;
      if (home) {
        home.played += 1;
        home.gf += hs;
        home.ga += as;
        if (hs > as) {
          home.won += 1;
          home.points += 3;
        } else if (hs === as) {
          home.drawn += 1;
          home.points += 1;
        }
      }
      if (away) {
        away.played += 1;
        away.gf += as;
        away.ga += hs;
        if (as > hs) {
          away.won += 1;
          away.points += 3;
        } else if (as === hs) {
          away.drawn += 1;
          away.points += 1;
        }
      }
    }
  }

  const allRows = ((clubs ?? []) as Club[]).filter(
    (c) => c.slug !== '__free_agent_market__'
  );
  const workingAll = allRows.map((club) => {
    const calc = computedStats.get(club.id);
    if (!calc) return club;
    return {
      ...club,
      played: calc.played,
      won: calc.won,
      goal_diff: formatGoalDiff(calc.gf - calc.ga),
      points: calc.points
    };
  });

  const activeClubs = workingAll.filter((c) => c.is_active !== false).sort(compareLeagueClubs);
  const inactiveClubs = workingAll.filter((c) => c.is_active === false).sort(compareLeagueClubs);

  const hasExplicitZones = activeClubs.some(
    (c) => c.rank_zone === 'out' || c.rank_zone === 'playoff'
  );
  const existingQualify = activeClubs.filter((c) => c.rank_zone === 'qualify').length;
  const existingPlayoff = activeClubs.filter((c) => c.rank_zone === 'playoff').length;
  const qCount = opts.qualifyCount ?? (hasExplicitZones && existingQualify > 0 ? existingQualify : 1);
  const pCount = opts.playoffCount ?? (hasExplicitZones ? existingPlayoff : 0);

  const nowIso = new Date().toISOString();
  const updateResults = await Promise.all(
    [...activeClubs, ...inactiveClubs].map((club, index) => {
      const isInactive = club.is_active === false;
      const rankOrder = index + 1;
      const rankLabel = isInactive ? 'منسحب' : (ARABIC_RANKS[index] ?? `#${rankOrder}`);
      const rankZone = isInactive
        ? 'out'
        : rankOrder <= qCount
        ? 'qualify'
        : rankOrder <= qCount + pCount
        ? 'playoff'
        : 'out';

      return db
        .from('clubs')
        .update({
          played: club.played,
          won: club.won,
          goal_diff: club.goal_diff,
          points: club.points,
          rank_order: rankOrder,
          rank_label: rankLabel,
          rank_zone: rankZone,
          updated_at: nowIso
        })
        .eq('id', club.id);
    })
  );

  const firstUpdateErr = updateResults.find((r) => r.error)?.error;
  if (firstUpdateErr) {
    throw new Error(firstUpdateErr.message);
  }

  const { data: sortedClubs, error: reloadErr } = await db
    .from('clubs')
    .select('*')
    .order('rank_order', { ascending: true });

  if (reloadErr) throw new Error(reloadErr.message);

  return {
    clubs: normalizeStandingsList((sortedClubs ?? []) as Club[], { includeInactive: true }),
    finishedMatchesCount: matchesRes.data?.length ?? 0,
    mode
  };
}
