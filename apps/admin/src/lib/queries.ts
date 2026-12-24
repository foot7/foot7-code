import { createSnapshotReadClient, hasSupabaseEnv } from './supabase';
import {
  DEMO_CLUBS,
  DEMO_GROUPS,
  DEMO_MATCHES,
  DEMO_NEWS,
  DEMO_PLAYERS,
  DEMO_STATS
} from './demo-fallback';
import type { Club, LeagueGroup, MatchRecord, NewsArticle, Player } from './types';
import { getAppAboutSettings } from './about-settings';
import { FREE_AGENT_CLUB_SLUG, formatPlayerRow } from './player-helpers';
import { computeClubMatchRecord, normalizeStandingsList } from './standings';

const STRICT_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sanitizeLookupIdOrSlug(raw: string): string {
  const trimmed = String(raw || '').trim().slice(0, 120);
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return '';
  return trimmed;
}

function sourceMode(): 'supabase' | 'demo-fallback' {
  return hasSupabaseEnv() ? 'supabase' : 'demo-fallback';
}

function formatArabicTeamsCount(count: number): string {
  if (count <= 0) return 'لا توجد أندية';
  if (count === 1) return 'نادٍ واحد';
  if (count === 2) return 'ناديان';
  if (count <= 10) return `${count} أندية`;
  return `${count} نادياً`;
}

function enrichGroupsWithCounts(groups: LeagueGroup[], clubs: Club[]): LeagueGroup[] {
  const counts = new Map<string, number>();
  for (const c of clubs) {
    if (c.is_active === false) continue;
    counts.set(c.group_id, (counts.get(c.group_id) ?? 0) + 1);
  }
  return groups.map((g) => ({
    ...g,
    teams_count_label: formatArabicTeamsCount(counts.get(g.id) ?? 0)
  }));
}

function enrichStandingsClubs(clubs: Club[], matches: MatchRecord[]): Club[] {
  const finished = matches.filter((m) => m.status === 'finished');
  return clubs.map((c) => {
    const { drawn, lost } = computeClubMatchRecord(c);
    const clubMatches = finished.filter(
      (m) => m.home_club_id === c.id || m.away_club_id === c.id
    );
    const recent_form = clubMatches.slice(-5).map<'W' | 'D' | 'L'>((m) => {
      const isHome = m.home_club_id === c.id;
      const myGoals = isHome ? m.home_score : m.away_score;
      const oppGoals = isHome ? m.away_score : m.home_score;
      if (myGoals > oppGoals) return 'W';
      if (myGoals < oppGoals) return 'L';
      return 'D';
    });
    return {
      ...c,
      drawn,
      lost,
      recent_form
    };
  });
}

function sortMatchDays(days: Iterable<string>): string[] {
  const baseOrder = ['اليوم', 'غدا', 'الخميس', 'الجمعة'];
  const unique = Array.from(new Set(Array.from(days).filter(Boolean)));
  unique.sort((a, b) => {
    const ia = baseOrder.indexOf(a);
    const ib = baseOrder.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    const na = Number.parseInt(a.replace(/[^\d]/g, ''), 10);
    const nb = Number.parseInt(b.replace(/[^\d]/g, ''), 10);
    if (Number.isFinite(na) && Number.isFinite(nb) && na !== nb) return na - nb;
    return a.localeCompare(b, 'ar');
  });
  return ['الكل', ...unique];
}

function stripPlayerClubJoin(row: Record<string, unknown>, includeContactPhone = false): Player {
  const player = formatPlayerRow(row);
  return includeContactPhone ? player : { ...player, contact_phone: null };
}

function formatPublishedDateLabel(publishedAt?: string | null, fallbackLabel?: string | null): string {
  if (publishedAt) {
    const ms = Date.parse(publishedAt);
    if (Number.isFinite(ms)) {
      return new Date(ms).toLocaleDateString('ar-EG', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Africa/Cairo'
      });
    }
  }
  const clean = fallbackLabel?.trim();
  return clean && clean !== 'الآن' ? clean : '';
}

