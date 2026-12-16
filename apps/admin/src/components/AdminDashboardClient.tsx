'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  CheckCircle2,
  Database,
  LogOut,
  Menu,
  Newspaper,
  RefreshCw,
  Shield,
  Trophy,
  X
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
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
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
  const clubPlayersCount = players.filter((p) => !p.is_free_agent && Boolean(p.club_id)).length;
  const freeAgentsCount = players.filter((p) => p.is_free_agent === true || !p.club_id).length;

  const tabs: {
    key: AdminMainTab;
    label: string;
    shortLabel: string;
    subtitle: string;
    badge?: string | number;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'news',
      label: 'الأخبار والتغطية',
      shortLabel: 'الأخبار',
      subtitle: 'إدارة أخبار التطبيق',
      badge: news.length,
      icon: <Newspaper className="w-4 h-4" />
    },
    {
      key: 'clubs',
      label: 'الأندية والقوائم',
      shortLabel: 'الأندية',
      subtitle: 'الفرق و20 لاعب/نادٍ',
      badge: leagueClubsCount,
      icon: <Shield className="w-4 h-4" />
    },
    {
      key: 'transfers',
      label: 'سوق الانتقالات',
      shortLabel: 'الانتقالات',
      subtitle: 'المشتركون والواتساب',
      badge: freeAgentsCount,
      icon: <ArrowLeftRight className="w-4 h-4" />
    },
    {
      key: 'standings_matches',
      label: 'الجدول والترتيب',
      shortLabel: 'الجدول',
      subtitle: 'الترتيب والهدافون',
      badge: leagueClubsCount,
      icon: <Trophy className="w-4 h-4" />
    }
  ];

  const activeMeta = tabs.find((t) => t.key === activeTab) ?? tabs[0];

  const renderSidebarInner = (onPicked?: () => void) => (
    <div className="flex flex-col h-full">
      {/* Brand Block */}
      <div className="h-14 px-4 border-b border-white/[0.08] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/logo-dark-mark.png"
            alt="FOOT7 Control"
            className="h-5 w-auto object-contain shrink-0"
          />
          <span className="px-1.5 py-0.5 rounded bg-[#94CB25]/15 border border-[#94CB25]/35 text-[9.5px] font-black tracking-wider text-[#94CB25] uppercase">
            System
          </span>
        </div>
        {onPicked ? (
          <button
            type="button"
            onClick={onPicked}
            aria-label="إغلاق القائمة"
            className="w-7 h-7 rounded-lg bg-white/[0.05] text-[#a1a8b0] hover:text-white flex items-center justify-center cursor-pointer lg:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      {/* Main Navigation */}
      <div className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        <div className="space-y-1">
          <div className="px-2.5 pb-1.5 text-[10px] font-extrabold text-[#6c737c] tracking-wide">
            وحدات الإدارة
          </div>
          <nav className="space-y-1" aria-label="قائمة النظام">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.key);
                    onPicked?.();
                  }}
                  className={`w-full px-2.5 h-10 rounded-lg text-xs flex items-center justify-between gap-2 transition cursor-pointer relative ${
                    isActive
                      ? 'bg-[#94CB25]/[0.12] text-white font-black border border-[#94CB25]/30'
                      : 'text-[#a1a8b0] hover:bg-white/[0.04] hover:text-white font-bold border border-transparent'
                  }`}
                >
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="absolute right-0 top-2 bottom-2 w-[3px] rounded-l bg-[#94CB25]"
                    />
                  ) : null}
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className={isActive ? 'text-[#94CB25]' : 'text-[#6c737c]'}>
                      {tab.icon}
                    </span>
                    <span className="truncate">{tab.label}</span>
                  </span>
                  {tab.badge !== undefined ? (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-black tabular-nums ${
                        isActive
                          ? 'bg-[#94CB25] text-black'
                          : 'bg-white/[0.06] text-[#a1a8b0]'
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

        {/* Live System Telemetry Summary */}
        <div className="space-y-1.5">
          <div className="px-2.5 text-[10px] font-extrabold text-[#6c737c] tracking-wide">
            مؤشرات الدوري
          </div>
          <div className="rounded-lg bg-[#050706] border border-white/[0.08] divide-y divide-white/[0.06] text-[11px]">
            <div className="px-3 py-2 flex items-center justify-between">
              <span className="text-[#a1a8b0]">الأندية النشطة</span>
              <span className="font-black text-white tabular-nums">{leagueClubsCount}</span>
            </div>
            <div className="px-3 py-2 flex items-center justify-between">
              <span className="text-[#a1a8b0]">قوائم الأندية</span>
              <span className="font-black text-[#94CB25] tabular-nums">
                {clubPlayersCount} / {leagueClubsCount * 20}
              </span>
            </div>
            <div className="px-3 py-2 flex items-center justify-between">
              <span className="text-[#a1a8b0]">انتقالات متاحة</span>
              <span className="font-black text-white tabular-nums">{freeAgentsCount}</span>
            </div>
            <div className="px-3 py-2 flex items-center justify-between">
              <span className="text-[#a1a8b0]">الأخبار المنشورة</span>
              <span className="font-black text-white tabular-nums">{news.length}</span>
            </div>
          </div>
        </div>
      </div>

      {/* System Status & Operator Footer */}
      <div className="p-3 border-t border-white/[0.08] space-y-2.5 bg-[#060807] shrink-0">
        <div className="rounded-lg bg-[#0a0d0b] border border-white/[0.07] p-2.5 space-y-2 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#d1d5db]">
              <Database className="w-3.5 h-3.5 text-[#94CB25]" />
              <span>{supabaseReady ? 'Supabase متصل' : 'وضع المعاينة'}</span>
            </span>
            <span
              className={`w-2 h-2 rounded-full ${
                supabaseReady ? 'bg-[#94CB25]' : 'bg-amber-400'
              }`}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] text-[#6c737c]">
            <span>الكاش والسرعة</span>
            <span className={redisReady ? 'text-[#94CB25] font-bold' : ''}>
              {redisReady ? 'Redis Active' : 'Edge Cache'}
            </span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePurgeCache()}
            className="w-full h-7 rounded-md bg-white/[0.05] hover:bg-[#94CB25]/15 hover:text-[#94CB25] border border-white/[0.08] font-bold text-[10.5px] flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>مزامنة فورية للتطبيق</span>
          </button>
        </div>

        {adminSession ? (
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <div className="text-xs font-black text-white truncate">{adminSession.fullName}</div>
              <div className="text-[10px] text-[#6c737c] truncate" dir="ltr">
                {adminSession.email}
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
              className="w-8 h-8 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            className="w-full h-9 rounded-lg bg-[#94CB25] text-black text-xs font-black flex items-center justify-center"
          >
            تسجيل الدخول
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#050706] text-white flex overflow-x-clip">
      {/* Desktop Fixed Right RTL Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-l border-white/[0.08] bg-[#080b09] sticky top-0 h-screen">
        {renderSidebarInner()}
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileNavOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[82vw] h-full bg-[#080b09] border-l border-white/[0.1] shadow-2xl">
            {renderSidebarInner(() => setMobileNavOpen(false))}
          </aside>
        </div>
      ) : null}

      {/* Main Workspace Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Compact Workspace Bar */}
        <header className="h-14 sticky top-0 z-30 bg-[#080b09]/92 backdrop-blur-md border-b border-white/[0.08] px-4 lg:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="فتح قائمة النظام"
              className="lg:hidden w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-white cursor-pointer shrink-0"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="hidden sm:inline text-[#6c737c] font-bold">نظام FOOT7</span>
              <span className="hidden sm:inline text-white/20">/</span>
              <span className="font-black text-white truncate flex items-center gap-1.5">
                <span className="text-[#94CB25]">{activeMeta.icon}</span>
                <span>{activeMeta.label}</span>
              </span>
              <span className="hidden md:inline text-[11px] text-[#6c737c] truncate">
                — {activeMeta.subtitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePurgeCache()}
              className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] font-bold text-[#d1d5db] cursor-pointer transition"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-[#94CB25]" />
              <span>مزامنة التطبيق</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePurgeCache()}
              aria-label="مزامنة التطبيق"
              title="مزامنة التطبيق"
              className="sm:hidden w-8 h-8 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-center transition cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-[#94CB25]" />
            </button>

            <button
              type="button"
              onClick={handleRefreshData}
              aria-label="تحديث البيانات"
              title="تحديث البيانات"
              className="w-8 h-8 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] flex items-center justify-center transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#94CB25]" />
            </button>

            {adminSession ? (
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="تسجيل الخروج"
                className="lg:hidden inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-[11px] font-bold text-red-400 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>خروج</span>
              </button>
            ) : null}
          </div>
        </header>

        {/* Workspace Canvas */}
        <main className="flex-1 w-full max-w-[1400px] mx-auto p-3 pb-24 sm:p-4 sm:pb-24 lg:p-6 lg:pb-6 space-y-4">
          {toast ? (
            <div className="rounded-lg bg-[#94CB25]/12 border border-[#94CB25]/35 text-[#94CB25] px-3.5 py-2 text-xs font-extrabold flex items-center justify-between gap-2">
              <span>{toast}</span>
              <button
                type="button"
                onClick={() => setToast('')}
                className="text-[#94CB25]/70 hover:text-[#94CB25] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : null}

          {/* Module 1: الرئيسية — الأخبار فقط */}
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

          {/* Module 2: الأندية والقوائم */}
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

          {/* Module 3: سوق الانتقالات */}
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

          {/* Module 4: الجدول والترتيب */}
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

        {/* Persistent Thumb-Friendly Mobile Bottom Navigation */}
        <nav
          aria-label="التنقل السفلي للهاتف"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-[#080b09]/95 backdrop-blur-md border-t border-white/[0.1] grid grid-cols-4 px-1"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={`bnav-${tab.key}`}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`relative flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                  isActive ? 'text-[#94CB25]' : 'text-[#a1a8b0] hover:text-white'
                }`}
              >
                {isActive ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-5 h-[2.5px] rounded-b bg-[#94CB25]"
                  />
                ) : null}
                <span className="relative">
                  {tab.icon}
                  {tab.badge !== undefined ? (
                    <span
                      className={`absolute -top-1.5 -left-3 px-1 min-w-[16px] h-3.5 rounded-full text-[9px] font-black flex items-center justify-center tabular-nums ${
                        isActive ? 'bg-[#94CB25] text-black' : 'bg-white/15 text-white'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  ) : null}
                </span>
                <span className="text-[10.5px] font-black leading-none">{tab.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
