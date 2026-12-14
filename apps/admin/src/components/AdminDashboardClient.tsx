'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Newspaper,
  Radio,
  RefreshCw,
  Settings,
  Shield,
  UserCheck,
  UserCog,
  Users,
  X
} from 'lucide-react';
import {
  ADMIN_ROLE_META,
  canAccessAdminSection,
  type AdminRole,
  type AdminSectionKey
} from '@/lib/roles';
import type {
  Club,
  FanProfile,
  LeagueGroup,
  LeagueStats,
  MatchRecord,
  NewsArticle,
  Player,
  StaffMember
} from '@/lib/types';
import { AccountSettingsTab, type AccountSubPage } from './admin/AccountSettingsTab';
import { AdminSkeleton } from './admin/AdminSkeleton';
import type { ClubEditorSection } from './admin/ClubEditorView';
import { ClubsTab, type ClubNavTarget, type ClubsSubPage } from './admin/ClubsTab';
import { MatchesTab, type MatchesSubPage } from './admin/MatchesTab';
import { FansTab, NewsTab } from './admin/NewsAndStatsTabs';
import { OverviewTab, type OverviewSubPage } from './admin/OverviewTab';
import {
  PlayersTab,
  type PlayerNavTarget,
  type PlayersSubPage
} from './admin/PlayersTab';
import type { MutateFn } from './admin/shared';
import { StaffManagementTab, type StaffSubPage } from './admin/StaffManagementTab';

interface AdminSessionProp {
  userId: string;
  email: string;
  role: AdminRole;
  fullName: string;
  jobTitle: string;
}

interface AdminDashboardProps {
  initialGroups: LeagueGroup[];
  initialClubs: Club[];
  initialPlayers: Player[];
  initialMatches: MatchRecord[];
  initialNews: NewsArticle[];
  initialStats: LeagueStats;
  initialFans: FanProfile[];
  initialStaff?: StaffMember[];
  supabaseReady: boolean;
  redisReady: boolean;
  adminSession: AdminSessionProp | null;
}

interface NavSubItem {
  key: string;
  label: string;
}

interface NavSectionItem {
  key: AdminSectionKey;
  label: string;
  badge?: string | number;
  icon: React.ReactNode;
  subPages: NavSubItem[];
}