function stripNewsClubJoin(row: Record<string, unknown>): NewsArticle {
  const { club, ...rest } = row;
  const clubObj = club as { name_ar?: string; crest_key?: string } | null | undefined;
  const article = rest as unknown as NewsArticle;
  return {
    ...article,
    time_label: formatPublishedDateLabel(article.published_at, article.time_label),
    club_name: clubObj?.name_ar ?? 'FOOT7',
    club_crest_key: clubObj?.crest_key ?? 'agamy'
  };
}

export async function fetchHomeSnapshot() {
  if (!hasSupabaseEnv()) {
    return {
      source: sourceMode(),
      matches: [],
      news: DEMO_NEWS
    };
  }

  const db = createSnapshotReadClient();
  const { data, error } = await db
    .from('news')
    .select('*, club:clubs(name_ar,crest_key)')
    .order('published_at', { ascending: false })
    .limit(18);

  if (error) throw error;

  return {
    source: sourceMode(),
    matches: [],
    news: (data ?? []).map((r) => stripNewsClubJoin(r as Record<string, unknown>))
  };
}

export async function fetchAboutSnapshot() {
  const about = await getAppAboutSettings();
  return {
    source: sourceMode(),
    about
  };
}

export async function fetchLeagueOverview(groupSlug = 'group1') {
  if (!hasSupabaseEnv()) {
    const activeDemoClubs = normalizeStandingsList(DEMO_CLUBS);
    const groups = enrichGroupsWithCounts(DEMO_GROUPS, activeDemoClubs);
    const selectedGroup = groups.find((g) => g.slug === groupSlug) || groups[0];
    const standings = enrichStandingsClubs(activeDemoClubs, []);
    const topScorers = [...DEMO_PLAYERS].sort((a, b) => b.goals - a.goals).slice(0, 12);
    const topAssists = [...DEMO_PLAYERS].sort((a, b) => b.assists - a.assists).slice(0, 8);
    return {
      source: sourceMode(),
      groups,
      activeGroupSlug: selectedGroup?.slug ?? 'group1',
      standings,
      recentMatches: [],
      stats: DEMO_STATS,
      topScorers,
      topAssists
    };
  }

  const db = createSnapshotReadClient();
  const [groupsRes, clubsRes, statsRes, scorersRes, assistsRes] = await Promise.all([
    db.from('league_groups').select('*').order('sort_order', { ascending: true }),
    db.from('clubs').select('*').order('rank_order', { ascending: true }),
    db.from('league_stats').select('*').eq('id', 'default').maybeSingle(),
    db
      .from('players')
      .select('*, club:clubs(name_ar,slug)')
      .order('goals', { ascending: false })
      .limit(30),
    db
      .from('players')
      .select('*, club:clubs(name_ar,slug)')
      .order('assists', { ascending: false })
      .limit(30)
  ]);

  if (groupsRes.error) throw groupsRes.error;
  if (clubsRes.error) throw clubsRes.error;
  if (statsRes.error) throw statsRes.error;
  if (scorersRes.error) throw scorersRes.error;
  if (assistsRes.error) throw assistsRes.error;

  const allClubs = normalizeStandingsList((clubsRes.data ?? []) as Club[]);

  const groups = enrichGroupsWithCounts((groupsRes.data ?? []) as LeagueGroup[], allClubs);
  const activeGroup = groups.find((g) => g.slug === groupSlug || g.id === groupSlug) || groups[0];
  const standings = enrichStandingsClubs(allClubs, []);

  return {
    source: sourceMode(),
    groups,
    activeGroupSlug: activeGroup?.slug ?? 'group1',
    standings,
    recentMatches: [],
    stats: statsRes.data ?? {
      id: 'default',
      total_goals: 0,
      avg_goals: 0,
      clean_sheets: 0,
      yellow_cards: 0,
      red_cards: 0
    },
    topScorers: (scorersRes.data ?? [])
      .map((r) => stripPlayerClubJoin(r as Record<string, unknown>))
      .filter((p) => !p.is_free_agent && Boolean(p.club_id))
      .slice(0, 12),
    topAssists: (assistsRes.data ?? [])
      .map((r) => stripPlayerClubJoin(r as Record<string, unknown>))
      .filter((p) => !p.is_free_agent && Boolean(p.club_id))
      .slice(0, 8)
  };
}

