'use client';

import {
  Activity,
  BarChart3,
  Flame,
  Plus,
  Radio,
  RefreshCw,
  Shield,
  Sparkles,
  TrendingUp,
  Trophy,
  UserPlus,
  Users,
  Zap
} from 'lucide-react';
import { canAccessAdminSection, type AdminRole, type AdminSectionKey } from '@/lib/roles';
import type {
  Club,
  FanProfile,
  LeagueGroup,
  LeagueStats,
  MatchRecord,
  NewsArticle,
  Player
} from '@/lib/types';
import { StatsTab } from './NewsAndStatsTabs';
import type { MutateFn } from './shared';

export type AdminTabKey = AdminSectionKey;
export type OverviewSubPage = 'pulse' | 'league_stats';

export function OverviewTab({
  subPage = 'pulse',
  userRole = 'super_admin',
  clubs,
  players,
  matches,
  news,
  fans,
  stats,
  setStats,
  groups,
  setGroups,
  clubNameById,
  busy,
  apiMutate,
  notify,
  onSwitchTab,
  onRecalculateRanks,
  onPurgeCache,
  onCreateClub,
  onCreatePlayer,
  onOpenClub,
  onOpenPlayer
}: {
  subPage?: OverviewSubPage;
  userRole?: AdminRole;
  clubs: Club[];
  players: Player[];
  matches: MatchRecord[];
  news: NewsArticle[];
  fans: FanProfile[];
  stats: LeagueStats;
  setStats?: React.Dispatch<React.SetStateAction<LeagueStats>>;
  groups?: LeagueGroup[];
  setGroups?: React.Dispatch<React.SetStateAction<LeagueGroup[]>>;
  clubNameById: Map<string, string>;
  busy: boolean;
  apiMutate?: MutateFn;
  notify?: (msg: string) => void;
  onSwitchTab: (tab: AdminSectionKey) => void;
  onRecalculateRanks: () => void;
  onPurgeCache: () => void;
  onCreateClub?: () => void;
  onCreatePlayer?: () => void;
  onOpenClub?: (clubId: string) => void;
  onOpenPlayer?: (playerId: string) => void;
}) {
  if (subPage === 'league_stats' && setStats && groups && setGroups && apiMutate && notify) {
    return (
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
        onPurgeCache={onPurgeCache}
      />
    );
  }

  const liveMatches = matches.filter((m) => m.status === 'live');
  const finishedMatches = matches.filter((m) => m.status === 'finished');
  const upcomingMatches = matches.filter((m) => m.status === 'upcoming');
  const activeClubs = clubs.filter((c) => c.is_active !== false);
  const topClubs = [...activeClubs]
    .sort((a, b) => a.rank_order - b.rank_order)
    .slice(0, 5);
  const topScorers = [...players].sort((a, b) => b.goals - a.goals).slice(0, 5);

  const matchProgressPct =
    matches.length > 0 ? Math.round((finishedMatches.length / matches.length) * 100) : 0;
  const avgPlayersPerClub =
    activeClubs.length > 0 ? (players.length / activeClubs.length).toFixed(1) : '0';
  const transfersRecorded = players.reduce(
    (sum, p) => sum + (p.previous_clubs?.length ?? 0),
    0
  );

  const canManageMatches = canAccessAdminSection(userRole, 'matches');
  const canManageClubs = canAccessAdminSection(userRole, 'clubs');
  const canManagePlayers = canAccessAdminSection(userRole, 'players');

  return (
    <section className="space-y-5">
      {/* KPI Development Metrics Band */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#a1a8b0] font-bold">
            <span>نسبة حسم الدوري</span>
            <TrendingUp className="w-4 h-4 text-[#94CB25]" />
          </div>
          <div className="text-2xl font-black text-white tabular-nums">
            {matchProgressPct}%
            <span className="text-[11px] font-bold text-[#94CB25] mr-1.5">
              ({finishedMatches.length}/{matches.length})
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#94CB25]"
              style={{ width: `${matchProgressPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#a1a8b0] font-bold">
            <span>قوام الفرق والانتقالات</span>
            <Users className="w-4 h-4 text-[#94CB25]" />
          </div>
          <div className="text-2xl font-black text-white tabular-nums">
            {avgPlayersPerClub}
            <span className="text-[11px] text-[#a1a8b0] font-bold mr-1">لاعب/فريق</span>
          </div>
          <div className="text-[11px] text-[#94CB25] font-bold">
            {transfersRecorded} انتقال موثّق • {players.length} لاعب
          </div>
        </div>

        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#a1a8b0] font-bold">
            <span>الإنتاج الهجومي</span>
            <BarChart3 className="w-4 h-4 text-[#94CB25]" />
          </div>
          <div className="text-2xl font-black text-[#94CB25] tabular-nums">
            {stats.total_goals}
            <span className="text-[11px] text-[#a1a8b0] font-bold mr-1">هدف</span>
          </div>
          <div className="text-[11px] text-[#a1a8b0] font-bold">
            معدل {stats.avg_goals} هدف/مباراة • {upcomingMatches.length} قادمة
          </div>
        </div>

        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-[#a1a8b0] font-bold">
            <span>التفاعل والتغطية</span>
            <Activity className="w-4 h-4 text-[#94CB25]" />
          </div>
          <div className="text-2xl font-black text-white tabular-nums">
            {news.length}
            <span className="text-[11px] text-[#a1a8b0] font-bold mr-1">خبر منشور</span>
          </div>
          <div className="text-[11px] text-[#a1a8b0] font-bold">
            {fans.length} حساب مشجع • {activeClubs.length} نادٍ نشط
          </div>
        </div>
      </div>

      {/* Quick Command Actions */}
      <div className="rounded-2xl bg-gradient-to-l from-[#94CB25]/12 via-[#0b0d0b] to-[#0b0d0b] border border-[#94CB25]/30 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-sm font-black flex items-center gap-2 text-white">
            <Zap className="w-4 h-4 text-[#94CB25]" />
            <span>مركز المتابعة والإجراءات السريعة — FOOT7 Control</span>
          </div>
          <p className="text-xs text-[#a1a8b0]">
            تحديث الأرقام الفورية وتفريغ الكاش ومزامنة التطبيق في الزمن الحقيقي
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canManageMatches ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onSwitchTab('matches')}
              className="px-3.5 h-9 rounded-xl bg-[#94CB25] text-black text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>إدارة المباشر ({liveMatches.length})</span>
            </button>
          ) : null}

          {canManageClubs && onCreateClub ? (
            <button
              type="button"
              disabled={busy}
              onClick={onCreateClub}
              className="px-3.5 h-9 rounded-xl bg-white/10 hover:bg-[#94CB25]/20 hover:text-[#94CB25] text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#94CB25]" />
              <span>إضافة نادٍ</span>
            </button>
          ) : null}

          {canManagePlayers && onCreatePlayer ? (
            <button
              type="button"
              disabled={busy}
              onClick={onCreatePlayer}
              className="px-3.5 h-9 rounded-xl bg-white/10 hover:bg-[#94CB25]/20 hover:text-[#94CB25] text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#94CB25]" />
              <span>إضافة لاعب</span>
            </button>
          ) : null}

          {canManageMatches || canManageClubs ? (
            <button
              type="button"
              disabled={busy}
              onClick={onRecalculateRanks}
              className="px-3.5 h-9 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#94CB25]" />
              <span>ترتيب الجدول</span>
            </button>
          ) : null}

          {canAccessAdminSection(userRole, 'fans') ? (
            <button
              type="button"
              disabled={busy}
              onClick={onPurgeCache}
              className="px-3.5 h-9 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#94CB25]" />
              <span>تفريغ الكاش</span>
            </button>
          ) : null}
        </div>
      </div>

      {/* Live Snapshot Grid */}
      <div className="grid lg:grid-cols-3 gap-4">
        {/* Standings Preview */}
        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-[#94CB25]" />
              <span>صدارة الترتيب</span>
            </h3>
            {canManageClubs ? (
              <button
                type="button"
                onClick={() => onSwitchTab('clubs')}
                className="text-[11px] font-bold text-[#94CB25] cursor-pointer"
              >
                إدارة الأندية
              </button>
            ) : null}
          </div>
          <div className="space-y-2">
            {topClubs.map((c, idx) => (
              <div
                key={c.id}
                onClick={() => canManageClubs && onOpenClub?.(c.id)}
                className={`flex items-center justify-between text-xs py-1.5 border-b border-white/5 last:border-0 ${
                  canManageClubs && onOpenClub
                    ? 'hover:bg-white/[0.04] px-1.5 -mx-1.5 rounded-lg cursor-pointer transition'
                    : ''
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black ${
                      idx === 0 ? 'bg-[#94CB25] text-black' : 'bg-white/10 text-white'
                    }`}
                  >
                    {c.rank_order}
                  </span>
                  <span className="font-bold truncate">{c.name_ar}</span>
                </div>
                <span className="font-black text-[#94CB25]">{c.points} ن</span>
              </div>
            ))}
          </div>
        </div>

        {/* Top Scorers Preview */}
        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#94CB25]" />
              <span>أبرز الهدافين</span>
            </h3>
            {canManagePlayers ? (
              <button
                type="button"
                onClick={() => onSwitchTab('players')}
                className="text-[11px] font-bold text-[#94CB25] cursor-pointer"
              >
                إدارة اللاعبين
              </button>
            ) : null}
          </div>
          <div className="space-y-2">
            {topScorers.map((p, idx) => (
              <div
                key={p.id}
                onClick={() => canManagePlayers && onOpenPlayer?.(p.id)}
                className={`flex items-center justify-between text-xs py-1.5 border-b border-white/5 last:border-0 ${
                  canManagePlayers && onOpenPlayer
                    ? 'hover:bg-white/[0.04] px-1.5 -mx-1.5 rounded-lg cursor-pointer transition'
                    : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="font-bold truncate">
                    {idx + 1}. {p.name_ar}
                  </div>
                  <div className="text-[10px] text-[#a1a8b0]">
                    {p.club_name || clubNameById.get(p.club_id) || 'غير محدد'}
                  </div>
                </div>
                <span className="font-black text-[#94CB25]">{p.goals} هدف</span>
              </div>
            ))}
          </div>
        </div>

        {/* League Telemetry Summary */}
        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-[#94CB25]" />
              <span>ملخص المنصة</span>
            </h3>
            <span className="text-[11px] font-bold text-[#a1a8b0]">محدّث لحظياً</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-black border border-white/10 p-3">
              <div className="text-[#a1a8b0] text-[10px]">أهداف الدوري</div>
              <div className="text-lg font-black text-[#94CB25]">{stats.total_goals}</div>
            </div>
            <div className="rounded-xl bg-black border border-white/10 p-3">
              <div className="text-[#a1a8b0] text-[10px]">الأخبار المنشورة</div>
              <div className="text-lg font-black">{news.length}</div>
            </div>
            <div className="rounded-xl bg-black border border-white/10 p-3">
              <div className="text-[#a1a8b0] text-[10px]">مباريات مباشرة</div>
              <div className="text-lg font-black text-red-400">{liveMatches.length}</div>
            </div>
            <div className="rounded-xl bg-black border border-white/10 p-3">
              <div className="text-[#a1a8b0] text-[10px]">المشجعون</div>
              <div className="text-lg font-black flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-[#94CB25]" />
                <span>{fans.length}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
