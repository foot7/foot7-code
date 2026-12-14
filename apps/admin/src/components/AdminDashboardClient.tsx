'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createBrowserClient } from '@supabase/ssr';
import {
  Activity,
  BarChart3,
  LayoutDashboard,
  LogOut,
  Newspaper,
  Radio,
  RefreshCw,
  Shield,
  Users
} from 'lucide-react';
import type {
  Club,
  FanProfile,
  LeagueGroup,
  LeagueStats,
  MatchRecord,
  NewsArticle,
  Player
} from '@/lib/types';
import { AdminSkeleton } from './admin/AdminSkeleton';
import { ClubsTab } from './admin/ClubsTab';
import { MatchesTab } from './admin/MatchesTab';
import { FansTab, NewsTab, StatsTab } from './admin/NewsAndStatsTabs';
import { type AdminTabKey, OverviewTab } from './admin/OverviewTab';
import { PlayersTab } from './admin/PlayersTab';
import type { MutateFn } from './admin/shared';

interface AdminDashboardProps {
  initialGroups: LeagueGroup[];
  initialClubs: Club[];
  initialPlayers: Player[];
  initialMatches: MatchRecord[];
  initialNews: NewsArticle[];
  initialStats: LeagueStats;
  initialFans: FanProfile[];
  supabaseReady: boolean;
  redisReady: boolean;
  adminEmail: string | null;
}