export async function fetchMatchesByDay(day = 'الكل') {
  if (!hasSupabaseEnv()) {
    const availableDays = sortMatchDays(DEMO_MATCHES.map((m) => m.match_day));
    const matches =
      day === 'الكل' || day === 'all'
        ? DEMO_MATCHES
        : DEMO_MATCHES.filter((m) => m.match_day === day);
    return {
      source: sourceMode(),
      day,
      availableDays,
      matches
    };
  }

  const db = createSnapshotReadClient();
  let query = db
    .from('matches')
    .select(
      '*, home_club:clubs!home_club_id(id,slug,name_ar,crest_key,crest_url), away_club:clubs!away_club_id(id,slug,name_ar,crest_key,crest_url)'
    );

  if (day !== 'الكل' && day !== 'all') {
    query = query.eq('match_day', day);
  }

  const [{ data, error }, daysRes] = await Promise.all([
    query.order('created_at', { ascending: true }),
    db.from('matches').select('match_day')
  ]);

  if (error) throw error;
  if (daysRes.error) throw daysRes.error;

  const rows = ((data ?? []) as MatchRecord[]).sort(
    (a, b) => (a.round_number ?? 1) - (b.round_number ?? 1)
  );
  const availableDays = sortMatchDays((daysRes.data ?? []).map((r) => r.match_day as string));

  return {
    source: sourceMode(),
    day,
    availableDays,
    matches: rows
  };
}

export async function fetchClubsDirectory(groupFilter = 'all') {
  if (!hasSupabaseEnv()) {
    const activeDemo = DEMO_CLUBS.filter((c) => c.is_active !== false);
    const groups = enrichGroupsWithCounts(DEMO_GROUPS, activeDemo);
    const clubs =
      groupFilter === 'all'
        ? activeDemo
        : activeDemo.filter((c) => c.group_id === groupFilter);
    return { source: sourceMode(), groups, clubs };
  }

  const db = createSnapshotReadClient();
  const [groupsRes, clubsRes] = await Promise.all([
    db.from('league_groups').select('*').order('sort_order', { ascending: true }),
    db.from('clubs').select('*').order('created_at', { ascending: false })
  ]);
  if (groupsRes.error) throw groupsRes.error;
  if (clubsRes.error) throw clubsRes.error;

  const normalizedClubs = normalizeStandingsList((clubsRes.data ?? []) as Club[]);
  const allClubs = [...normalizedClubs].sort((a, b) => {
    const tA = a.created_at ? Date.parse(a.created_at) : 0;
    const tB = b.created_at ? Date.parse(b.created_at) : 0;
    if (Number.isFinite(tB) && Number.isFinite(tA) && tB !== tA) {
      return tB - tA;
    }
    return a.name_ar.localeCompare(b.name_ar, 'ar');
  });
  const groups = enrichGroupsWithCounts((groupsRes.data ?? []) as LeagueGroup[], normalizedClubs);
  const matchedGroup =
    groupFilter !== 'all'
      ? groups.find((g) => g.slug === groupFilter || g.id === groupFilter)
      : undefined;
  const clubs = matchedGroup ? allClubs.filter((c) => c.group_id === matchedGroup.id) : allClubs;

  return { source: sourceMode(), groups, clubs };
}

