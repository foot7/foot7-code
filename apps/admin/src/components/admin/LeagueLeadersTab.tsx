'use client';

import { useMemo, useState } from 'react';
import { Award, Goal, Search } from 'lucide-react';
import type { Club, Player } from '@/lib/types';
import { PlayerAvatar } from './PlayerShared';
import { QuickStatStepper } from './UiHelpers';
import type { MutateFn } from './shared';

interface LeagueLeadersTabProps {
  metric: 'goals' | 'assists';
  clubs: Club[];
  players: Player[];
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  clubNameById: Map<string, string>;
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  onOpenClubPlayers?: (clubId: string) => void;
}

/**
 * Shared DRY module powering Icon #7 ("هدافين الدوري") and Icon #8 ("أفضل صانع ألعاب"):
 * Lists all league club players sorted by goals or assists with instant +/- adjustment.
 */
export function LeagueLeadersTab({
  metric,
  clubs,
  players,
  setPlayers,
  clubNameById,
  busy,
  apiMutate,
  notify,
  onOpenClubPlayers
}: LeagueLeadersTabProps) {
  const isGoals = metric === 'goals';
  const [search, setSearch] = useState('');
  const [clubFilter, setClubFilter] = useState('all');

  const leagueClubs = useMemo(
    () =>
      clubs
        .filter((c) => c.slug !== '__free_agent_market__' && c.is_active !== false)
        .sort((a, b) => a.rank_order - b.rank_order),
    [clubs]
  );

  const rankedPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players
      .filter((p) => {
        if (p.is_free_agent || !p.club_id) return false;
        if (clubFilter !== 'all' && p.club_id !== clubFilter) return false;
        if (!q) return true;
        const cName = (p.club_id ? clubNameById.get(p.club_id) : null) || p.club_name || '';
        return (
          p.name_ar.toLowerCase().includes(q) ||
          p.pos_title.toLowerCase().includes(q) ||
          cName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const diff = isGoals ? b.goals - a.goals : b.assists - a.assists;
        if (diff !== 0) return diff;
        const tie = isGoals ? b.assists - a.assists : b.goals - a.goals;
        if (tie !== 0) return tie;
        return a.name_ar.localeCompare(b.name_ar, 'ar');
      });
  }, [players, search, clubFilter, clubNameById, isGoals]);

  async function adjustLeaderMetric(player: Player, delta: number) {
    const nextVal = Math.max(0, player[metric] + delta);
    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: player.id,
      [metric]: nextVal
    });
    if (out?.player) {
      setPlayers((prev) => prev.map((item) => (item.id === player.id ? { ...item, ...out.player } : item)));
      notify(
        isGoals
          ? `تم تحديث أهداف ${player.name_ar} إلى ${nextVal}`
          : `تم تحديث صناعة ${player.name_ar} إلى ${nextVal}`
      );
    }
  }

  return (
    <section className="space-y-3.5">
      {/* Compact System Header + Filters */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-black text-white flex items-center gap-2">
            {isGoals ? (
              <Goal className="w-4 h-4 text-[#94CB25]" />
            ) : (
              <Award className="w-4 h-4 text-[#94CB25]" />
            )}
            <span>
              {isGoals
                ? `هدافين الدوري (${rankedPlayers.length} لاعب)`
                : `أفضل صانع ألعاب (${rankedPlayers.length} لاعب)`}
            </span>
          </h1>
          <p className="text-[11px] text-[#6c737c] mt-0.5">
            {isGoals
              ? 'إدارة وإضافة وخصم أهداف لاعبي أندية الدوري — الترتيب ينعكس مباشرةً في التطبيق'
              : 'إدارة وإضافة وخصم التمريرات الحاسمة للاعبي أندية الدوري — تنعكس مباشرةً في التطبيق'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-52">
            <Search className="w-3.5 h-3.5 text-[#6c737c] absolute right-2.5 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث باسم اللاعب أو النادي..."
              className="w-full h-8 pr-8 pl-3 rounded-lg bg-[#050706] border border-white/[0.08] text-xs outline-none focus:border-[#94CB25]"
            />
          </div>

          <select
            value={clubFilter}
            onChange={(e) => setClubFilter(e.target.value)}
            aria-label="تصفية حسب النادي"
            className="h-8 rounded-lg bg-[#050706] border border-white/[0.08] px-2.5 text-xs font-bold text-white outline-none focus:border-[#94CB25]"
          >
            <option value="all">كل أندية الدوري</option>
            {leagueClubs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name_ar}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Leaderboard List */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] overflow-hidden text-xs">
        {rankedPlayers.length === 0 ? (
          <div className="p-10 text-center text-[#a1a8b0]">
            لا يوجد لاعبون مسجلون في أندية الدوري مطابِقون للبحث
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {rankedPlayers.map((p, idx) => {
              const count = isGoals ? p.goals : p.assists;
              const clubLabel =
                (p.club_id ? clubNameById.get(p.club_id) : null) || p.club_name || 'نادٍ';
              const unit = isGoals ? 'هدف' : 'تمريرة';
              const decTitle = isGoals
                ? `خصم هدف من ${p.name_ar}`
                : `خصم تمريرة من ${p.name_ar}`;
              const incTitle = isGoals
                ? `إضافة هدف إلى ${p.name_ar}`
                : `إضافة تمريرة إلى ${p.name_ar}`;

              return (
                <div
                  key={`${metric}-${p.id}`}
                  className={`px-3.5 py-2.5 flex items-center justify-between gap-2.5 hover:bg-white/[0.025] transition ${
                    idx === 0 && count > 0 ? 'bg-[#94CB25]/[0.05]' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-md flex items-center justify-center text-[11px] font-black shrink-0 tabular-nums ${
                        idx === 0 && count > 0
                          ? 'bg-[#94CB25] text-black'
                          : 'bg-white/[0.07] text-white'
                      }`}
                    >
                      {idx + 1}
                    </span>

                    <PlayerAvatar player={p} size="sm" />

                    <div className="min-w-0">
                      <div className="font-black text-white truncate">{p.name_ar}</div>
                      {onOpenClubPlayers && p.club_id ? (
                        <button
                          type="button"
                          onClick={() => onOpenClubPlayers(p.club_id!)}
                          className="text-[11px] font-bold text-[#6c737c] hover:text-[#94CB25] truncate cursor-pointer"
                        >
                          {clubLabel} • {p.pos_title}
                        </button>
                      ) : (
                        <div className="text-[11px] font-bold text-[#6c737c] truncate">
                          {clubLabel} • {p.pos_title}
                        </div>
                      )}
                    </div>
                  </div>

                  <QuickStatStepper
                    valueLabel={`${count} ${unit}`}
                    onDecrement={() => void adjustLeaderMetric(p, -1)}
                    onIncrement={() => void adjustLeaderMetric(p, 1)}
                    disableDecrement={count <= 0}
                    disabled={busy}
                    decTitle={decTitle}
                    incTitle={incTitle}
                    highlight={count > 0}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
