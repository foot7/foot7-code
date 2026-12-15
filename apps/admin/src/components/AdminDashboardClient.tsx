'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  LogOut,
  Newspaper,
  RefreshCw,
  Shield,
  Trophy
} from 'lucide-react';
import type {
  Club,
  LeagueStats,
  MatchRecord,
  NewsArticle,
  Player
} from '@/lib/types';
import { AdminSkeleton } from './admin/AdminSkeleton';
import type { ClubEditorSection } from './admin/ClubEditorView';
import { ClubsTab, type ClubNavTarget } from './admin/ClubsTab';
import { NewsTab } from './admin/NewsAndStatsTabs';
import { StandingsAndMatchesTab } from './admin/StandingsAndMatchesTab';
import { TransfersMarketTab } from './admin/TransfersMarketTab';
import type { MutateFn } from './admin/shared';

export type AdminMainTab = 'news' | 'clubs' | 'transfers' | 'standings_matches';

interface AdminSessionProp {
  userId: string;
  email: string;
  fullName: string;
  jobTitle?: string;
}

interface AdminDashboardProps {
  initialClubs: Club[];
  initialPlayers: Player[];
  initialMatches: MatchRecord[];
  initialNews: NewsArticle[];
  initialStats: LeagueStats;
  supabaseReady: boolean;
  redisReady: boolean;
  adminSession: AdminSessionProp | null;
}

