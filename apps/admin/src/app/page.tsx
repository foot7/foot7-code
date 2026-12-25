import { redirect } from 'next/navigation';
import AdminDashboardClient from '@/components/AdminDashboardClient';
import { getAppAboutSettings } from '@/lib/about-settings';
import { getAdminSession } from '@/lib/auth';
import { getRedis } from '@/lib/cache';
import { listMergedFans } from '@/lib/fan-helpers';
import {
  formatPlayerRow,
  PLAYER_SELECT
} from '@/lib/player-helpers';
import { canAccessAdminSection } from '@/lib/roles';
import { normalizeStandingsList } from '@/lib/standings';
import {
  createServiceSupabaseClient,
  hasServiceSupabaseEnv,
  hasSupabaseEnv
} from '@/lib/supabase';
import type {
  Club,
  FanProfile,
  LeagueStats,
  MatchRecord,
  NewsArticle,
  Player
} from '@/lib/types';

export const dynamic = 'force-dynamic';

const EMPTY_LEAGUE_STATS: LeagueStats = {
  id: 'default',
  total_goals: 0,
  avg_goals: 0,
  clean_sheets: 0,
  yellow_cards: 0,
  red_cards: 0
};

export default async function AdminHomePage() {
  const supabaseReady = hasSupabaseEnv() && hasServiceSupabaseEnv();
  const redisReady = Boolean(getRedis());

  if (!supabaseReady) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center px-6">
        <div className="max-w-md rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center space-y-2">
          <h1 className="text-base font-extrabold text-red-400">
            إعدادات الخادم غير مكتملة
          </h1>
          <p className="text-xs text-white/70">
            يرجى ضبط متغيرات Supabase ومفتاح SERVICE_ROLE للوصول إلى لوحة التحكم.
          </p>
        </div>
      </main>
    );
  }

  const adminSession = await getAdminSession();
  if (!adminSession) {
    redirect('/login');
  }

  const service = createServiceSupabaseClient();
  const canManageFans = canAccessAdminSection(adminSession.role, 'fans');

  const [clubsRes, playersRes, matchesRes, newsRes, statsRes, initialFans, initialAbout] =
    await Promise.all([
      service.from('clubs').select('*').order('rank_order', { ascending: true }),
      service
        .from('players')
        .select(PLAYER_SELECT)
        .order('match_rating', { ascending: false })
        .order('goals', { ascending: false }),
      service
        .from('matches')
        .select(
          '*, home_club:clubs!home_club_id(id,slug,name_ar,crest_key,crest_url), away_club:clubs!away_club_id(id,slug,name_ar,crest_key,crest_url)'
        )
        .order('created_at', { ascending: false })
        .limit(300),
      service
        .from('news')
        .select('*, club:clubs(name_ar,crest_key)')
        .order('published_at', { ascending: false })
        .limit(50),
      service.from('league_stats').select('*').eq('id', 'default').maybeSingle(),
      canManageFans ? listMergedFans(service) : Promise.resolve([] as FanProfile[]),
      getAppAboutSettings()
    ]);

  const initialClubs: Club[] = normalizeStandingsList((clubsRes.data ?? []) as Club[], {
    includeInactive: true
  });

  const initialPlayers: Player[] = (playersRes.data ?? []).map((row) =>
    formatPlayerRow(row as Record<string, unknown>)
  );

  const initialNews: NewsArticle[] = (newsRes.data ?? []).map((row) => {
    const { club, ...rest } = row as Record<string, unknown>;
    const clubObj = club as { name_ar?: string; crest_key?: string } | null | undefined;
    return {
      ...(rest as unknown as NewsArticle),
      club_name: clubObj?.name_ar ?? 'FOOT7',
      club_crest_key: clubObj?.crest_key ?? 'agamy'
    };
  });

  return (
    <AdminDashboardClient
      initialClubs={initialClubs}
      initialPlayers={initialPlayers}
      initialMatches={(matchesRes.data ?? []) as MatchRecord[]}
      initialNews={initialNews}
      initialStats={(statsRes.data as LeagueStats | null) ?? EMPTY_LEAGUE_STATS}
      initialFans={initialFans}
      initialAbout={initialAbout}
      supabaseReady={supabaseReady}
      redisReady={redisReady}
      adminSession={{
        userId: adminSession.userId,
        email: adminSession.email,
        role: adminSession.role,
        fullName: adminSession.fullName,
        jobTitle: adminSession.jobTitle
      }}
    />
  );
}
