'use client';

import {
  Flame,
  Plus,
  Radio,
  RefreshCw,
  Shield,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  Zap
} from 'lucide-react';
import type { Club, FanProfile, LeagueStats, MatchRecord, NewsArticle, Player } from '@/lib/types';

export type AdminTabKey =
  | 'overview'
  | 'matches'
  | 'clubs'
  | 'players'
  | 'news'
  | 'stats'
  | 'fans';

export function OverviewTab({
  clubs,
  players,
  matches,
  news,
  fans,
  stats,
  clubNameById,
  busy,
  onSwitchTab,
  onRecalculateRanks,
  onPurgeCache,
  onCreateClub,
  onCreatePlayer,
  onOpenClub,
  onOpenPlayer
}: {
  clubs: Club[];
  players: Player[];
  matches: MatchRecord[];
  news: NewsArticle[];
  fans: FanProfile[];
  stats: LeagueStats;
  clubNameById: Map<string, string>;
  busy: boolean;
  onSwitchTab: (tab: AdminTabKey) => void;
  onRecalculateRanks: () => void;
  onPurgeCache: () => void;
  onCreateClub?: () => void;
  onCreatePlayer?: () => void;
  onOpenClub?: (clubId: string) => void;
  onOpenPlayer?: (playerId: string) => void;
}) {
  const liveMatches = matches.filter((m) => m.status === 'live');
  const topClubs = clubs
    .filter((c) => c.is_active !== false)
    .sort((a, b) => a.rank_order - b.rank_order)
    .slice(0, 5);
  const topScorers = [...players].sort((a, b) => b.goals - a.goals).slice(0, 5);

  return (
    <section className="space-y-5">
      {/* Quick Command Actions */}
      <div className="rounded-2xl bg-gradient-to-l from-[#94CB25]/12 via-[#0b0d0b] to-[#0b0d0b] border border-[#94CB25]/30 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-sm font-black flex items-center gap-2 text-white">
            <Zap className="w-4 h-4 text-[#94CB25]" />
            <span>مركز العمليات السريعة — FOOT7 Control</span>
          </div>
          <p className="text-xs text-[#a1a8b0]">
            تنفيذ الإجراءات الفورية على قاعدة البيانات وتفريغ الكاش للموبايل لحظياً
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => onSwitchTab('matches')}
            className="px-3.5 h-9 rounded-xl bg-[#94CB25] text-black text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <Radio className="w-3.5 h-3.5" />
            <span>إدارة المباشر ({liveMatches.length})</span>
          </button>

          {onCreateClub ? (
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

          {onCreatePlayer ? (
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

          <button
            type="button"
            disabled={busy}
            onClick={onRecalculateRanks}
            className="px-3.5 h-9 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#94CB25]" />
            <span>ترتيب الجدول تلقائياً</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={onPurgeCache}
            className="px-3.5 h-9 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#94CB25]" />
            <span>تفريغ كل الكاش</span>
          </button>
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
            <button
              type="button"
              onClick={() => onSwitchTab('clubs')}
              className="text-[11px] font-bold text-[#94CB25]"
            >
              إدارة الكل
            </button>
          </div>
          <div className="space-y-2">
            {topClubs.map((c, idx) => (
              <div
                key={c.id}
                onClick={() => onOpenClub?.(c.id)}
                className={`flex items-center justify-between text-xs py-1.5 border-b border-white/5 last:border-0 ${
                  onOpenClub ? 'hover:bg-white/[0.04] px-1.5 -mx-1.5 rounded-lg cursor-pointer transition' : ''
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
            <button
              type="button"
              onClick={() => onSwitchTab('players')}
              className="text-[11px] font-bold text-[#94CB25]"
            >
              إدارة اللاعبين
            </button>
          </div>
          <div className="space-y-2">
            {topScorers.map((p, idx) => (
              <div
                key={p.id}
                onClick={() => onOpenPlayer?.(p.id)}
                className={`flex items-center justify-between text-xs py-1.5 border-b border-white/5 last:border-0 ${
                  onOpenPlayer ? 'hover:bg-white/[0.04] px-1.5 -mx-1.5 rounded-lg cursor-pointer transition' : ''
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
            <button
              type="button"
              onClick={() => onSwitchTab('stats')}
              className="text-[11px] font-bold text-[#94CB25]"
            >
              إعدادات الدوري
            </button>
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
