'use client';

import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Calculator,
  Check,
  Flame,
  Search,
  Shield,
  Trophy
} from 'lucide-react';
import { getRatingBadgeMeta } from '@/lib/player-rating';
import type { Club, Player } from '@/lib/types';
import {
  findNextAvailableShirt,
  PlayerAvatar,
  positionBadgeStyle
} from './PlayerShared';
import type { MutateFn } from './shared';

interface PlayerTransfersViewProps {
  players: Player[];
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  clubs: Club[];
  clubNameById: Map<string, string>;
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  onOpenPlayer: (playerId: string) => void;
  onOpenClub?: (clubId: string) => void;
}

export function PlayerTransfersView({
  players,
  setPlayers,
  clubs,
  clubNameById,
  busy,
  apiMutate,
  notify,
  onOpenPlayer,
  onOpenClub
}: PlayerTransfersViewProps) {
  const activeClubs = useMemo(() => clubs.filter((c) => c.is_active !== false), [clubs]);
  const [selectedPlayerId, setSelectedPlayerId] = useState(players[0]?.id ?? '');
  const selectedPlayer = useMemo(
    () => players.find((p) => p.id === selectedPlayerId) ?? players[0] ?? null,
    [players, selectedPlayerId]
  );

  const destOptions = useMemo(
    () => activeClubs.filter((c) => c.id !== selectedPlayer?.club_id),
    [activeClubs, selectedPlayer?.club_id]
  );
  const [destClubId, setDestClubId] = useState(destOptions[0]?.id ?? '');
  const resolvedDestId = destOptions.some((c) => c.id === destClubId)
    ? destClubId
    : destOptions[0]?.id ?? '';

  const [shirtOverride, setShirtOverride] = useState<string>('');
  const [period, setPeriod] = useState('2025 - 2026');
  const [recordHistory, setRecordHistory] = useState(true);
  const [search, setSearch] = useState('');

  const suggestedShirt = useMemo(
    () =>
      resolvedDestId
        ? findNextAvailableShirt(players, resolvedDestId, selectedPlayer?.id)
        : selectedPlayer?.shirt_number ?? 10,
    [players, resolvedDestId, selectedPlayer?.id, selectedPlayer?.shirt_number]
  );

  const chosenShirt = shirtOverride.trim()
    ? Math.min(99, Math.max(1, Number(shirtOverride) || suggestedShirt))
    : suggestedShirt;

  const shirtCollides = useMemo(
    () =>
      Boolean(
        resolvedDestId &&
          players.some(
            (p) =>
              p.id !== selectedPlayer?.id &&
              p.club_id === resolvedDestId &&
              p.shirt_number === chosenShirt
          )
      ),
    [players, resolvedDestId, selectedPlayer?.id, chosenShirt]
  );

  async function handleExecuteTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPlayer || !resolvedDestId) return;
    const oldClub = clubs.find((c) => c.id === selectedPlayer.club_id);
    const destClub = clubs.find((c) => c.id === resolvedDestId);
    if (!destClub) return;

    const currentHistory = Array.isArray(selectedPlayer.previous_clubs)
      ? [...selectedPlayer.previous_clubs]
      : [];
    const nextHistory =
      recordHistory && oldClub
        ? [
            {
              period: period.trim() || '2025 - 2026',
              club: oldClub.name_ar,
              en: oldClub.name_en || '',
              crest: oldClub.crest_url || ''
            },
            ...currentHistory.filter((item) => item.club !== oldClub.name_ar)
          ]
        : currentHistory;

    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: selectedPlayer.id,
      club_id: destClub.id,
      shirt_number: chosenShirt,
      previous_clubs: nextHistory
    });

    if (out?.player) {
      setPlayers((prev) =>
        prev.map((p) => (p.id === selectedPlayer.id ? { ...p, ...out.player } : p))
      );
      setShirtOverride('');
      notify(
        `تم نقل ${out.player.name_ar} من ${oldClub?.name_ar ?? 'النادي السابق'} إلى ${destClub.name_ar} (#${out.player.shirt_number})`
      );
    }
  }

  const transferLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const entries: {
      key: string;
      player: Player;
      fromClub: string;
      toClub: string;
      period: string;
    }[] = [];

    for (const p of players) {
      const toClub = p.club_name || clubNameById.get(p.club_id) || 'غير محدد';
      for (const [idx, prev] of (p.previous_clubs ?? []).entries()) {
        const match =
          !q ||
          p.name_ar.toLowerCase().includes(q) ||
          prev.club.toLowerCase().includes(q) ||
          toClub.toLowerCase().includes(q);
        if (match) {
          entries.push({
            key: `${p.id}-${prev.club}-${idx}`,
            player: p,
            fromClub: prev.club,
            toClub,
            period: prev.period
          });
        }
      }
    }
    return entries;
  }, [players, clubNameById, search]);

  return (
    <div className="space-y-4 text-xs">
      {/* Transfer Execution Card */}
      <form
        onSubmit={handleExecuteTransfer}
        className="rounded-2xl bg-[#0b0d0b] border border-[#94CB25]/35 p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4 text-[#94CB25]" />
              <span>تنفيذ انتقال لاعب بين الأندية</span>
            </h3>
            <p className="text-[11px] text-[#a1a8b0] mt-0.5">
              يُحدّث نادي اللاعب ويقترح رقم القميص المتاح ويوثّق النادي السابق تلقائياً ويمسح الكاش فوراً
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-[#a1a8b0] mb-1 font-bold">اللاعب</label>
            <select
              value={selectedPlayer?.id ?? ''}
              onChange={(e) => {
                setSelectedPlayerId(e.target.value);
                setShirtOverride('');
              }}
              className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 font-bold outline-none focus:border-[#94CB25]"
            >
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name_ar} (#{p.shirt_number} • {p.club_name || clubNameById.get(p.club_id) || '—'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[#a1a8b0] mb-1 font-bold">النادي الجديد</label>
            <select
              value={resolvedDestId}
              onChange={(e) => {
                setDestClubId(e.target.value);
                setShirtOverride('');
              }}
              className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 font-bold outline-none focus:border-[#94CB25]"
            >
              {destOptions.length === 0 ? (
                <option value="">لا توجد أندية نشطة أخرى</option>
              ) : null}
              {destOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name_ar} — {c.city}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[#a1a8b0] mb-1 font-bold">
              رقم القميص في النادي الجديد
            </label>
            <input
              type="number"
              min={1}
              max={99}
              value={chosenShirt}
              onChange={(e) => setShirtOverride(e.target.value)}
              className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 text-center font-black outline-none focus:border-[#94CB25]"
            />
            {shirtCollides ? (
              <div className="text-[10px] text-amber-300 mt-1">
                القميص #{chosenShirt} محجوز — المقترح #{suggestedShirt}
              </div>
            ) : null}
          </div>

          <div>
            <label className="block text-[#a1a8b0] mb-1 font-bold">فترة / موسم الانتقال</label>
            <input
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              placeholder="2025 - 2026"
              className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 font-bold outline-none focus:border-[#94CB25]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={recordHistory}
              onChange={(e) => setRecordHistory(e.target.checked)}
              className="accent-[#94CB25] w-4 h-4"
            />
            <span className="font-bold text-white">
              إضافة النادي السابق تلقائياً إلى سجل انتقالات اللاعب
            </span>
          </label>

          <button
            type="submit"
            disabled={busy || !selectedPlayer || !resolvedDestId}
            className="inline-flex items-center gap-1.5 px-5 h-10 rounded-xl bg-[#94CB25] text-black font-black hover:brightness-110 disabled:opacity-45 transition cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>تأكيد ونقل اللاعب</span>
          </button>
        </div>
      </form>

      {/* Historical Transfers Ledger */}
      <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h3 className="text-sm font-black text-white">
            سجل الانتقالات والأندية السابقة ({transferLogs.length})
          </h3>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#6c737c] absolute right-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باللاعب أو النادي..."
              className="w-full h-9 pr-8 pl-3 rounded-xl bg-black border border-white/10 outline-none focus:border-[#94CB25]"
            />
          </div>
        </div>

        {transferLogs.length === 0 ? (
          <div className="rounded-xl bg-black/50 border border-white/[0.08] p-6 text-center text-[#a1a8b0]">
            لا توجد انتقالات مسجلة حتى الآن — أي انتقال يتم تنفيذه أعلاه يُوثّق هنا تلقائياً
          </div>
        ) : (
          <div className="divide-y divide-white/[0.07]">
            {transferLogs.map((entry) => (
              <div
                key={entry.key}
                className="py-2.5 flex flex-wrap items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar player={entry.player} size="sm" />
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenPlayer(entry.player.id)}
                      className="font-black text-white hover:text-[#94CB25] transition cursor-pointer"
                    >
                      {entry.player.name_ar}
                    </button>
                    <div className="text-[11px] text-[#a1a8b0] flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span>{entry.fromClub}</span>
                      <ArrowLeft className="w-3 h-3 text-[#94CB25]" />
                      <button
                        type="button"
                        onClick={() => onOpenClub?.(entry.player.club_id)}
                        className="font-extrabold text-[#94CB25] hover:underline cursor-pointer"
                      >
                        {entry.toClub}
                      </button>
                    </div>
                  </div>
                </div>

                <span className="px-2.5 py-1 rounded-lg bg-black border border-white/10 text-[11px] font-bold text-[#d1d5db]">
                  {entry.period}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function PlayerLeadersView({
  players,
  clubNameById,
  busy,
  onRecalculateAll,
  onOpenPlayer,
  onOpenClub
}: {
  players: Player[];
  clubNameById: Map<string, string>;
  busy: boolean;
  onRecalculateAll: () => void;
  onOpenPlayer: (playerId: string) => void;
  onOpenClub?: (clubId: string) => void;
}) {
  const [sortBy, setSortBy] = useState<'goals' | 'assists' | 'rating'>('goals');

  const ranked = useMemo(() => {
    return [...players].sort((a, b) => {
      if (sortBy === 'assists') {
        return b.assists - a.assists || b.goals - a.goals;
      }
      if (sortBy === 'rating') {
        return Number(b.match_rating ?? 6) - Number(a.match_rating ?? 6) || b.goals - a.goals;
      }
      return b.goals - a.goals || b.assists - a.assists;
    });
  }, [players, sortBy]);

  return (
    <div className="space-y-4 text-xs">
      <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-[#94CB25]" />
          <h3 className="text-sm font-black text-white">الهدافون وصنّاع الألعاب والتقييمات</h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-black border border-white/10 p-0.5 rounded-xl">
            {[
              { k: 'goals' as const, l: 'الهدافون' },
              { k: 'assists' as const, l: 'صنّاع اللعب' },
              { k: 'rating' as const, l: 'التقييم /10' }
            ].map((item) => (
              <button
                key={item.k}
                type="button"
                onClick={() => setSortBy(item.k)}
                className={`px-3 h-8 rounded-lg font-extrabold transition cursor-pointer ${
                  sortBy === item.k ? 'bg-[#94CB25] text-black' : 'text-[#a1a8b0]'
                }`}
              >
                {item.l}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={busy || players.length === 0}
            onClick={onRecalculateAll}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-white/10 hover:bg-[#94CB25] hover:text-black font-black transition cursor-pointer"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>إعادة احتساب التقييمات</span>
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 overflow-x-auto">
        <table className="w-full min-w-[600px]">
          <thead className="bg-black/60 text-[#a1a8b0] border-b border-white/10">
            <tr>
              <th className="p-3 text-right">#</th>
              <th className="p-3 text-right">اللاعب</th>
              <th className="p-3 text-right">النادي</th>
              <th className="p-3 text-center">المركز</th>
              <th className="p-3 text-center">المباريات</th>
              <th className="p-3 text-center">الأهداف</th>
              <th className="p-3 text-center">الأسيست</th>
              <th className="p-3 text-center">التقييم</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {ranked.slice(0, 40).map((p, idx) => {
              const rating = Number(p.match_rating ?? 6);
              const meta = getRatingBadgeMeta(rating);
              const clubLabel = p.club_name || clubNameById.get(p.club_id) || '—';
              return (
                <tr
                  key={p.id}
                  onClick={() => onOpenPlayer(p.id)}
                  className="hover:bg-white/[0.03] transition cursor-pointer"
                >
                  <td className="p-3 font-black">
                    {idx < 3 ? (
                      <span className="inline-flex items-center gap-1 text-[#94CB25]">
                        <Trophy className="w-3.5 h-3.5" />
                        {idx + 1}
                      </span>
                    ) : (
                      idx + 1
                    )}
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-2.5">
                      <PlayerAvatar player={p} size="sm" />
                      <div>
                        <div className="font-black text-white">{p.name_ar}</div>
                        <div className="text-[10px] text-[#6c737c]">#{p.shirt_number}</div>
                      </div>
                    </div>
                  </td>
                  <td
                    className="p-3 font-bold text-[#d1d5db]"
                    onClick={(e) => {
                      if (onOpenClub) {
                        e.stopPropagation();
                        onOpenClub(p.club_id);
                      }
                    }}
                  >
                    <span className="inline-flex items-center gap-1 hover:text-[#94CB25]">
                      <Shield className="w-3 h-3 text-[#94CB25]" />
                      {clubLabel}
                    </span>
                  </td>
                  <td className="p-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-md border text-[10px] font-black ${positionBadgeStyle(
                        p.position_ar
                      )}`}
                    >
                      {p.pos_code}
                    </span>
                  </td>
                  <td className="p-3 text-center font-bold tabular-nums">{p.matches_played}</td>
                  <td className="p-3 text-center font-black text-[#94CB25] tabular-nums">{p.goals}</td>
                  <td className="p-3 text-center font-bold tabular-nums">{p.assists}</td>
                  <td className="p-3 text-center">
                    <span className={`px-2 py-0.5 rounded-lg border font-black tabular-nums ${meta.cls}`}>
                      {rating.toFixed(1)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