export default function AdminDashboardClient({
  initialGroups,
  initialClubs,
  initialPlayers,
  initialMatches,
  initialNews,
  initialStats,
  initialFans,
  initialStaff = [],
  supabaseReady,
  redisReady,
  adminSession
}: AdminDashboardProps) {
  const router = useRouter();
  const [isRefreshing, startTransition] = useTransition();

  const currentRole: AdminRole = adminSession?.role ?? 'super_admin';
  const [profile, setProfile] = useState<AdminSessionProp | null>(adminSession);

  const [section, setSection] = useState<AdminSectionKey>('overview');
  const [expandedSections, setExpandedSections] = useState<Record<AdminSectionKey, boolean>>({
    overview: true,
    news: false,
    players: true,
    clubs: true,
    matches: false,
    fans: false,
    account: false,
    staff: true
  });

  // Per-section active sub-pages
  const [overviewSub, setOverviewSub] = useState<OverviewSubPage>('pulse');
  const [newsSub, setNewsSub] = useState<'list' | 'create'>('list');
  const [playersSub, setPlayersSub] = useState<PlayersSubPage>('list');
  const [clubsSub, setClubsSub] = useState<ClubsSubPage>('standings');
  const [matchesSub, setMatchesSub] = useState<MatchesSubPage>('live_all');
  const [fansSub, setFansSub] = useState<'accounts' | 'insights'>('accounts');
  const [accountSub, setAccountSub] = useState<AccountSubPage>('profile');
  const [staffSub, setStaffSub] = useState<StaffSubPage>('directory');

  // Synchronized collections
  const [groups, setGroups] = useState<LeagueGroup[]>(initialGroups);
  const [clubs, setClubs] = useState<Club[]>(initialClubs);
  const [players, setPlayers] = useState<Player[]>(initialPlayers);
  const [matches, setMatches] = useState<MatchRecord[]>(initialMatches);
  const [news, setNews] = useState<NewsArticle[]>(initialNews);
  const [stats, setStats] = useState<LeagueStats>(initialStats);
  const [fans, setFans] = useState<FanProfile[]>(initialFans);
  const [staff, setStaff] = useState<StaffMember[]>(initialStaff);

  const [toast, setToast] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [clubNavTarget, setClubNavTarget] = useState<ClubNavTarget | null>(null);
  const [playerNavTarget, setPlayerNavTarget] = useState<PlayerNavTarget | null>(null);
  const [matchNavTarget, setMatchNavTarget] = useState<{ matchId: string; ts: number } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setGroups(initialGroups), [initialGroups]);
  useEffect(() => setClubs(initialClubs), [initialClubs]);
  useEffect(() => setPlayers(initialPlayers), [initialPlayers]);
  useEffect(() => setMatches(initialMatches), [initialMatches]);
  useEffect(() => setNews(initialNews), [initialNews]);
  useEffect(() => setStats(initialStats), [initialStats]);
  useEffect(() => setFans(initialFans), [initialFans]);
  useEffect(() => setStaff(initialStaff), [initialStaff]);
  useEffect(() => setProfile(adminSession), [adminSession]);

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

  function handleClubSynced(savedClub: Club, isEdit: boolean) {
    if (isEdit) {
      setClubs((prev) => prev.map((c) => (c.id === savedClub.id ? savedClub : c)));
      setPlayers((prev) =>
        prev.map((p) =>
          p.club_id === savedClub.id ? { ...p, club_name: savedClub.name_ar } : p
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

  function openSection(nextSection: AdminSectionKey, explicitSub?: string) {
    if (!canAccessAdminSection(currentRole, nextSection)) {
      notify('ليس لديك صلاحية الوصول لهذا القسم');
      return;
    }
    setSection(nextSection);
    setExpandedSections((prev) => ({ ...prev, [nextSection]: true }));

    if (explicitSub) {
      if (nextSection === 'overview') setOverviewSub(explicitSub as OverviewSubPage);
      if (nextSection === 'news') setNewsSub(explicitSub as 'list' | 'create');
      if (nextSection === 'players') setPlayersSub(explicitSub as PlayersSubPage);
      if (nextSection === 'clubs') setClubsSub(explicitSub as ClubsSubPage);
      if (nextSection === 'matches') setMatchesSub(explicitSub as MatchesSubPage);
      if (nextSection === 'fans') setFansSub(explicitSub as 'accounts' | 'insights');
      if (nextSection === 'account') setAccountSub(explicitSub as AccountSubPage);
      if (nextSection === 'staff') setStaffSub(explicitSub as StaffSubPage);
    }
  }

  function navigateToClub(clubId: string | 'new', clubSection: ClubEditorSection = 'info') {
    if (!canAccessAdminSection(currentRole, 'clubs')) return;
    setClubNavTarget({ clubId, section: clubSection, ts: Date.now() });
    setClubsSub('editor');
    openSection('clubs', 'editor');
  }

  function navigateToPlayer(opts: Omit<PlayerNavTarget, 'ts'>) {
    if (!canAccessAdminSection(currentRole, 'players')) return;
    setPlayerNavTarget({ ...opts, ts: Date.now() });
    const targetSub: PlayersSubPage = opts.mode === 'view' ? 'list' : 'editor';
    setPlayersSub(targetSub);
    openSection('players', targetSub);
  }

  function navigateToMatch(matchId: string) {
    if (!canAccessAdminSection(currentRole, 'matches')) return;
    setMatchNavTarget({ matchId, ts: Date.now() });
    setMatchesSub('live_all');
    openSection('matches', 'live_all');
  }

  async function handleSignOut() {
    await fetch('/api/admin/session', { method: 'DELETE' }).catch(() => {});
    window.location.href = '/login';
  }

  if (isRefreshing) {
    return <AdminSkeleton />;
  }

  const liveCount = matches.filter((m) => m.status === 'live').length;
  const withdrawnClubsCount = clubs.filter((c) => c.is_active === false).length;
  const activeClubsCount = clubs.length - withdrawnClubsCount;
  const transferCount = players.reduce((acc, p) => acc + (p.previous_clubs?.length ?? 0), 0);

  const allNavSections: NavSectionItem[] = [
    {
      key: 'overview',
      label: 'الرئيسية والأرقام',
      icon: <LayoutDashboard className="w-4 h-4" />,
      subPages: [
        { key: 'pulse', label: 'تطورات الدوري والأرقام' },
        ...(canAccessAdminSection(currentRole, 'matches') ||
        canAccessAdminSection(currentRole, 'fans')
          ? [{ key: 'league_stats', label: 'إحصائيات الدوري العامة' }]
          : [])
      ]
    },
    {
      key: 'news',
      label: 'إدارة الأخبار',
      badge: news.length,
      icon: <Newspaper className="w-4 h-4" />,
      subPages: [
        { key: 'list', label: 'الأخبار المنشورة' },
        { key: 'create', label: 'نشر خبر جديد' }
      ]
    },
    {
      key: 'players',
      label: 'إدارة اللاعبين',
      badge: players.length,
      icon: <Users className="w-4 h-4" />,
      subPages: [
        { key: 'list', label: 'قائمة اللاعبين' },
        { key: 'editor', label: 'إضافة / تعديل لاعب' },
        { key: 'transfers', label: `الانتقالات (${transferCount})` },
        { key: 'leaders', label: 'الهدافون والتقييمات' }
      ]
    },
    {
      key: 'clubs',
      label: 'إدارة الأندية',
      badge: activeClubsCount,
      icon: <Shield className="w-4 h-4" />,
      subPages: [
        { key: 'standings', label: 'الأندية والترتيب' },
        { key: 'editor', label: 'إضافة / تعديل نادٍ' },
        { key: 'archived', label: `الأندية المنسحبة (${withdrawnClubsCount})` }
      ]
    },
    {
      key: 'matches',
      label: 'إدارة المباريات',
      badge: liveCount > 0 ? `${liveCount} مباشر` : matches.length,
      icon: <Radio className="w-4 h-4" />,
      subPages: [
        { key: 'live_all', label: 'المباريات والبث المباشر' },
        { key: 'schedule', label: 'جدولة وإنشاء المباريات' },
        { key: 'archive', label: 'المباريات المنتهية والمؤجلة' }
      ]
    },
    {
      key: 'fans',
      label: 'إدارة المشجعين',
      badge: fans.length,
      icon: <UserCheck className="w-4 h-4" />,
      subPages: [
        { key: 'accounts', label: 'حسابات المشجعين' },
        { key: 'insights', label: 'إحصائيات الحسابات' }
      ]
    },
    {
      key: 'account',
      label: 'إعدادات الحساب',
      icon: <Settings className="w-4 h-4" />,
      subPages: [
        { key: 'profile', label: 'بيانات الحساب وكلمة المرور' },
        ...(currentRole === 'super_admin' || currentRole === 'admin'
          ? [{ key: 'system', label: 'هوية الدوري والكاش' }]
          : [])
      ]
    },
    {
      key: 'staff',
      label: 'إدارة الموظفين',
      badge: staff.length,
      icon: <UserCog className="w-4 h-4" />,
      subPages: [
        { key: 'directory', label: 'الحسابات الإدارية' },
        { key: 'roles', label: 'الأدوار والصلاحيات' }
      ]
    }
  ];

  const visibleNavSections = allNavSections.filter((s) =>
    canAccessAdminSection(currentRole, s.key)
  );

  const activeSubKeyMap: Record<AdminSectionKey, string> = {
    overview: overviewSub,
    news: newsSub,
    players: playersSub,
    clubs: clubsSub,
    matches: matchesSub,
    fans: fansSub,
    account: accountSub,
    staff: staffSub
  };

  const activeSectionMeta =
    visibleNavSections.find((s) => s.key === section) ?? visibleNavSections[0];
  const activeSubPageKey = activeSubKeyMap[activeSectionMeta.key];
  const roleMeta = ADMIN_ROLE_META[currentRole];
  const clubNameById = useMemo(() => new Map(clubs.map((c) => [c.id, c.name_ar])), [clubs]);

  function renderNavTree(onNavigateDone?: () => void) {
    return (
      <div className="space-y-1">
        {visibleNavSections.map((item) => {
          const isSectionActive = section === item.key;
          const isExpanded = expandedSections[item.key] || isSectionActive;
          const currentSub = activeSubKeyMap[item.key];

          return (
            <div key={item.key} className="space-y-0.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    openSection(item.key);
                    if (item.subPages.length <= 1) onNavigateDone?.();
                  }}
                  className={`flex-1 flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition cursor-pointer ${
                    isSectionActive
                      ? 'bg-[#94CB25] text-black'
                      : 'text-[#d1d5db] hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined ? (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                        isSectionActive ? 'bg-black/20 text-black' : 'bg-white/10 text-[#a1a8b0]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>

                {item.subPages.length > 0 ? (
                  <button
                    type="button"
                    aria-label={`فتح أو طي ${item.label}`}
                    onClick={() =>
                      setExpandedSections((prev) => ({ ...prev, [item.key]: !isExpanded }))
                    }
                    className={`w-7 h-9 rounded-lg flex items-center justify-center transition cursor-pointer ${
                      isSectionActive
                        ? 'text-[#94CB25] hover:bg-white/10'
                        : 'text-[#6c737c] hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                ) : null}
              </div>

              {isExpanded && item.subPages.length > 0 ? (
                <div className="mr-4 pr-3 border-r border-white/10 space-y-0.5 py-0.5">
                  {item.subPages.map((sub) => {
                    const isSubActive = isSectionActive && currentSub === sub.key;
                    return (
                      <button
                        key={`${item.key}-${sub.key}`}
                        type="button"
                        onClick={() => {
                          openSection(item.key, sub.key);
                          onNavigateDone?.();
                        }}
                        className={`w-full text-right px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center justify-between ${
                          isSubActive
                            ? 'bg-[#94CB25]/15 text-[#94CB25] font-black'
                            : 'text-[#a1a8b0] hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        <span className="truncate">{sub.label}</span>
                        {isSubActive ? (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#94CB25] shrink-0" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    );
  }

  function renderSystemFooter() {
    return (
      <div className="mt-auto space-y-2.5 pt-3 border-t border-white/10">
        {profile ? (
          <button
            type="button"
            onClick={() => {
              openSection('account', 'profile');
              setMobileMenuOpen(false);
            }}
            className="w-full text-right rounded-xl bg-black border border-white/10 hover:border-[#94CB25]/40 p-3 space-y-1.5 transition cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-white truncate">{profile.fullName}</span>
              <span className={`px-2 py-0.5 rounded-full border text-[9.5px] font-black ${roleMeta.badgeCls}`}>
                {roleMeta.shortLabel}
              </span>
            </div>
            <div className="text-[10px] text-[#6c737c] truncate" dir="ltr">
              {profile.email}
            </div>
          </button>
        ) : null}

        <div className="rounded-xl bg-black border border-white/10 p-3 space-y-1.5 text-[11px]">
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
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleRefreshData}
            className="flex items-center justify-center gap-1.5 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#94CB25]" />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex items-center justify-center gap-1.5 h-9 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-[11px] font-bold text-red-400 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>خروج</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col lg:flex-row overflow-x-clip">
      {/* Mobile & Tablet Sticky Topbar */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#0b0d0b]/95 backdrop-blur-md border-b border-white/10 px-3.5 py-2.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="فتح القائمة"
              className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4 text-white" />
            </button>
            <img
              src="/logo-dark-mark.png"
              alt="FOOT7 Control"
              className="h-5 w-auto object-contain shrink-0"
            />
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!profile ? (
              <Link
                href="/login"
                className="text-[11px] font-extrabold bg-[#94CB25] text-black px-2.5 py-1.5 rounded-lg"
              >
                دخول
              </Link>
            ) : (
              <span className={`text-[10px] font-black border px-2.5 py-1 rounded-full ${roleMeta.badgeCls}`}>
                {roleMeta.shortLabel}
              </span>
            )}
            <button
              type="button"
              onClick={handleRefreshData}
              aria-label="تحديث البيانات"
              className="w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#94CB25]" />
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              aria-label="تسجيل الخروج"
              className="w-8 h-8 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 flex items-center justify-center text-red-400 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Mobile Quick Main Sections Strip */}
        <nav className="flex items-center gap-1.5 overflow-x-auto pb-0.5" aria-label="أقسام لوحة التحكم">
          {visibleNavSections.map((item) => {
            const active = section === item.key;
            return (
              <button
                key={`mob-tab-${item.key}`}
                type="button"
                onClick={() => openSection(item.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-extrabold whitespace-nowrap shrink-0 transition cursor-pointer ${
                  active
                    ? 'bg-[#94CB25] text-black'
                    : 'bg-white/[0.04] text-[#a1a8b0] hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      {/* Mobile Slide-Over Hierarchical Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-76 max-w-[85vw] h-full bg-[#0b0d0b] border-l border-white/15 p-4 flex flex-col gap-4 overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
              <div className="space-y-0.5">
                <img
                  src="/logo-dark-mark.png"
                  alt="FOOT7 Control"
                  className="h-5 w-auto object-contain"
                />
                <p className="text-[10px] text-[#6c737c]">هيكلة الإدارة والصلاحيات</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="إغلاق القائمة"
                className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#a1a8b0]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto">{renderNavTree(() => setMobileMenuOpen(false))}</nav>

            {renderSystemFooter()}
          </aside>
        </div>
      ) : null}

      {/* Desktop Sticky Hierarchical Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto bg-[#0b0d0b] border-l border-white/10 p-4 flex-col gap-4 shrink-0">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
          <div className="space-y-1">
            <img
              src="/logo-dark-mark.png"
              alt="FOOT7 Control"
              className="h-6 w-auto object-contain"
            />
            <p className="text-[11px] text-[#6c737c]">لوحة القيادة وإدارة المنصة</p>
          </div>
          {!profile ? (
            <Link
              href="/login"
              className="text-xs font-extrabold bg-[#94CB25] text-black px-3 py-1.5 rounded-lg"
            >
              دخول
            </Link>
          ) : (
            <span className={`text-[10px] font-black border px-2.5 py-1 rounded-full ${roleMeta.badgeCls}`}>
              {roleMeta.shortLabel}
            </span>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto">{renderNavTree()}</nav>

        {renderSystemFooter()}
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-3.5 sm:p-5 lg:p-7 max-w-6xl w-full mx-auto space-y-4">
        {/* Top Metrics Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-3 sm:p-4 min-w-0">
            <div className="text-[11px] text-[#a1a8b0] font-bold truncate">الفرق في الدوري</div>
            <div className="text-xl sm:text-2xl font-black mt-1">
              {activeClubsCount}{' '}
              <span className="text-xs text-[#94CB25]">
                {withdrawnClubsCount > 0 ? `(+${withdrawnClubsCount} منسحب)` : 'فريق نشط'}
              </span>
            </div>
          </div>
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-3 sm:p-4 min-w-0">
            <div className="text-[11px] text-[#a1a8b0] font-bold truncate">اللاعبون المسجلون</div>
            <div className="text-xl sm:text-2xl font-black mt-1">{players.length}</div>
          </div>
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-3 sm:p-4 min-w-0">
            <div className="text-[11px] text-[#a1a8b0] font-bold truncate">المباريات</div>
            <div className="text-xl sm:text-2xl font-black mt-1 text-[#94CB25]">
              {matches.length}{' '}
              {liveCount > 0 ? <span className="text-xs text-red-400">({liveCount} مباشر)</span> : null}
            </div>
          </div>
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-3 sm:p-4 min-w-0">
            <div className="text-[11px] text-[#a1a8b0] font-bold truncate">المشجعون المسجلون</div>
            <div className="text-xl sm:text-2xl font-black mt-1">{fans.length}</div>
          </div>
        </div>

        {/* Active Section Breadcrumb & Horizontal Sub-Pages Navigation */}
        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-2.5 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-black text-white">
            <span className="text-[#94CB25]">{activeSectionMeta.icon}</span>
            <span>{activeSectionMeta.label}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {activeSectionMeta.subPages.map((sub) => {
              const active = activeSubPageKey === sub.key;
              return (
                <button
                  key={`top-sub-${activeSectionMeta.key}-${sub.key}`}
                  type="button"
                  onClick={() => openSection(activeSectionMeta.key, sub.key)}
                  className={`px-3 h-8 rounded-xl text-[11px] font-extrabold transition cursor-pointer ${
                    active
                      ? 'bg-[#94CB25] text-black'
                      : 'bg-black border border-white/10 text-[#a1a8b0] hover:text-white'
                  }`}
                >
                  {sub.label}
                </button>
              );
            })}
          </div>
        </div>

        {toast ? (
          <div className="rounded-xl bg-[#94CB25]/15 border border-[#94CB25]/45 px-4 py-2.5 text-xs font-extrabold text-[#94CB25]">
            {toast}
          </div>
        ) : null}

        {section === 'overview' ? (
          <OverviewTab
            subPage={overviewSub}
            userRole={currentRole}
            clubs={clubs}
            players={players}
            matches={matches}
            news={news}
            fans={fans}
            stats={stats}
            setStats={setStats}
            groups={groups}
            setGroups={setGroups}
            clubNameById={clubNameById}
            busy={busy}
            apiMutate={apiMutate}
            notify={notify}
            onSwitchTab={(target) => openSection(target)}
            onRecalculateRanks={handleRecalculateRanks}
            onPurgeCache={handlePurgeCache}
            onCreateClub={() => navigateToClub('new')}
            onCreatePlayer={() => navigateToPlayer({ mode: 'create' })}
            onOpenClub={(clubId) => navigateToClub(clubId, 'info')}
            onOpenPlayer={(playerId) => navigateToPlayer({ mode: 'view', playerId })}
          />
        ) : null}

        {section === 'news' ? (
          <NewsTab
            subPage={newsSub}
            onSubPageChange={setNewsSub}
            news={news}
            setNews={setNews}
            clubs={clubs}
            busy={busy}
            apiMutate={apiMutate}
            notify={notify}
          />
        ) : null}

        {section === 'players' ? (
          <PlayersTab
            subPage={playersSub}
            onSubPageChange={setPlayersSub}
            players={players}
            setPlayers={setPlayers}
            clubs={clubs}
            clubNameById={clubNameById}
            busy={busy}
            apiMutate={apiMutate}
            notify={notify}
            externalPlayerTarget={playerNavTarget}
            onClubCreated={(club) => handleClubSynced(club, false)}
            onOpenClub={(clubId) => navigateToClub(clubId, 'info')}
            onReturnToClub={(clubId) => navigateToClub(clubId, 'players')}
          />
        ) : null}

        {section === 'clubs' ? (
          <ClubsTab
            subPage={clubsSub}
            onSubPageChange={setClubsSub}
            clubs={clubs}
            setClubs={setClubs}
            players={players}
            setPlayers={setPlayers}
            matches={matches}
            busy={busy}
            apiMutate={apiMutate}
            notify={notify}
            onRecalculateRanks={handleRecalculateRanks}
            onClubSynced={handleClubSynced}
            onClubDeleted={handleClubDeleted}
            externalClubTarget={clubNavTarget}
            onOpenPlayerEditor={({ mode, player, clubId }) =>
              navigateToPlayer({
                mode,
                playerId: player?.id,
                clubId,
                returnToClubId: clubId
              })
            }
            onOpenMatch={(matchId) => navigateToMatch(matchId)}
          />
        ) : null}

        {section === 'matches' ? (
          <MatchesTab
            subPage={matchesSub}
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
            externalMatchTarget={matchNavTarget}
          />
        ) : null}

        {section === 'fans' ? (
          <FansTab
            subPage={fansSub}
            fans={fans}
            setFans={setFans}
            clubNameById={clubNameById}
            busy={busy}
            apiMutate={apiMutate}
            notify={notify}
          />
        ) : null}

        {section === 'account' ? (
          <AccountSettingsTab
            subPage={accountSub}
            adminProfile={profile}
            onProfileUpdated={({ fullName, jobTitle }) =>
              setProfile((prev) => (prev ? { ...prev, fullName, jobTitle } : prev))
            }
            groups={groups}
            setGroups={setGroups}
            supabaseReady={supabaseReady}
            redisReady={redisReady}
            busy={busy}
            apiMutate={apiMutate}
            notify={notify}
            onPurgeCache={handlePurgeCache}
            onSignOut={handleSignOut}
          />
        ) : null}

        {section === 'staff' && currentRole === 'super_admin' ? (
          <StaffManagementTab
            subPage={staffSub}
            staff={staff}
            setStaff={setStaff}
            currentUserId={profile?.userId ?? ''}
            busy={busy}
            apiMutate={apiMutate}
            notify={notify}
          />
        ) : null}
      </main>
    </div>
  );
}
