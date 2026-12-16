'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Pencil,
  Search,
  Shield,
  Trash2,
  UserPlus,
  Users
} from 'lucide-react';
import type { Club, Player } from '@/lib/types';
import { PlayerEditorView } from './PlayerEditorView';
import { AppPlayerProCard } from './PlayerShared';
import { ConfirmModal, QuickStatStepper } from './UiHelpers';
import type { MutateFn } from './shared';

const MAX_CLUB_SQUAD_SIZE = 20;

interface ClubPlayersTabProps {
  clubs: Club[];
  players: Player[];
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  externalClubTarget?: { clubId: string; ts: number } | null;
  onClubCreated?: (club: Club) => void;
}

/**
 * Dedicated module for Icon #4 ("إضافة لاعب نادي"):
 * Pick a club -> view/manage its 20-player squad + open full Add/Edit Player page.
 */
export function ClubPlayersTab({
  clubs,
  players,
  setPlayers,
  busy,
  apiMutate,
  notify,
  externalClubTarget,
  onClubCreated
}: ClubPlayersTabProps) {
  const leagueClubs = useMemo(
    () =>
      clubs
        .filter((c) => c.slug !== '__free_agent_market__' && c.is_active !== false)
        .sort((a, b) => a.rank_order - b.rank_order),
    [clubs]
  );

  const [clubSearch, setClubSearch] = useState('');
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [playerEditor, setPlayerEditor] = useState<{ player: Player | null } | null>(null);
  const [signMarketId, setSignMarketId] = useState('');
  const [transferringId, setTransferringId] = useState<string | null>(null);
  const [transferTargetClubId, setTransferTargetClubId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Player | null>(null);
  const handledTsRef = useRef<number>(0);

  useEffect(() => {
    if (externalClubTarget && externalClubTarget.ts !== handledTsRef.current) {
      handledTsRef.current = externalClubTarget.ts;
      setSelectedClubId(externalClubTarget.clubId);
      setPlayerEditor(null);
    }
  }, [externalClubTarget]);

  const selectedClub = useMemo(
    () => leagueClubs.find((c) => c.id === selectedClubId) ?? null,
    [leagueClubs, selectedClubId]
  );

  const playersCountByClub = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of players) {
      if (p.club_id && !p.is_free_agent) {
        map.set(p.club_id, (map.get(p.club_id) ?? 0) + 1);
      }
    }
    return map;
  }, [players]);

  const filteredClubs = useMemo(() => {
    const q = clubSearch.trim().toLowerCase();
    return leagueClubs.filter(
      (c) => !q || c.name_ar.toLowerCase().includes(q) || c.city.toLowerCase().includes(q)
    );
  }, [leagueClubs, clubSearch]);

  const clubPlayers = useMemo(
    () =>
      selectedClub
        ? players
            .filter((p) => p.club_id === selectedClub.id && !p.is_free_agent)
            .sort((a, b) => a.shirt_number - b.shirt_number)
        : [],
    [selectedClub, players]
  );

  const marketPlayers = useMemo(
    () =>
      players
        .filter((p) => p.is_free_agent || !p.club_id)
        .sort((a, b) => a.name_ar.localeCompare(b.name_ar, 'ar')),
    [players]
  );

  const otherClubs = useMemo(
    () => leagueClubs.filter((c) => c.id !== selectedClub?.id),
    [leagueClubs, selectedClub?.id]
  );

  const isSquadFull = clubPlayers.length >= MAX_CLUB_SQUAD_SIZE;

  async function toggleFeatured(player: Player) {
    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: player.id,
      is_featured: !player.is_featured
    });
    if (out?.player) {
      setPlayers((prev) => prev.map((p) => (p.id === player.id ? { ...p, ...out.player } : p)));
    }
  }

  async function adjustPlayerStat(player: Player, field: 'goals' | 'assists', delta: number) {
    const nextVal = Math.max(0, player[field] + delta);
    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: player.id,
      [field]: nextVal
    });
    if (out?.player) {
      setPlayers((prev) => prev.map((p) => (p.id === player.id ? { ...p, ...out.player } : p)));
      notify(
        field === 'goals'
          ? `تم تحديث أهداف ${player.name_ar} إلى ${nextVal}`
          : `تم تحديث صناعة ${player.name_ar} إلى ${nextVal}`
      );
    }
  }

  async function transferOrSignPlayer(player: Player, destClub: Club) {
    const destCount = players.filter(
      (p) => p.club_id === destClub.id && !p.is_free_agent && p.id !== player.id
    ).length;
    if (destCount >= MAX_CLUB_SQUAD_SIZE) {
      notify(`الحد الأقصى لقائمة ${destClub.name_ar} هو ${MAX_CLUB_SQUAD_SIZE} لاعباً`);
      return;
    }

    const usedShirts = new Set(
      players
        .filter((p) => p.club_id === destClub.id && !p.is_free_agent && p.id !== player.id)
        .map((p) => p.shirt_number)
    );
    let nextShirt = player.shirt_number;
    if (usedShirts.has(nextShirt)) {
      for (let n = 1; n <= 99; n += 1) {
        if (!usedShirts.has(n)) {
          nextShirt = n;
          break;
        }
      }
    }

    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: player.id,
      club_id: destClub.id,
      is_free_agent: false,
      shirt_number: nextShirt
    });
    if (out?.player) {
      setPlayers((prev) => prev.map((p) => (p.id === player.id ? { ...p, ...out.player } : p)));
      setTransferringId(null);
      setSignMarketId('');
      notify(`تم ضم ${out.player.name_ar} إلى ${destClub.name_ar} (قميص #${out.player.shirt_number})`);
    }
  }

  async function releaseToMarket(player: Player) {
    if (!selectedClub) return;
    const prevHistory = Array.isArray(player.previous_clubs) ? [...player.previous_clubs] : [];
    const nextHistory = [
      {
        period: '2025 - 2026',
        club: selectedClub.name_ar,
        en: selectedClub.name_en || '',
        crest: selectedClub.crest_url || ''
      },
      ...prevHistory.filter((item) => item.club !== selectedClub.name_ar)
    ];

    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: player.id,
      club_id: null,
      is_free_agent: true,
      previous_clubs: nextHistory
    });
    if (out?.player) {
      setPlayers((prev) => prev.map((p) => (p.id === player.id ? { ...p, ...out.player } : p)));
      notify(`تم نقل ${out.player.name_ar} إلى سوق الانتقالات`);
    }
  }

  async function confirmDeletePlayer() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const out = await apiMutate<{ deleted: boolean }>(
      `/api/admin/players?id=${target.id}`,
      'DELETE'
    );
    if (out?.deleted) {
      setPlayers((prev) => prev.filter((p) => p.id !== target.id));
      setDeleteTarget(null);
      notify(`تم حذف اللاعب ${target.name_ar}`);
    }
  }

  // Dedicated Full Page: Add / Edit Club Player
  if (selectedClub && playerEditor !== null) {
    return (
      <PlayerEditorView
        player={playerEditor.player}
        defaultClubId={selectedClub.id}
        modeContext="club"
        players={players}
        clubs={clubs.filter((c) => c.slug !== '__free_agent_market__')}
        busy={busy}
        apiMutate={apiMutate}
        notify={notify}
        backLabel={`العودة لقائمة ${selectedClub.name_ar} (${clubPlayers.length}/20)`}
        onBack={() => setPlayerEditor(null)}
        onSaved={(saved, wasEdit) => {
          if (wasEdit) {
            setPlayers((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
          } else {
            setPlayers((prev) => [saved, ...prev]);
          }
          if (saved.club_id && !saved.is_free_agent) {
            setSelectedClubId(saved.club_id);
          }
          setPlayerEditor(null);
        }}
        onClubCreated={onClubCreated}
        onOpenClub={(cid) => {
          setSelectedClubId(cid);
          setPlayerEditor(null);
        }}
      />
    );
  }

  // Step 1: Select Club Screen
  if (!selectedClub) {
    return (
      <section className="space-y-3.5">
        <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-sm font-black text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#94CB25]" />
              <span>إضافة لاعب نادي — اختر النادي أولاً</span>
            </h1>
            <p className="text-[11px] text-[#6c737c] mt-0.5">
              اختر النادي لفتح قائمة الـ 20 لاعباً الخاصة به وإضافة أو تعديل اللاعبين
            </p>
          </div>

          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 text-[#6c737c] absolute right-2.5 top-2.5" />
            <input
              value={clubSearch}
              onChange={(e) => setClubSearch(e.target.value)}
              placeholder="بحث باسم النادي..."
              className="w-full h-8 pr-8 pl-3 rounded-lg bg-[#050706] border border-white/[0.08] text-xs outline-none focus:border-[#94CB25]"
            />
          </div>
        </div>

        {filteredClubs.length === 0 ? (
          <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-10 text-center space-y-2 text-xs">
            <p className="text-sm font-black text-white">لا توجد أندية مضافة في الدوري حتى الآن</p>
            <p className="text-[#6c737c]">أضف نادياً من تبويب &quot;إضافة نادي&quot; أولاً لتتمكن من إضافة لاعبيه.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredClubs.map((c) => {
              const count = playersCountByClub.get(c.id) ?? 0;
              const pct = Math.min(100, Math.round((count / MAX_CLUB_SQUAD_SIZE) * 100));
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedClubId(c.id)}
                  className="text-right rounded-lg bg-[#080b09] border border-white/[0.08] hover:border-[#94CB25]/60 p-3.5 space-y-3 transition cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {c.crest_url ? (
                        <img
                          src={c.crest_url}
                          alt={c.name_ar}
                          className="w-11 h-11 rounded-lg object-cover bg-black border border-white/10 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-[#111512] border border-white/10 flex items-center justify-center text-[#94CB25] shrink-0">
                          <Shield className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-black text-sm text-white group-hover:text-[#94CB25] transition truncate">
                          {c.name_ar}
                        </div>
                        <div className="text-[11px] text-[#6c737c] truncate">{c.city}</div>
                      </div>
                    </div>

                    <span className="px-2.5 py-1 rounded-md bg-[#94CB25]/12 border border-[#94CB25]/30 text-[11px] font-black text-[#94CB25] tabular-nums shrink-0">
                      {count} / 20
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          count >= MAX_CLUB_SQUAD_SIZE ? 'bg-amber-400' : 'bg-[#94CB25]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="text-[10.5px] font-bold text-[#a1a8b0] flex items-center justify-between">
                      <span>فتح قائمة الـ 20 لاعب</span>
                      <span className="text-[#94CB25]">←</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  // Step 2: Selected Club's 20-Player Squad List + Add Player CTA
  return (
    <section className="space-y-3.5">
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              setSelectedClubId(null);
              setTransferringId(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-xs font-extrabold text-white cursor-pointer shrink-0"
          >
            <ArrowRight className="w-3.5 h-3.5 text-[#94CB25]" />
            <span>اختيار نادي آخر</span>
          </button>

          {selectedClub.crest_url ? (
            <img
              src={selectedClub.crest_url}
              alt={selectedClub.name_ar}
              className="w-9 h-9 rounded-lg object-cover bg-black border border-white/10 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-[#111512] border border-white/10 flex items-center justify-center text-[#94CB25] shrink-0">
              <Shield className="w-4 h-4" />
            </div>
          )}

          <div className="min-w-0">
            <h1 className="text-sm font-black text-white truncate">
              قائمة لاعبي {selectedClub.name_ar} ({clubPlayers.length} / {MAX_CLUB_SQUAD_SIZE})
            </h1>
            <p className="text-[11px] text-[#6c737c] truncate">
              {selectedClub.city} • حد أقصى {MAX_CLUB_SQUAD_SIZE} لاعباً للنادي
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <select
            value={selectedClub.id}
            onChange={(e) => {
              setSelectedClubId(e.target.value);
              setTransferringId(null);
            }}
            aria-label="تبديل النادي"
            className="flex-1 sm:w-44 h-9 rounded-lg bg-[#050706] border border-white/[0.08] px-2.5 text-xs font-bold text-white outline-none focus:border-[#94CB25]"
          >
            {leagueClubs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name_ar} ({playersCountByClub.get(c.id) ?? 0}/20)
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={busy || isSquadFull}
            onClick={() => setPlayerEditor({ player: null })}
            className="inline-flex items-center justify-center gap-1.5 px-4 h-9 rounded-lg bg-[#94CB25] text-black text-xs font-black hover:brightness-110 disabled:opacity-45 transition cursor-pointer shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{isSquadFull ? 'القائمة مكتملة (20/20)' : 'إضافة لاعب جديد'}</span>
          </button>
        </div>
      </div>

      {marketPlayers.length > 0 && !isSquadFull ? (
        <div className="rounded-lg bg-[#080b09] border border-[#94CB25]/25 p-3 flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
          <span className="font-bold text-[#94CB25] inline-flex items-center gap-1.5 shrink-0">
            <UserPlus className="w-3.5 h-3.5" />
            <span>ضم لاعب من سوق الانتقالات ({marketPlayers.length}):</span>
          </span>
          <select
            value={signMarketId}
            onChange={(e) => setSignMarketId(e.target.value)}
            className="w-full sm:flex-1 h-8 rounded-lg bg-[#050706] border border-white/10 px-2.5 outline-none focus:border-[#94CB25]"
          >
            <option value="">اختر لاعباً حراً للانضمام إلى {selectedClub.name_ar}...</option>
            {marketPlayers.map((mp) => (
              <option key={mp.id} value={mp.id}>
                {mp.name_ar} ({mp.pos_title} • {mp.city})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy || !signMarketId}
            onClick={() => {
              const target = marketPlayers.find((p) => p.id === signMarketId);
              if (target) void transferOrSignPlayer(target, selectedClub);
            }}
            className="h-8 px-3.5 rounded-lg bg-[#94CB25] text-black font-black disabled:opacity-40 cursor-pointer shrink-0"
          >
            تأكيد الانضمام
          </button>
        </div>
      ) : null}

      {clubPlayers.length === 0 ? (
        <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-10 text-center space-y-3 text-xs">
          <p className="text-sm font-black text-white">
            لا يوجد لاعبون مسجلون في {selectedClub.name_ar} حتى الآن (0 / 20)
          </p>
          <button
            type="button"
            onClick={() => setPlayerEditor({ player: null })}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-[#94CB25] text-black font-black cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>إضافة أول لاعب للنادي</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {clubPlayers.map((p) => {
            const isTransferring = transferringId === p.id;
            return (
              <AppPlayerProCard
                key={p.id}
                player={p}
                subtitle={`قميص ${p.shirt_number} • ${p.pos_title}`}
                onCardClick={() => setPlayerEditor({ player: p })}
                onToggleFeatured={() => void toggleFeatured(p)}
                extraMeta={
                  <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                    <div className="rounded-lg bg-black/55 border border-white/[0.07] px-2 py-1 flex items-center justify-between gap-1">
                      <span className="font-bold text-[#a1a8b0]">أهداف</span>
                      <QuickStatStepper
                        size="sm"
                        valueLabel={p.goals}
                        onDecrement={() => void adjustPlayerStat(p, 'goals', -1)}
                        onIncrement={() => void adjustPlayerStat(p, 'goals', 1)}
                        disableDecrement={p.goals <= 0}
                        disabled={busy}
                        decTitle="خصم هدف"
                        incTitle="إضافة هدف"
                        highlight
                      />
                    </div>
                    <div className="rounded-lg bg-black/55 border border-white/[0.07] px-2 py-1 flex items-center justify-between gap-1">
                      <span className="font-bold text-[#a1a8b0]">أسيست</span>
                      <QuickStatStepper
                        size="sm"
                        valueLabel={p.assists}
                        onDecrement={() => void adjustPlayerStat(p, 'assists', -1)}
                        onIncrement={() => void adjustPlayerStat(p, 'assists', 1)}
                        disableDecrement={p.assists <= 0}
                        disabled={busy}
                        decTitle="خصم تمريرة"
                        incTitle="إضافة تمريرة"
                        highlight={false}
                      />
                    </div>
                  </div>
                }
                actions={
                  <>
                    <button
                      type="button"
                      onClick={() => setPlayerEditor({ player: p })}
                      className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-white/[0.07] hover:bg-[#94CB25] hover:text-black font-extrabold transition cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>

                    {otherClubs.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (isTransferring) {
                            setTransferringId(null);
                          } else {
                            setTransferringId(p.id);
                            setTransferTargetClubId(otherClubs[0]?.id ?? '');
                          }
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border font-bold transition cursor-pointer ${
                          isTransferring
                            ? 'bg-sky-500/20 border-sky-400/40 text-sky-300'
                            : 'bg-white/[0.05] border-white/10 text-[#d1d5db] hover:bg-white/10'
                        }`}
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>نقل</span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void releaseToMarket(p)}
                      className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-amber-400/10 border border-amber-400/25 text-amber-300 hover:bg-amber-400/20 font-bold transition cursor-pointer"
                    >
                      <span>إلى الانتقالات</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDeleteTarget(p)}
                      className="mr-auto w-8 h-8 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 flex items-center justify-center cursor-pointer"
                      title="حذف اللاعب"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                }
                expandedSlot={
                  isTransferring ? (
                    <div className="pt-2 border-t border-white/10 space-y-2 text-xs">
                      <span className="text-[11px] font-bold text-sky-300">نقل إلى نادي:</span>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={transferTargetClubId}
                          onChange={(e) => setTransferTargetClubId(e.target.value)}
                          className="flex-1 min-w-0 h-8 rounded-lg bg-black border border-white/15 px-2 text-[11px] outline-none focus:border-[#94CB25]"
                        >
                          {otherClubs.map((dest) => (
                            <option key={dest.id} value={dest.id}>
                              {dest.name_ar} — {dest.city}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={busy || !transferTargetClubId}
                          onClick={() => {
                            const dest = otherClubs.find((c) => c.id === transferTargetClubId);
                            if (dest) void transferOrSignPlayer(p, dest);
                          }}
                          className="px-3 h-8 rounded-lg bg-[#94CB25] text-black font-black text-[11px] shrink-0 cursor-pointer"
                        >
                          تأكيد
                        </button>
                      </div>
                    </div>
                  ) : null
                }
              />
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف اللاعب"
        message={`هل أنت متأكد من حذف اللاعب "${deleteTarget?.name_ar ?? ''}"؟`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeletePlayer}
      />
    </section>
  );
}