export default function AdminDashboardClient({
  initialClubs,
  initialPlayers,
  initialMatches,
  initialNews,
  initialStats,
  supabaseReady,
  redisReady,
  adminSession
}: AdminDashboardProps) {
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<AdminMainTab>('news');
  const [clubs, setClubs] = useState<Club[]>(initialClubs);
  const [players, setPlayers] = useState<Player[]>(initialPlayers);
  const [matches, setMatches] = useState<MatchRecord[]>(initialMatches);
  const [news, setNews] = useState<NewsArticle[]>(initialNews);
  const [stats, setStats] = useState<LeagueStats>(initialStats);

  const [toast, setToast] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [clubNavTarget, setClubNavTarget] = useState<ClubNavTarget | null>(null);
  const [matchNavTarget, setMatchNavTarget] = useState<{ matchId: string; ts: number } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setClubs(initialClubs), [initialClubs]);
  useEffect(() => setPlayers(initialPlayers), [initialPlayers]);
  useEffect(() => setMatches(initialMatches), [initialMatches]);
  useEffect(() => setNews(initialNews), [initialNews]);
  useEffect(() => setStats(initialStats), [initialStats]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  function notify(msg: string) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = setTimeout(() => {
      setToast('');
      toastTimerRef.current = null;
    }, 3400);
  }

  const apiMutate: MutateFn = async <T,>(
    url: string,
    method: 'POST' | 'PATCH' | 'DELETE',
    body?: unknown
  ): Promise<T | null> => {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined
      });
      if (res.status === 401 && typeof window !== 'undefined') {
        window.location.assign('/login');
        return null;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify(data.error || `خطأ في التنفيذ (${res.status})`);
        return null;
      }
      return data as T;
    } catch {
      notify('تعذر الاتصال بالخادم');
      return null;
    } finally {
      setBusy(false);
    }
  };

  const clubNameById = useMemo(
    () =>
      new Map(
        clubs
          .filter((c) => c.slug !== '__free_agent_market__')
          .map((c) => [c.id, c.name_ar])
      ),
    [clubs]
  );

  async function handleRecalculateRanks(opts?: {
    mode?: 'sort' | 'from_matches';
    qualifyCount?: number;
    playoffCount?: number;
  }) {
    const out = await apiMutate<{
      clubs: Club[];
      mode?: string;
      finishedMatchesCount?: number;
    }>('/api/admin/clubs/recalculate', 'POST', opts ?? { mode: 'sort' });
    if (out?.clubs) {
      setClubs(out.clubs.filter((c) => c.slug !== '__free_agent_market__'));
      notify(
        out.mode === 'from_matches'
          ? `تم احتساب الترتيب من ${out.finishedMatchesCount ?? 0} مباراة منتهية وتفريغ الكاش`
          : 'تمت إعادة فرز الترتيب تلقائياً وتفريغ الكاش'
      );
    }
  }

  async function handlePurgeCache() {
    const out = await apiMutate<{ purged: boolean }>('/api/admin/cache/purge', 'POST');
    if (out?.purged) {
      notify('تم تفريغ كاش المنصة وتحديث التطبيق بنجاح');
    }
  }

  function handleRefreshData() {
    startTransition(() => {
      router.refresh();
    });
  }

  function handleClubDeleted(clubId: string) {
    setPlayers((prev) => prev.filter((p) => p.club_id !== clubId));
    setMatches((prev) =>
      prev.filter((m) => m.home_club_id !== clubId && m.away_club_id !== clubId)
    );
  }

  function handleClubSynced(savedClub: Club, isEdit: boolean) {
    if (savedClub.slug === '__free_agent_market__') return;
    if (isEdit) {
      setClubs((prev) => prev.map((c) => (c.id === savedClub.id ? savedClub : c)));
      setPlayers((prev) =>
        prev.map((p) =>
          p.club_id === savedClub.id && !p.is_free_agent
            ? { ...p, club_name: savedClub.name_ar }
            : p
        )
      );
      const clubSummary = {
        id: savedClub.id,
        slug: savedClub.slug,
        name_ar: savedClub.name_ar,
        crest_key: savedClub.crest_key,
        crest_url: savedClub.crest_url
      };
      setMatches((prev) =>
        prev.map((m) => ({
          ...m,
          home_club: m.home_club_id === savedClub.id ? clubSummary : m.home_club,
          away_club: m.away_club_id === savedClub.id ? clubSummary : m.away_club
        }))
      );
    } else {
      setClubs((prev) => (prev.some((c) => c.id === savedClub.id) ? prev : [...prev, savedClub]));
    }
  }

  function navigateToClub(clubId: string | 'new', clubSection: ClubEditorSection = 'info') {
    setClubNavTarget({ clubId, section: clubSection, ts: Date.now() });
    setActiveTab('clubs');
  }

  function navigateToMatch(matchId: string) {
    setMatchNavTarget({ matchId, ts: Date.now() });
    setActiveTab('standings_matches');
  }

  async function handleSignOut() {
    await fetch('/api/admin/session', { method: 'DELETE' }).catch(() => {});
    window.location.href = '/login';
  }

  if (isRefreshing) {
    return <AdminSkeleton />;
  }

  const leagueClubsCount = clubs.filter(
    (c) => c.is_active !== false && c.slug !== '__free_agent_market__'
  ).length;
  const freeAgentsCount = players.filter((p) => p.is_free_agent === true || !p.club_id).length;
  const liveCount = matches.filter((m) => m.status === 'live').length;

  const tabs: {
    key: AdminMainTab;
    label: string;
    badge?: string | number;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'news',
      label: 'الرئيسية',
      badge: news.length,
      icon: <Newspaper className="w-4 h-4" />
    },
    {
      key: 'clubs',
      label: 'الأندية',
      badge: leagueClubsCount,
      icon: <Shield className="w-4 h-4" />
    },
    {
      key: 'transfers',
      label: 'الانتقالات',
      badge: freeAgentsCount,
      icon: <ArrowLeftRight className="w-4 h-4" />
    },
    {
      key: 'standings_matches',
      label: 'الترتيب والمباريات',
      badge: liveCount > 0 ? `${liveCount} مباشر` : matches.length,
      icon: <Trophy className="w-4 h-4" />
    }
  ];

  return (
    <div className="min-h-screen bg-[#030504] text-white flex flex-col overflow-x-clip">
      {/* Clean Sticky Header + 4 Main Tabs */}
      <header className="sticky top-0 z-30 bg-[#080b09]/92 backdrop-blur-xl border-b border-white/[0.08] shadow-[0_10px_30px_rgba(0,0,0,0.45)]">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/logo-dark-mark.png"
                alt="FOOT7 Control"
                className="h-6 w-auto object-contain shrink-0"
              />
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-bold text-[#a1a8b0] border-r border-white/10 pr-3">
                <span
                  className={`w-2 h-2 rounded-full ${
                    supabaseReady ? 'bg-[#94CB25] shadow-[0_0_8px_#94CB25]' : 'bg-amber-400'
                  }`}
                />
                <span>{supabaseReady ? 'متصل' : 'وضع المعاينة'}</span>
                {redisReady ? <span className="text-[#94CB25]">• Redis</span> : null}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!adminSession ? (
                <Link
                  href="/login"
                  className="text-xs font-extrabold bg-[#94CB25] text-black px-3 py-1.5 rounded-xl"
                >
                  تسجيل الدخول
                </Link>
              ) : (
                <span className="hidden md:inline-block text-xs font-bold text-[#a1a8b0] truncate max-w-44">
                  {adminSession.fullName}
                </span>
              )}

              <button
                type="button"
                onClick={handleRefreshData}
                aria-label="تحديث البيانات"
                title="تحديث البيانات"
                className="w-9 h-9 rounded-xl bg-white/[0.05] hover:bg-white/10 border border-white/10 flex items-center justify-center transition cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-[#94CB25]" />
              </button>

              {adminSession ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="تسجيل الخروج"
                  title="تسجيل الخروج"
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-xs font-bold text-red-400 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">خروج</span>
                </button>
              ) : null}
            </div>
          </div>

          {/* EXACTLY 4 Top-Level Tabs */}
          <nav
            className="grid grid-cols-2 sm:grid-cols-4 gap-2"
            aria-label="تبويبات لوحة التحكم"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`h-10 px-2.5 sm:px-3.5 rounded-xl text-[11px] sm:text-xs font-black flex items-center justify-between gap-1.5 border transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#94CB25] text-black border-[#94CB25] shadow-[0_4px_18px_rgba(148,203,37,0.3)]'
                      : 'bg-black/65 text-[#d1d5db] border-white/[0.09] hover:bg-white/[0.06] hover:border-white/20 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <span className="shrink-0">{tab.icon}</span>
                    <span className="whitespace-nowrap">{tab.label}</span>
                  </span>
                  {tab.badge !== undefined ? (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-black shrink-0 ${
                        isActive ? 'bg-black/15 text-black' : 'bg-white/10 text-[#94CB25]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 w-full max-w-6xl mx-auto p-3 sm:p-6 space-y-4">
        {toast ? (
          <div className="rounded-xl bg-[#94CB25]/15 border border-[#94CB25]/40 text-[#94CB25] px-4 py-2.5 text-xs font-extrabold">
            {toast}
          </div>
        ) : null}

        {/* Tab 1: الرئيسية — الأخبار فقط */}
        {activeTab === 'news' ? (
          <NewsTab
            news={news}
            setNews={setNews}
            clubs={clubs.filter((c) => c.slug !== '__free_agent_market__')}
            busy={busy}
            apiMutate={apiMutate}
            notify={notify}
          />
        ) : null}

        {/* Tab 2: الأندية — إدارة أندية الدوري وإضافة/إزالة لاعبي كل نادٍ */}
        {activeTab === 'clubs' ? (
          <ClubsTab
            clubs={clubs}
            setClubs={setClubs}
            players={players}
            setPlayers={setPlayers}
            matches={matches}
            busy={busy}
            apiMutate={apiMutate}
            notify={notify}
            onClubSynced={handleClubSynced}
            onClubDeleted={handleClubDeleted}
            externalClubTarget={clubNavTarget}
            onOpenMatch={navigateToMatch}
          />
        ) : null}

        {/* Tab 3: الانتقالات — إدارة اللاعبين المشتركين للتسويق بدون نادٍ */}
        {activeTab === 'transfers' ? (
          <TransfersMarketTab
            players={players}
            setPlayers={setPlayers}
            clubs={clubs}
            busy={busy}
            apiMutate={apiMutate}
            notify={notify}
            onClubCreated={(club) => handleClubSynced(club, false)}
            onOpenClub={(clubId) => navigateToClub(clubId, 'info')}
          />
        ) : null}

        {/* Tab 4: الترتيب والمباريات */}
        {activeTab === 'standings_matches' ? (
          <StandingsAndMatchesTab
            matches={matches}
            setMatches={setMatches}
            clubs={clubs}
            setClubs={setClubs}
            players={players}
            setPlayers={setPlayers}
            stats={stats}
            setStats={setStats}
            clubNameById={clubNameById}
            busy={busy}
            apiMutate={apiMutate}
            notify={notify}
            onRecalculateRanks={handleRecalculateRanks}
            onPurgeCache={handlePurgeCache}
            onOpenClubEditor={(clubId) => navigateToClub(clubId, 'info')}
            externalMatchTarget={matchNavTarget}
          />
        ) : null}
      </main>
    </div>
  );
}