export async function fetchClubDetail(idOrSlug: string) {
  const cleanKey = sanitizeLookupIdOrSlug(idOrSlug);
  if (!cleanKey || cleanKey === FREE_AGENT_CLUB_SLUG) return null;

  if (!hasSupabaseEnv()) {
    const club = DEMO_CLUBS.find((c) => c.id === cleanKey || c.slug === cleanKey) || null;
    if (!club) return null;
    const players = DEMO_PLAYERS.filter((p) => p.club_id === club.id);
    return {
      source: sourceMode(),
      club,
      players,
      staff: [{ id: 's1', name: 'محمود عزت', role: 'نائب الرئيس' }],
      achievements: [{ id: 'a1', title: 'بطل الدوري', season_year: '2026', accent_color: 'rgba(148,203,37,0.16)', icon_color: '#94CB25' }],
      media: [{ id: 'm1', media_type: 'photo', media_url: 'assets/hero-pitch.jpg', title: club.stadium_name }]
    };
  }

  const db = createSnapshotReadClient();
  const isUuid = STRICT_UUID_RE.test(cleanKey);
  const clubRes = await db
    .from('clubs')
    .select('*, group:league_groups(title,slug)')
    .eq(isUuid ? 'id' : 'slug', cleanKey)
    .maybeSingle();

  if (clubRes.error) throw clubRes.error;
  if (!clubRes.data) return null;

  const { group: _grp, ...cleanClub } = clubRes.data as Club & { group?: unknown };
  if (cleanClub.slug === FREE_AGENT_CLUB_SLUG) return null;
  const [playersRes, staffRes, achievementsRes, mediaRes] = await Promise.all([
    db
      .from('players')
      .select('*')
      .eq('club_id', cleanClub.id)
      .order('match_rating', { ascending: false })
      .order('goals', { ascending: false }),
    db.from('club_staff').select('*').eq('club_id', cleanClub.id).order('sort_order', { ascending: true }),
    db.from('club_achievements').select('*').eq('club_id', cleanClub.id).order('sort_order', { ascending: true }),
    db.from('club_media').select('*').eq('club_id', cleanClub.id).order('sort_order', { ascending: true })
  ]);

  if (playersRes.error) throw playersRes.error;
  if (staffRes.error) throw staffRes.error;
  if (achievementsRes.error) throw achievementsRes.error;
  if (mediaRes.error) throw mediaRes.error;

  const clubPlayers = (playersRes.data ?? [])
    .map((r) => ({
      ...formatPlayerRow({
        ...(r as Record<string, unknown>),
        club: { name_ar: cleanClub.name_ar, slug: cleanClub.slug }
      }),
      contact_phone: null
    }))
    .filter((p) => !p.is_free_agent);

  return {
    source: sourceMode(),
    club: cleanClub as Club,
    players: clubPlayers,
    staff: staffRes.data ?? [],
    achievements: achievementsRes.data ?? [],
    media: mediaRes.data ?? []
  };
}

export async function fetchPlayersDirectory() {
  if (!hasSupabaseEnv()) {
    return {
      source: sourceMode(),
      players: DEMO_PLAYERS.filter((p) => p.is_free_agent || !p.club_id)
    };
  }

  const db = createSnapshotReadClient();
  const { data, error } = await db
    .from('players')
    .select('*, club:clubs(name_ar,slug)')
    .order('match_rating', { ascending: false })
    .order('goals', { ascending: false });

  if (error) throw error;
  return {
    source: sourceMode(),
    players: (data ?? [])
      .map((r) => stripPlayerClubJoin(r as Record<string, unknown>))
      .filter((p) => p.is_free_agent === true)
  };
}

export async function fetchPlayerDetail(idOrSlug: string) {
  const cleanKey = sanitizeLookupIdOrSlug(idOrSlug);
  if (!cleanKey) return null;

  if (!hasSupabaseEnv()) {
    const player = DEMO_PLAYERS.find((p) => p.id === cleanKey || p.slug === cleanKey) || null;
    return player ? { source: sourceMode(), player } : null;
  }

  const db = createSnapshotReadClient();
  const isUuid = STRICT_UUID_RE.test(cleanKey);
  const { data, error } = await db
    .from('players')
    .select('*, club:clubs(name_ar,slug)')
    .eq(isUuid ? 'id' : 'slug', cleanKey)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    source: sourceMode(),
    player: stripPlayerClubJoin(data as Record<string, unknown>, true)
  };
}