export default function AdminDashboardClient({
  initialGroups,
  initialClubs,
  initialPlayers,
  initialMatches,
  initialNews,
  initialStats,
  initialFans,
  supabaseReady,
  redisReady,
  adminEmail
}: AdminDashboardProps) {
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();
  const [tab, setTab] = useState<AdminTabKey>('overview');
  const [groups, setGroups] = useState<LeagueGroup[]>(initialGroups);
  const [clubs, setClubs] = useState<Club[]>(initialClubs);
  const [players, setPlayers] = useState<Player[]>(initialPlayers);
  const [matches, setMatches] = useState<MatchRecord[]>(initialMatches);
  const [news, setNews] = useState<NewsArticle[]>(initialNews);
  const [stats, setStats] = useState<LeagueStats>(initialStats);
  const [toast, setToast] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep client collections synchronized whenever router.refresh() returns fresh SSR props.
  useEffect(() => setGroups(initialGroups), [initialGroups]);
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
    payload?: unknown
  ): Promise<T | null> => {
    setBusy(true);
    try {
      const res = await fetch(url, {
        method,
        headers: payload ? { 'Content-Type': 'application/json' } : undefined,
        body: payload ? JSON.stringify(payload) : undefined
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401) {
          notify('انتهت جلسة المشرف — جاري تحويلك لصفحة تسجيل الدخول...');
          setTimeout(() => {
            window.location.href = '/login';
          }, 800);
          return null;
        }
        notify(
          typeof json.error === 'string'
            ? json.error
            : 'تعذر تنفيذ العملية — تأكد من البيانات وصلاحية المشرف'
        );
        return null;
      }
      return json as T;
    } catch {
      notify('خطأ في الاتصال بالخادم');
      return null;
    } finally {
      setBusy(false);
    }
  };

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
      setClubs(out.clubs);
      notify(
        out.mode === 'from_matches'
          ? `تم احتساب جدول الترتيب من ${out.finishedMatchesCount ?? 0} مباراة منتهية وتفريغ الكاش`
          : 'تمت إعادة حساب ترتيب الأندية تلقائياً وتفريغ الكاش'
      );
    }
  }

  async function handlePurgeCache() {
    const out = await apiMutate<{ purged: boolean }>('/api/admin/cache/purge', 'POST');
    if (out?.purged) {
      notify('تم تفريغ كل كاش الـ Edge و Upstash Redis بنجاح');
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

  async function handleSignOut() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (url && anon) {
      const supabase = createBrowserClient(url, anon);
      await supabase.auth.signOut();
    }
    window.location.href = '/login';
  }

  if (isRefreshing) {
    return <AdminSkeleton />;
  }

  const liveCount = matches.filter((m) => m.status === 'live').length;
  const navItems: {
    key: AdminTabKey;
    label: string;
    badge?: string | number;
    icon: React.ReactNode;
  }[] = [
    { key: 'overview', label: 'مركز القيادة', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      key: 'matches',
      label: 'المباريات المباشرة',
      badge: liveCount > 0 ? `${liveCount} مباشر` : matches.length,
      icon: <Radio className="w-4 h-4" />
    },
    {
      key: 'clubs',
      label: 'الأندية والترتيب',
      badge: clubs.length,
      icon: <Shield className="w-4 h-4" />
    },
    {
      key: 'players',
      label: 'اللاعبون والهدافون',
      badge: players.length,
      icon: <Users className="w-4 h-4" />
    },
    { key: 'news', label: 'الأخبار والتغطية', badge: news.length, icon: <Newspaper className="w-4 h-4" /> },
    { key: 'stats', label: 'إعدادات الدوري والإحصائيات', icon: <BarChart3 className="w-4 h-4" /> },
    { key: 'fans', label: 'المشجعون المسجلون', badge: initialFans.length, icon: <Activity className="w-4 h-4" /> }
  ];

  const clubNameById = new Map(clubs.map((c) => [c.id, c.name_ar]));

  return (
    <div className="min-h-screen bg-black text-white flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-68 bg-[#0b0d0b] border-b lg:border-b-0 lg:border-l border-white/10 p-4 flex flex-col gap-5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="space-y-1">
            <img
              src="/logo-dark-mark.png"
              alt="FOOT7 Control"
              className="h-6 w-auto object-contain"
            />
            <p className="text-[11px] text-[#6c737c]">لوحة إدارة الدوري والبث المباشر</p>
          </div>
          {!adminEmail ? (
            <Link
              href="/login"
              className="text-xs font-extrabold bg-[#94CB25] text-black px-3 py-1.5 rounded-lg"
            >
              دخول
            </Link>
          ) : (
            <span className="text-[10px] font-bold text-[#94CB25] bg-[#94CB25]/15 px-2.5 py-1 rounded-full">
              مشرف متصل
            </span>
          )}
        </div>

        <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1">
          {navItems.map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition ${
                  active
                    ? 'bg-[#94CB25] text-black'
                    : 'text-[#a1a8b0] hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined ? (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      active ? 'bg-black/20 text-black' : 'bg-white/10 text-[#a1a8b0]'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* System Architecture Telemetry Card & Controls */}
        <div className="mt-auto space-y-2.5">
          <div className="rounded-xl bg-black border border-white/10 p-3 space-y-2 text-[11px]">
            <div className="font-extrabold text-[#94CB25]">حالة بنية الـ 100K RPM</div>
            <div className="flex justify-between text-[#a1a8b0]">
              <span>Supabase DB</span>
              <span className={supabaseReady ? 'text-[#22c55e] font-bold' : 'text-amber-400 font-bold'}>
                {supabaseReady ? 'متصل' : 'وضع المعاينة'}
              </span>
            </div>
            <div className="flex justify-between text-[#a1a8b0]">
              <span>Upstash Redis</span>
              <span className={redisReady ? 'text-[#22c55e] font-bold' : 'text-amber-400 font-bold'}>
                {redisReady ? 'مفعّل' : 'ذاكرة محلية'}
              </span>
            </div>
            {adminEmail ? (
              <div className="pt-1 border-t border-white/10 text-[10px] text-[#6c737c] truncate" dir="ltr">
                {adminEmail}
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleRefreshData}
              className="flex items-center justify-center gap-1.5 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#94CB25]" />
              <span>تحديث</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center justify-center gap-1.5 h-9 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-[11px] font-bold text-red-400"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 lg:p-7 max-w-6xl w-full space-y-5">
        {/* Top Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4">
            <div className="text-[11px] text-[#a1a8b0] font-bold">الفرق في الدوري</div>
            <div className="text-2xl font-black mt-1">
              {clubs.filter((c) => c.is_active !== false).length}{' '}
              <span className="text-xs text-[#94CB25]">
                {clubs.some((c) => c.is_active === false)
                  ? `(+${clubs.filter((c) => c.is_active === false).length} منسحب)`
                  : 'فريق نشط'}
              </span>
            </div>
          </div>
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4">
            <div className="text-[11px] text-[#a1a8b0] font-bold">اللاعبون المسجلون</div>
            <div className="text-2xl font-black mt-1">{players.length}</div>
          </div>
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4">
            <div className="text-[11px] text-[#a1a8b0] font-bold">المباريات</div>
            <div className="text-2xl font-black mt-1 text-[#94CB25]">
              {matches.length}{' '}
              {liveCount > 0 ? <span className="text-xs text-red-400">({liveCount} مباشر)</span> : null}
            </div>
          </div>
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4">
            <div className="text-[11px] text-[#a1a8b0] font-bold">المشجعون المسجلون</div>
            <div className="text-2xl font-black mt-1">{initialFans.length}</div>
          </div>
        </div>

        {toast ? (
          <div className="rounded-xl bg-[#94CB25]/15 border border-[#94CB25]/45 px-4 py-2.5 text-xs font-extrabold text-[#94CB25]">
            {toast}
          </div>
        ) : null}

        {tab === 'overview' ? (
          <OverviewTab
            clubs={clubs}
            players={players}
            matches={matches}
            news={news}
            fans={initialFans}
            stats={stats}
            clubNameById={clubNameById}
            busy={busy}
            onSwitchTab={setTab}
            onRecalculateRanks={handleRecalculateRanks}
            onPurgeCache={handlePurgeCache}
          />
        ) : null}

        {tab === 'matches' ? (
          <MatchesTab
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
          />
        ) : null}

        {tab === 'clubs' ? (
          <ClubsTab
            clubs={clubs}
            setClubs={setClubs}
            players={players}
            setPlayers={setPlayers}
            busy={busy}
            apiMutate={apiMutate}
            notify={notify}
            onRecalculateRanks={handleRecalculateRanks}
            onClubDeleted={handleClubDeleted}
          />
        ) : null}

        {tab === 'players' ? (
          <PlayersTab
            players={players}
            setPlayers={setPlayers}
            clubs={clubs}
            clubNameById={clubNameById}
            busy={busy}
            apiMutate={apiMutate}
            notify={notify}
          />
        ) : null}

        {tab === 'news' ? (
          <NewsTab
            news={news}
            setNews={setNews}
            clubs={clubs}
            busy={busy}
            apiMutate={apiMutate}
            notify={notify}
          />
        ) : null}

        {tab === 'stats' ? (
          <StatsTab
            stats={stats}
            setStats={setStats}
            groups={groups}
            setGroups={setGroups}
            clubs={clubs}
            matches={matches}
            busy={busy}
            apiMutate={apiMutate}
            notify={notify}
            onPurgeCache={handlePurgeCache}
          />
        ) : null}

        {tab === 'fans' ? <FansTab fans={initialFans} clubNameById={clubNameById} /> : null}
      </main>
    </div>
  );
}
