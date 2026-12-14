import { redirect } from 'next/navigation';
import AdminDashboardClient from '@/components/AdminDashboardClient';
import { getAdminSession } from '@/lib/auth';
import { getRedis } from '@/lib/cache';
import {
  DEMO_CLUBS,
  DEMO_GROUPS,
  DEMO_MATCHES,
  DEMO_NEWS,
  DEMO_PLAYERS,
  DEMO_STATS
} from '@/lib/demo-fallback';
import { createServiceSupabaseClient, hasServiceSupabaseEnv, hasSupabaseEnv } from '@/lib/supabase';
import type { Club, FanProfile, LeagueGroup, LeagueStats, MatchRecord, NewsArticle, Player } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AdminHomePage() {
  const supabaseReady = hasSupabaseEnv() && hasServiceSupabaseEnv();
  const redisReady = Boolean(getRedis());
  const adminSession = await getAdminSession();

  if (hasSupabaseEnv() && !adminSession) {
    redirect('/login');
  }

  if (!supabaseReady || !adminSession) {
    return (
      <AdminDashboardClient
        initialGroups={DEMO_GROUPS}
        initialClubs={DEMO_CLUBS}
        initialPlayers={DEMO_PLAYERS}
        initialMatches={DEMO_MATCHES}
        initialNews={DEMO_NEWS}
        initialStats={DEMO_STATS}
        initialFans={[]}
        supabaseReady={supabaseReady}
        redisReady={redisReady}
        adminEmail={null}
      />
    );
  }

  const service = createServiceSupabaseClient();
  const [groupsRes, clubsRes, playersRes, matchesRes, newsRes, statsRes, fansRes] = await Promise.all([
    service.from('league_groups').select('*').order('sort_order', { ascending: true }),
    service.from('clubs').select('*').order('rank_order', { ascending: true }),
    service
      .from('players')
      .select('*, club:clubs(name_ar)')
      .order('match_rating', { ascending: false })
      .order('goals', { ascending: false }),
    service
      .from('matches')
      .select(
        '*, home_club:clubs!home_club_id(id,slug,name_ar,crest_key,crest_url), away_club:clubs!away_club_id(id,slug,name_ar,crest_key,crest_url)'
      )
      .order('created_at', { ascending: false })
      .limit(300),
    service.from('news').select('*, club:clubs(name_ar,crest_key)').order('published_at', { ascending: false }).limit(50),
    service.from('league_stats').select('*').eq('id', 'default').maybeSingle(),
    service.from('fan_profiles').select('*').order('created_at', { ascending: false }).limit(500)
  ]);

  const initialPlayers: Player[] = (playersRes.data ?? []).map((row) => {
    const { club, ...rest } = row as Record<string, unknown>;
    const clubObj = club as { name_ar?: string } | null | undefined;
    return { ...(rest as unknown as Player), club_name: clubObj?.name_ar ?? '' };
  });

  const initialNews: NewsArticle[] = (newsRes.data ?? []).map((row) => {
    const { club, ...rest } = row as Record<string, unknown>;
    const clubObj = club as { name_ar?: string; crest_key?: string } | null | undefined;
    return {
      ...(rest as unknown as NewsArticle),
      club_name: clubObj?.name_ar ?? 'FOOT7 League',
      club_crest_key: clubObj?.crest_key ?? 'agamy'
    };
  });

  return (
    <AdminDashboardClient
      initialGroups={(groupsRes.data ?? []) as LeagueGroup[]}
      initialClubs={(clubsRes.data ?? []) as Club[]}
      initialPlayers={initialPlayers}
      initialMatches={(matchesRes.data ?? []) as MatchRecord[]}
      initialNews={initialNews}
      initialStats={(statsRes.data as LeagueStats | null) ?? DEMO_STATS}
      initialFans={(fansRes.data ?? []) as FanProfile[]}
      supabaseReady={supabaseReady}
      redisReady={redisReady}
      adminEmail={adminSession.email}
    />
  );
}
