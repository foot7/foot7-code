'use client';

import { useMemo, useState } from 'react';
import {
  Archive,
  Award,
  Goal,
  Pencil,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy
} from 'lucide-react';
import { formatGoalDiff, parseGoalDiff } from '@/lib/standings';
import type { Club, LeagueStats, MatchRecord, Player } from '@/lib/types';
import { QuickStatStepper } from './UiHelpers';
import type { MutateFn } from './shared';

interface StandingsAndMatchesTabProps {
  matches?: MatchRecord[];
  setMatches?: React.Dispatch<React.SetStateAction<MatchRecord[]>>;
  clubs: Club[];
  setClubs: React.Dispatch<React.SetStateAction<Club[]>>;
  players: Player[];
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  stats?: LeagueStats;
  setStats?: React.Dispatch<React.SetStateAction<LeagueStats>>;
  clubNameById: Map<string, string>;
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  onRecalculateRanks: (opts?: {
    mode?: 'sort' | 'from_matches';
    qualifyCount?: number;
    playoffCount?: number;
  }) => void;
  onPurgeCache: () => void;
  onOpenClubEditor: (clubId: string) => void;
  externalMatchTarget?: { matchId: string; ts: number } | null;
}

export function StandingsAndMatchesTab({
  clubs,
  setClubs,
  players,
  setPlayers,
  clubNameById,
  busy,
  apiMutate,
  notify,
  onRecalculateRanks,
  onPurgeCache,
  onOpenClubEditor
}: StandingsAndMatchesTabProps) {
  const [showWithdrawn, setShowWithdrawn] = useState(false);
  const [qualifyCount, setQualifyCount] = useState(
    () => clubs.filter((c) => c.rank_zone === 'qualify').length || 1
  );
  const [playoffCount, setPlayoffCount] = useState(
    () => clubs.filter((c) => c.rank_zone === 'playoff').length
  );

  const sortedClubs = useMemo(
    () =>
      clubs
        .filter((c) => c.slug !== '__free_agent_market__' && (showWithdrawn || c.is_active !== false))
        .sort((a, b) => a.rank_order - b.rank_order),
    [clubs, showWithdrawn]
  );

  const activeCount = useMemo(
    () => clubs.filter((c) => c.slug !== '__free_agent_market__' && c.is_active !== false).length,
    [clubs]
  );
  const withdrawnCount = useMemo(
    () => clubs.filter((c) => c.slug !== '__free_agent_market__' && c.is_active === false).length,
    [clubs]
  );

  const clubPlayers = useMemo(
    () => players.filter((p) => !p.is_free_agent && Boolean(p.club_id)),
    [players]
  );
  const topScorers = useMemo(
    () =>
      [...clubPlayers]
        .sort((a, b) => b.goals - a.goals || b.assists - a.assists)
        .slice(0, 8),
    [clubPlayers]
  );
  const topAssists = useMemo(
    () =>
      [...clubPlayers]
        .sort((a, b) => b.assists - a.assists || b.goals - a.goals)
        .slice(0, 8),
    [clubPlayers]
  );

  async function adjustPoints(c: Club, deltaPoints: number, deltaPlayed: number, deltaWon: number) {
    const nextPoints = Math.max(0, c.points + deltaPoints);
    const out = await apiMutate<{ club: Club }>('/api/admin/clubs', 'PATCH', {
      id: c.id,
      points: nextPoints,
      played: Math.max(0, c.played + deltaPlayed),
      won: Math.max(0, c.won + deltaWon)
    });
    if (out?.club) {
      setClubs((prev) => prev.map((item) => (item.id === c.id ? out.club : item)));
      notify(`تم تحديث رصيد ${c.name_ar} (${nextPoints} ن) وتفريغ كاش الترتيب`);
    }
  }

  async function adjustGoalDiff(c: Club, delta: number) {
    const nextDiff = formatGoalDiff(parseGoalDiff(c.goal_diff) + delta);
    const out = await apiMutate<{ club: Club }>('/api/admin/clubs', 'PATCH', {
      id: c.id,
      goal_diff: nextDiff
    });
    if (out?.club) {
      setClubs((prev) => prev.map((item) => (item.id === c.id ? out.club : item)));
      notify(`تم تحديث فارق أهداف ${c.name_ar} إلى ${nextDiff}`);
    }
  }

  async function toggleClubActive(c: Club) {
    const nextActive = c.is_active === false;
    const out = await apiMutate<{ club: Club }>('/api/admin/clubs', 'PATCH', {
      id: c.id,
      is_active: nextActive
    });
    if (out?.club) {
      setClubs((prev) => prev.map((item) => (item.id === c.id ? out.club : item)));
      notify(nextActive ? `تمت استعادة ${c.name_ar}` : `تم سحب ${c.name_ar} من الترتيب`);
    }
  }

  async function bumpLeaderStat(player: Player, field: 'goals' | 'assists', delta: number) {
    const nextVal = Math.max(0, player[field] + delta);
    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: player.id,
      [field]: nextVal
    });
    if (out?.player) {
      setPlayers((prev) => prev.map((item) => (item.id === player.id ? { ...item, ...out.player } : item)));
      notify(
        field === 'goals'
          ? `تم تحديث أهداف ${player.name_ar} إلى ${nextVal}`
          : `تم تحديث صناعة ${player.name_ar} إلى ${nextVal}`
      );
    }
  }

  return (
    <section className="space-y-4">
      {/* Compact System Header */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <Trophy className="w-4 h-4 text-[#94CB25] shrink-0" />
          <div>
            <h1 className="text-sm font-black text-white">جدول الترتيب والإحصائيات ({activeCount} فريق)</h1>
            <p className="text-[11px] text-[#6c737c] mt-0.5">
              إدارة ترتيب الأندية والهدافين وصناعة اللعب المعروضة في شاشة الجدول
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={onPurgeCache}
          className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] font-bold text-[#d1d5db] cursor-pointer"
          title="تحديث فوري للكاش على التطبيق"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#94CB25]" />
          <span>مزامنة التطبيق</span>
        </button>
      </div>

      <div className="space-y-4">
        {/* Standings Controls & Recalculation */}
        <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-black text-white flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-[#94CB25]" />
              <span>ترتيب أندية الدوري ({sortedClubs.length})</span>
            </span>
            <span className="text-[#6c737c]">نطاقات الفرز:</span>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-[#94CB25] font-bold">متأهل</span>
              <input
                type="number"
                min={0}
                max={20}
                value={qualifyCount}
                onChange={(e) => setQualifyCount(Math.max(0, Number(e.target.value) || 0))}
                className="w-12 h-7 rounded-md bg-[#050706] border border-white/15 text-center font-black"
              />
            </label>
            <label className="inline-flex items-center gap-1.5">
              <span className="text-amber-300 font-bold">ملحق</span>
              <input
                type="number"
                min={0}
                max={20}
                value={playoffCount}
                onChange={(e) => setPlayoffCount(Math.max(0, Number(e.target.value) || 0))}
                className="w-12 h-7 rounded-md bg-[#050706] border border-white/15 text-center font-black"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {withdrawnCount > 0 ? (
              <button
                type="button"
                onClick={() => setShowWithdrawn((v) => !v)}
                className={`px-3 h-8 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                  showWithdrawn
                    ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                    : 'bg-[#050706] border-white/[0.08] text-[#a1a8b0] hover:text-white'
                }`}
              >
                {showWithdrawn
                  ? `إخفاء المنسحبين (${withdrawnCount})`
                  : `عرض المنسحبين (${withdrawnCount})`}
              </button>
            ) : null}

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onRecalculateRanks({
                  mode: 'sort',
                  qualifyCount,
                  playoffCount
                })
              }
              className="flex items-center gap-1.5 px-3.5 h-8 rounded-lg bg-[#94CB25] text-black font-black cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>فرز الترتيب تلقائياً</span>
            </button>
          </div>
        </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-2.5">
            {sortedClubs.map((c) => {
              const drawn = Math.max(0, c.points - c.won * 3);
              const lost = Math.max(0, c.played - c.won - drawn);
              const isWithdrawn = c.is_active === false;
              return (
                <div
                  key={`st-mob-${c.id}`}
                  className={`rounded-lg bg-[#080b09] border border-white/[0.08] p-3 space-y-2.5 ${
                    isWithdrawn ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-md bg-white/[0.06] flex items-center justify-center text-xs font-black text-[#94CB25] shrink-0">
                        {isWithdrawn ? '—' : c.rank_order}
                      </span>
                      {c.crest_url ? (
                        <img
                          src={c.crest_url}
                          alt={c.name_ar}
                          className="w-8 h-8 rounded-md object-cover bg-black shrink-0"
                        />
                      ) : null}
                      <div className="min-w-0">
                        <div className="font-black text-sm text-white truncate">{c.name_ar}</div>
                        <div className="text-[11px] text-[#a1a8b0]">
                          لعب {c.played} ({c.won} ف / {drawn} ت / {lost} خ)
                        </div>
                      </div>
                    </div>

                    <div className="text-left shrink-0">
                      <div className="text-base font-black text-[#94CB25] tabular-nums">
                        {c.points} ن
                      </div>
                      <div className="text-[10px] font-bold text-[#a1a8b0]" dir="ltr">
                        {c.goal_diff}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="rounded-md bg-[#050706] border border-white/[0.06] p-2 flex flex-col items-center gap-1.5">
                      <span className="text-[10px] font-bold text-[#a1a8b0]">النقاط</span>
                      <QuickStatStepper
                        valueLabel={c.points}
                        onDecrement={() => void adjustPoints(c, -1, 0, 0)}
                        onIncrement={() => void adjustPoints(c, 1, 0, 0)}
                        disableDecrement={c.points <= 0}
                        disabled={busy}
                        decTitle="خصم نقطة"
                        incTitle="إضافة نقطة"
                        highlight
                      />
                    </div>
                    <div className="rounded-md bg-[#050706] border border-white/[0.06] p-2 flex flex-col items-center gap-1.5">
                      <span className="text-[10px] font-bold text-[#a1a8b0]">فارق الأهداف (+/-)</span>
                      <QuickStatStepper
                        valueLabel={c.goal_diff}
                        valueDir="ltr"
                        onDecrement={() => void adjustGoalDiff(c, -1)}
                        onIncrement={() => void adjustGoalDiff(c, 1)}
                        disabled={busy}
                        decTitle="خصم هدف من الفارق"
                        incTitle="إضافة هدف للفارق"
                        highlight={false}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => adjustPoints(c, 3, 1, 1)}
                        className="h-8 px-2.5 rounded-md bg-[#94CB25] text-black font-black text-[11px] cursor-pointer"
                      >
                        +3 ف
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => adjustPoints(c, 1, 1, 0)}
                        className="h-8 px-2.5 rounded-md bg-white/10 font-bold text-[11px] cursor-pointer"
                      >
                        +1 ت
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => adjustPoints(c, 0, 1, 0)}
                        className="h-8 px-2.5 rounded-md bg-white/5 border border-white/10 font-bold text-[11px] text-[#a1a8b0] cursor-pointer"
                      >
                        +0 خ
                      </button>
                      <button
                        type="button"
                        disabled={busy || c.points <= 0}
                        onClick={() => adjustPoints(c, -3, 0, 0)}
                        title="خصم 3 نقاط"
                        className="h-8 px-2.5 rounded-md bg-red-500/12 border border-red-500/25 font-black text-[11px] text-red-300 disabled:opacity-30 cursor-pointer"
                      >
                        -3 ن
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenClubEditor(c.id)}
                      className="h-8 inline-flex items-center gap-1.5 px-3 rounded-md bg-white/10 text-xs font-bold cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>إدارة</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Standings Table (System Table Style) */}
          <div className="hidden md:block rounded-lg bg-[#080b09] border border-white/[0.08] overflow-x-auto">
            <table className="w-full text-xs text-right min-w-[640px]">
              <thead className="bg-[#0b0f0c] text-[#a1a8b0] border-b border-white/[0.08]">
                <tr>
                  <th className="p-3.5 w-12 text-center">#</th>
                  <th className="p-3.5">النادي</th>
                  <th className="p-3.5 text-center">لعب</th>
                  <th className="p-3.5 text-center">+/-</th>
                  <th className="p-3.5 text-center">النطاق</th>
                  <th className="p-3.5 text-center text-[#94CB25]">النقاط</th>
                  <th className="p-3.5">تحديث سريع</th>
                </tr>
              </thead>
              <tbody>
                {sortedClubs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-[#a1a8b0]">
                      لا توجد أندية مضافة في الدوري حتى الآن
                    </td>
                  </tr>
                ) : (
                  sortedClubs.map((c, idx) => {
                    const drawn = Math.max(0, c.points - c.won * 3);
                    const lost = Math.max(0, c.played - c.won - drawn);
                    const isWithdrawn = c.is_active === false;
                    const isLeader = idx === 0 && !isWithdrawn;
                    return (
                      <tr
                        key={c.id}
                        className={`border-t border-white/[0.06] hover:bg-white/[0.03] transition ${
                          isLeader ? 'bg-[#94CB25]/[0.05]' : ''
                        } ${isWithdrawn ? 'opacity-55' : ''}`}
                      >
                        <td className="p-3.5 text-center">
                          <span
                            className={`inline-flex w-7 h-7 rounded-full items-center justify-center font-black tabular-nums ${
                              isLeader
                                ? 'bg-[#94CB25] text-black'
                                : 'bg-white/[0.06] text-white'
                            }`}
                          >
                            {isWithdrawn ? '—' : c.rank_order}
                          </span>
                        </td>
                        <td className="p-3.5">
                          <button
                            type="button"
                            onClick={() => onOpenClubEditor(c.id)}
                            className="flex items-center gap-2.5 text-right hover:text-[#94CB25] transition cursor-pointer"
                          >
                            {c.crest_url ? (
                              <img
                                src={c.crest_url}
                                alt={c.name_ar}
                                className="w-7 h-7 rounded-lg object-cover bg-black border border-white/10"
                              />
                            ) : null}
                            <div>
                              <div className="font-black text-white flex items-center gap-1.5">
                                <span>{c.name_ar}</span>
                                {isWithdrawn ? (
                                  <span className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-300 text-[10px]">
                                    منسحب
                                  </span>
                                ) : null}
                              </div>
                              <div className="text-[10.5px] font-bold text-[#8b949e] tabular-nums">
                                {c.won} ف • {drawn} ت • {lost} خ
                              </div>
                            </div>
                          </button>
                        </td>
                        <td className="p-3.5 text-center font-bold text-[#d1d5db] tabular-nums">
                          {c.played}
                        </td>
                        <td className="p-3.5 text-center">
                          <div className="flex justify-center">
                            <QuickStatStepper
                              valueLabel={c.goal_diff}
                              valueDir="ltr"
                              onDecrement={() => void adjustGoalDiff(c, -1)}
                              onIncrement={() => void adjustGoalDiff(c, 1)}
                              disabled={busy}
                              decTitle="خصم هدف من الفارق"
                              incTitle="إضافة هدف للفارق"
                              highlight={false}
                            />
                          </div>
                        </td>
                        <td className="p-3.5 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                              c.rank_zone === 'qualify'
                                ? 'bg-[#94CB25]/15 text-[#94CB25]'
                                : c.rank_zone === 'playoff'
                                ? 'bg-amber-400/15 text-amber-300'
                                : 'bg-white/5 text-[#a1a8b0]'
                            }`}
                          >
                            {c.rank_zone === 'qualify'
                              ? 'متأهل'
                              : c.rank_zone === 'playoff'
                              ? 'ملحق'
                              : 'عادي'}
                          </span>
                        </td>
                        <td className="p-3.5 text-center">
                          <div className="flex justify-center">
                            <QuickStatStepper
                              valueLabel={c.points}
                              onDecrement={() => void adjustPoints(c, -1, 0, 0)}
                              onIncrement={() => void adjustPoints(c, 1, 0, 0)}
                              disableDecrement={c.points <= 0}
                              disabled={busy}
                              decTitle="خصم نقطة"
                              incTitle="إضافة نقطة"
                              highlight={isLeader}
                            />
                          </div>
                        </td>
                        <td className="p-3.5">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => adjustPoints(c, 3, 1, 1)}
                              className="px-2 py-1 rounded-lg bg-[#94CB25] text-black font-black text-[11px] cursor-pointer"
                            >
                              +3 ف
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => adjustPoints(c, 1, 1, 0)}
                              className="px-2 py-1 rounded-lg bg-white/10 font-bold text-[11px] cursor-pointer"
                            >
                              +1 ت
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => adjustPoints(c, 0, 1, 0)}
                              className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 font-bold text-[11px] text-[#a1a8b0] cursor-pointer"
                            >
                              +0 خ
                            </button>
                            <button
                              type="button"
                              disabled={busy || c.points <= 0}
                              onClick={() => adjustPoints(c, -3, 0, 0)}
                              className="px-2 py-1 rounded-lg bg-red-500/12 border border-red-500/25 font-black text-[11px] text-red-300 hover:bg-red-500/20 disabled:opacity-30 cursor-pointer"
                              title="خصم 3 نقاط"
                            >
                              -3 ن
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => toggleClubActive(c)}
                              className={`p-1.5 rounded-lg cursor-pointer ${
                                isWithdrawn
                                  ? 'bg-[#94CB25]/15 text-[#94CB25]'
                                  : 'bg-white/5 text-amber-300 hover:bg-amber-400/15'
                              }`}
                              title={isWithdrawn ? 'استعادة للدوري' : 'أرشفة كفريق منسحب'}
                            >
                              {isWithdrawn ? (
                                <RotateCcw className="w-3.5 h-3.5" />
                              ) : (
                                <Archive className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenClubEditor(c.id)}
                              className="p-1.5 rounded-lg bg-white/10 text-white hover:bg-[#94CB25] hover:text-black cursor-pointer"
                              title="تعديل النادي ولاعبيه"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* League Top Scorers & Top Assists System Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-xs">
          <div className="rounded-lg bg-[#080b09] border border-white/[0.08] overflow-hidden">
            <div className="px-4 py-3 bg-[#0b0f0c] border-b border-white/[0.08] flex items-center justify-between">
              <h3 className="font-black text-white flex items-center gap-2 text-xs">
                <Goal className="w-4 h-4 text-[#94CB25]" />
                <span>الهدافون ({topScorers.length})</span>
              </h3>
              <span className="text-[11px] text-[#6c737c]">لاعبو أندية الدوري فقط</span>
            </div>

            {topScorers.length === 0 ? (
              <div className="p-6 text-center text-[#6c737c]">
                لا يوجد لاعبون مسجلون في أندية الدوري بعد
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {topScorers.map((p, idx) => (
                  <div
                    key={`scorer-${p.id}`}
                    className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-white/[0.025] transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-black shrink-0 tabular-nums ${
                          idx === 0 ? 'bg-[#94CB25] text-black' : 'bg-white/[0.07] text-white'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-black text-white truncate">{p.name_ar}</div>
                        <button
                          type="button"
                          onClick={() => p.club_id && onOpenClubEditor(p.club_id)}
                          className="text-[10.5px] font-bold text-[#6c737c] hover:text-[#94CB25] truncate cursor-pointer"
                        >
                          {(p.club_id ? clubNameById.get(p.club_id) : null) || p.club_name || 'نادٍ'} •{' '}
                          {p.pos_title}
                        </button>
                      </div>
                    </div>

                    <QuickStatStepper
                      valueLabel={`${p.goals} هدف`}
                      onDecrement={() => void bumpLeaderStat(p, 'goals', -1)}
                      onIncrement={() => void bumpLeaderStat(p, 'goals', 1)}
                      disableDecrement={p.goals <= 0}
                      disabled={busy}
                      decTitle={`خصم هدف من ${p.name_ar}`}
                      incTitle={`إضافة هدف إلى ${p.name_ar}`}
                      highlight
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg bg-[#080b09] border border-white/[0.08] overflow-hidden">
            <div className="px-4 py-3 bg-[#0b0f0c] border-b border-white/[0.08] flex items-center justify-between">
              <h3 className="font-black text-white flex items-center gap-2 text-xs">
                <Award className="w-4 h-4 text-[#94CB25]" />
                <span>صناعة اللعب ({topAssists.length})</span>
              </h3>
              <span className="text-[11px] text-[#6c737c]">لاعبو أندية الدوري فقط</span>
            </div>

            {topAssists.length === 0 ? (
              <div className="p-6 text-center text-[#6c737c]">
                لا يوجد لاعبون مسجلون في أندية الدوري بعد
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {topAssists.map((p, idx) => (
                  <div
                    key={`assist-${p.id}`}
                    className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-white/[0.025] transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-black shrink-0 tabular-nums ${
                          idx === 0 ? 'bg-[#94CB25] text-black' : 'bg-white/[0.07] text-white'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-black text-white truncate">{p.name_ar}</div>
                        <button
                          type="button"
                          onClick={() => p.club_id && onOpenClubEditor(p.club_id)}
                          className="text-[10.5px] font-bold text-[#6c737c] hover:text-[#94CB25] truncate cursor-pointer"
                        >
                          {(p.club_id ? clubNameById.get(p.club_id) : null) || p.club_name || 'نادٍ'} •{' '}
                          {p.pos_title}
                        </button>
                      </div>
                    </div>

                    <QuickStatStepper
                      valueLabel={`${p.assists} تمريرة`}
                      onDecrement={() => void bumpLeaderStat(p, 'assists', -1)}
                      onIncrement={() => void bumpLeaderStat(p, 'assists', 1)}
                      disableDecrement={p.assists <= 0}
                      disabled={busy}
                      decTitle={`خصم تمريرة من ${p.name_ar}`}
                      incTitle={`إضافة تمريرة إلى ${p.name_ar}`}
                      highlight
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
    </section>
  );
}
