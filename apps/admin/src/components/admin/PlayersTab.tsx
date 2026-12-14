'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  Eye,
  LayoutGrid,
  Pencil,
  RotateCcw,
  Search,
  Table2,
  Trash2,
  UserPlus
} from 'lucide-react';
import { computePlayerRating10, getRatingBadgeMeta } from '@/lib/player-rating';
import type { Club, Player } from '@/lib/types';
import { PlayerEditorView } from './PlayerEditorView';
import { PlayerProfileView } from './PlayerProfileView';
import {
  PlayerAvatar,
  POSITION_TABS,
  type PosFilter,
  positionBadgeStyle
} from './PlayerShared';
import { PlayerLeadersView, PlayerTransfersView } from './PlayerTransfersView';
import { ConfirmModal } from './UiHelpers';
import type { MutateFn } from './shared';

export type PlayersSubPage = 'list' | 'editor' | 'transfers' | 'leaders';

export interface PlayerNavTarget {
  mode: 'create' | 'edit' | 'view';
  playerId?: string;
  clubId?: string;
  returnToClubId?: string;
  ts: number;
}

interface PlayersTabProps {
  subPage?: PlayersSubPage;
  onSubPageChange?: (next: PlayersSubPage) => void;
  players: Player[];
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  clubs: Club[];
  clubNameById: Map<string, string>;
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  externalPlayerTarget?: PlayerNavTarget | null;
  onClubCreated?: (club: Club) => void;
  onOpenClub?: (clubId: string) => void;
  onReturnToClub?: (clubId: string) => void;
}

type ViewMode = 'grid' | 'table';
type EditorState =
  | { open: false }
  | { open: true; player: Player | null; defaultClubId: string; returnToClubId?: string };

export function PlayersTab({
  subPage = 'list',
  onSubPageChange,
  players,
  setPlayers,
  clubs,
  clubNameById,
  busy,
  apiMutate,
  notify,
  externalPlayerTarget,
  onClubCreated,
  onOpenClub,
  onReturnToClub
}: PlayersTabProps) {
  const [search, setSearch] = useState('');
  const [clubFilter, setClubFilter] = useState('all');
  const [posFilter, setPosFilter] = useState<PosFilter>('الكل');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [visibleLimit, setVisibleLimit] = useState(24);

  const [viewingPlayerId, setViewingPlayerId] = useState<string | null>(null);
  const [editorState, setEditorState] = useState<EditorState>({ open: false });
  const [deleteTarget, setDeleteTarget] = useState<Player | null>(null);
  const handledTargetTsRef = useRef<number>(0);

  useEffect(() => {
    if (externalPlayerTarget && externalPlayerTarget.ts !== handledTargetTsRef.current) {
      handledTargetTsRef.current = externalPlayerTarget.ts;
      if (externalPlayerTarget.mode === 'view' && externalPlayerTarget.playerId) {
        setEditorState({ open: false });
        setViewingPlayerId(externalPlayerTarget.playerId);
        return;
      }
      if (externalPlayerTarget.mode === 'edit' && externalPlayerTarget.playerId) {
        const target = players.find((p) => p.id === externalPlayerTarget.playerId) ?? null;
        if (target) {
          setViewingPlayerId(null);
          setEditorState({
            open: true,
            player: target,
            defaultClubId: target.club_id,
            returnToClubId: externalPlayerTarget.returnToClubId
          });
          return;
        }
      }
      setViewingPlayerId(null);
      setEditorState({
        open: true,
        player: null,
        defaultClubId: externalPlayerTarget.clubId ?? clubs[0]?.id ?? '',
        returnToClubId: externalPlayerTarget.returnToClubId
      });
      return;
    }

    if (subPage === 'editor') {
      setViewingPlayerId(null);
      setEditorState((prev) =>
        prev.open
          ? prev
          : {
              open: true,
              player: null,
              defaultClubId: clubFilter === 'all' ? clubs[0]?.id ?? '' : clubFilter
            }
      );
    } else if (subPage === 'transfers' || subPage === 'leaders') {
      setViewingPlayerId(null);
      setEditorState({ open: false });
    } else {
      setEditorState({ open: false });
    }
  }, [subPage, externalPlayerTarget, clubs, clubFilter, players]);

  useEffect(() => {
    setVisibleLimit(24);
  }, [search, clubFilter, posFilter]);

  const viewingPlayer = useMemo(
    () => (viewingPlayerId ? players.find((p) => p.id === viewingPlayerId) ?? null : null),
    [players, viewingPlayerId]
  );

  const filtered = useMemo(() => {
    const rawQ = search.trim().toLowerCase();
    const numQ = rawQ.replace(/^#/, '');
    return players.filter((p) => {
      if (clubFilter !== 'all' && p.club_id !== clubFilter) return false;
      if (posFilter !== 'الكل' && p.position_ar !== posFilter) return false;
      if (!rawQ) return true;
      const clubLabel = (p.club_name || clubNameById.get(p.club_id) || '').toLowerCase();
      return (
        p.name_ar.toLowerCase().includes(rawQ) ||
        clubLabel.includes(rawQ) ||
        p.pos_title.toLowerCase().includes(rawQ) ||
        String(p.shirt_number) === numQ
      );
    });
  }, [players, search, clubFilter, posFilter, clubNameById]);

  const displayedPlayers = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit]
  );

  const hasActiveFilters = Boolean(search.trim()) || clubFilter !== 'all' || posFilter !== 'الكل';

  function resetFilters() {
    setSearch('');
    setClubFilter('all');
    setPosFilter('الكل');
  }

  function resolveClubTitle(p: Player): string {
    return p.club_name || clubNameById.get(p.club_id) || 'بدون نادٍ';
  }

  async function patchPlayerQuick(p: Player, patch: Partial<Player>, msg: string) {
    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: p.id,
      ...patch
    });
    if (out?.player) {
      setPlayers((prev) => prev.map((item) => (item.id === p.id ? { ...item, ...out.player } : item)));
      notify(msg);
    }
  }

  async function adjustPlayerStat(
    p: Player,
    field: 'goals' | 'assists' | 'matches_played',
    delta: number
  ) {
    const nextVal = Math.max(0, (p[field] ?? 0) + delta);
    if (nextVal === p[field]) return;
    const labelMap: Record<typeof field, string> = {
      goals: 'أهداف',
      assists: 'تمريرات',
      matches_played: 'مباريات'
    };
    const nextRating = computePlayerRating10({
      goals: field === 'goals' ? nextVal : p.goals,
      assists: field === 'assists' ? nextVal : p.assists,
      matches_played: field === 'matches_played' ? nextVal : p.matches_played,
      position_ar: p.position_ar
    });
    await patchPlayerQuick(
      p,
      { [field]: nextVal },
      `تم تحديث ${labelMap[field]} ${p.name_ar} (التقييم: ${nextRating.toFixed(1)}/10)`
    );
  }

  async function handleRecalculateAllRatings() {
    const out = await apiMutate<{ updatedCount: number; players: Player[] }>(
      '/api/admin/players/bulk',
      'POST',
      { action: 'recalculate_ratings' }
    );
    if (out?.players) {
      const updatedMap = new Map(out.players.map((p) => [p.id, p]));
      setPlayers((prev) => prev.map((p) => updatedMap.get(p.id) ?? p));
      notify(`تمت إعادة احتساب التقييم من 10 لعدد ${out.updatedCount} لاعب`);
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
      setPlayers((prev) => prev.filter((item) => item.id !== target.id));
      if (viewingPlayerId === target.id) setViewingPlayerId(null);
      setDeleteTarget(null);
      notify(`تم حذف ${target.name_ar}`);
    }
  }

  function openEditorFor(nextState: Extract<EditorState, { open: true }>) {
    setViewingPlayerId(null);
    setEditorState(nextState);
    onSubPageChange?.('editor');
  }

  function handleFormSaved(saved: Player, isEdit: boolean) {
    if (isEdit) {
      setPlayers((prev) => prev.map((item) => (item.id === saved.id ? { ...item, ...saved } : item)));
    } else {
      setPlayers((prev) => [saved, ...prev]);
    }
    const returnClubId = editorState.open ? editorState.returnToClubId : undefined;
    setEditorState({ open: false });
    if (returnClubId && onReturnToClub) {
      onReturnToClub(returnClubId);
    } else {
      onSubPageChange?.('list');
    }
  }

  function handleEditorBack() {
    const returnClubId = editorState.open ? editorState.returnToClubId : undefined;
    setEditorState({ open: false });
    if (returnClubId && onReturnToClub) {
      onReturnToClub(returnClubId);
    } else {
      onSubPageChange?.('list');
    }
  }

  return (
    <section className="space-y-4">
      {subPage === 'transfers' ? (
        <PlayerTransfersView
          players={players}
          setPlayers={setPlayers}
          clubs={clubs}
          clubNameById={clubNameById}
          busy={busy}
          apiMutate={apiMutate}
          notify={notify}
          onOpenPlayer={(playerId) => {
            onSubPageChange?.('list');
            setViewingPlayerId(playerId);
          }}
          onOpenClub={onOpenClub}
        />
      ) : subPage === 'leaders' ? (
        <PlayerLeadersView
          players={players}
          clubNameById={clubNameById}
          busy={busy}
          onRecalculateAll={() => void handleRecalculateAllRatings()}
          onOpenPlayer={(playerId) => {
            onSubPageChange?.('list');
            setViewingPlayerId(playerId);
          }}
          onOpenClub={onOpenClub}
        />
      ) : editorState.open ? (
        <PlayerEditorView
          player={editorState.player}
          defaultClubId={editorState.defaultClubId}
          players={players}
          clubs={clubs}
          busy={busy}
          apiMutate={apiMutate}
          notify={notify}
          backLabel={editorState.returnToClubId ? 'العودة لصفحة النادي' : 'العودة لقائمة اللاعبين'}
          onBack={handleEditorBack}
          onSaved={handleFormSaved}
          onClubCreated={onClubCreated}
          onOpenClub={onOpenClub}
        />
      ) : viewingPlayer ? (
        <PlayerProfileView
          player={viewingPlayer}
          clubTitle={resolveClubTitle(viewingPlayer)}
          busy={busy}
          onBack={() => setViewingPlayerId(null)}
          onEdit={() =>
            openEditorFor({
              open: true,
              player: viewingPlayer,
              defaultClubId: viewingPlayer.club_id
            })
          }
          onDelete={() => setDeleteTarget(viewingPlayer)}
          onToggleFeatured={() =>
            void patchPlayerQuick(
              viewingPlayer,
              { is_featured: !viewingPlayer.is_featured },
              viewingPlayer.is_featured
                ? `تمت إزالة ${viewingPlayer.name_ar} من المميزين`
                : `تم تمييز ${viewingPlayer.name_ar} في التطبيق`
            )
          }
          onAdjustStat={(field, delta) => void adjustPlayerStat(viewingPlayer, field, delta)}
          onOpenClub={onOpenClub ? () => onOpenClub(viewingPlayer.club_id) : undefined}
        />
      ) : (
        <>
          {/* Clean Header + Filters */}
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-black text-white">اللاعبون</h2>
                <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-xs font-extrabold text-[#94CB25] tabular-nums">
                  {filtered.length}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy || players.length === 0}
                  onClick={() => void handleRecalculateAllRatings()}
                  className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs font-bold text-[#d1d5db] transition cursor-pointer"
                  title="إعادة احتساب التقييم من 10 لجميع اللاعبين"
                >
                  <Calculator className="w-3.5 h-3.5 text-[#94CB25]" />
                  <span>تحديث التقييم</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    openEditorFor({
                      open: true,
                      player: null,
                      defaultClubId: clubFilter === 'all' ? clubs[0]?.id ?? '' : clubFilter
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-[#94CB25] text-black text-xs font-black hover:brightness-110 transition cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>إضافة لاعب</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
              <div className="relative w-full sm:flex-1 sm:min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-[#6c737c] absolute right-3 top-2.5" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث بالاسم، النادي، رقم القميص..."
                  className="w-full h-9 pr-8 pl-3 rounded-xl bg-black border border-white/10 text-xs outline-none focus:border-[#94CB25]"
                />
              </div>

              <select
                value={clubFilter}
                onChange={(e) => setClubFilter(e.target.value)}
                className="w-full sm:w-auto h-9 rounded-xl bg-black border border-white/10 px-3 text-xs outline-none focus:border-[#94CB25]"
              >
                <option value="all">كل الأندية</option>
                {clubs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_ar}
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap items-center gap-1">
                {POSITION_TABS.map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setPosFilter(pos)}
                    className={`px-3 h-9 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                      posFilter === pos
                        ? 'bg-[#94CB25] text-black'
                        : 'bg-white/5 text-[#a1a8b0] hover:bg-white/10'
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>

              <div className="flex bg-black border border-white/10 p-0.5 rounded-xl text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`px-2.5 h-8 rounded-lg flex items-center gap-1 font-bold transition cursor-pointer ${
                    viewMode === 'grid' ? 'bg-white/15 text-white' : 'text-[#a1a8b0]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>بطاقات</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`px-2.5 h-8 rounded-lg flex items-center gap-1 font-bold transition cursor-pointer ${
                    viewMode === 'table' ? 'bg-white/15 text-white' : 'text-[#a1a8b0]'
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" />
                  <span>جدول</span>
                </button>
              </div>

              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  title="إعادة ضبط البحث"
                  className="h-9 px-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-[#a1a8b0] hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </div>
          </div>

          {/* Players Grid or Table */}
          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-10 text-center space-y-3">
              <div className="text-sm font-black text-[#a1a8b0]">
                لا يوجد لاعبون مطابقون لبحثك
              </div>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 rounded-xl bg-[#94CB25] text-black text-xs font-black"
                >
                  عرض جميع اللاعبين
                </button>
              ) : null}
            </div>
          ) : viewMode === 'table' ? (
            <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 overflow-x-auto">
              <table className="w-full text-xs min-w-[640px]">
                <thead className="bg-black/60 text-[#a1a8b0] border-b border-white/10">
                  <tr>
                    <th className="p-3 text-right">اللاعب</th>
                    <th className="p-3 text-right">النادي</th>
                    <th className="p-3 text-center">المركز</th>
                    <th className="p-3 text-center">مباريات</th>
                    <th className="p-3 text-center">أهداف</th>
                    <th className="p-3 text-center">أسيست</th>
                    <th className="p-3 text-center">التقييم</th>
                    <th className="p-3 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {displayedPlayers.map((p) => {
                    const ratingNum = Number(p.match_rating ?? 6.0);
                    const ratingMeta = getRatingBadgeMeta(ratingNum);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setViewingPlayerId(p.id)}
                        className="hover:bg-white/[0.04] transition cursor-pointer"
                      >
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
                          <span className={onOpenClub ? 'hover:text-[#94CB25] underline-offset-4 hover:underline cursor-pointer' : ''}>
                            {resolveClubTitle(p)}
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
                        <td className="p-3 text-center font-black text-[#94CB25] tabular-nums">
                          {p.goals}
                        </td>
                        <td className="p-3 text-center font-bold tabular-nums">{p.assists}</td>
                        <td className="p-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-lg border font-black tabular-nums ${ratingMeta.cls}`}
                          >
                            {ratingNum.toFixed(1)}
                          </span>
                        </td>
                        <td className="p-3">
                          <div
                            className="flex items-center justify-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => setViewingPlayerId(p.id)}
                              title="معلومات اللاعب"
                              className="p-1.5 rounded-lg bg-white/10 hover:bg-[#94CB25] hover:text-black transition"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                openEditorFor({
                                  open: true,
                                  player: p,
                                  defaultClubId: p.club_id
                                })
                              }
                              title="تعديل"
                              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setDeleteTarget(p)}
                              title="حذف"
                              className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {displayedPlayers.map((p) => {
                const ratingNum = Number(p.match_rating ?? 6.0);
                const ratingMeta = getRatingBadgeMeta(ratingNum);
                return (
                  <div
                    key={p.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setViewingPlayerId(p.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setViewingPlayerId(p.id);
                      }
                    }}
                    className="group rounded-2xl bg-[#0b0d0b] border border-white/10 hover:border-[#94CB25]/50 p-4 space-y-3.5 transition cursor-pointer text-right"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar player={p} size="md" />
                        <div className="min-w-0 space-y-1">
                          <h4 className="font-black text-sm text-white truncate group-hover:text-[#94CB25] transition">
                            {p.name_ar}
                          </h4>
                          <div className="text-[11px] font-bold text-[#a1a8b0] truncate">
                            {onOpenClub ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenClub(p.club_id);
                                }}
                                className="hover:text-[#94CB25] transition cursor-pointer"
                              >
                                {resolveClubTitle(p)}
                              </button>
                            ) : (
                              resolveClubTitle(p)
                            )}{' '}
                            • #{p.shirt_number}
                          </div>
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-black ${positionBadgeStyle(
                              p.position_ar
                            )}`}
                          >
                            {p.pos_code} • {p.position_ar}
                          </span>
                        </div>
                      </div>

                      <div className={`px-2.5 py-1 rounded-xl border text-center shrink-0 ${ratingMeta.cls}`}>
                        <div className="text-xs font-black tabular-nums">
                          {ratingNum.toFixed(1)}
                          <span className="text-[10px] opacity-75">/10</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-black/70 border border-white/[0.08] py-2">
                        <div className="text-[10px] text-[#6c737c] font-bold">المباريات</div>
                        <div className="text-sm font-black text-white tabular-nums mt-0.5">
                          {p.matches_played}
                        </div>
                      </div>
                      <div className="rounded-xl bg-black/70 border border-white/[0.08] py-2">
                        <div className="text-[10px] text-[#6c737c] font-bold">الأهداف</div>
                        <div className="text-sm font-black text-[#94CB25] tabular-nums mt-0.5">
                          {p.goals}
                        </div>
                      </div>
                      <div className="rounded-xl bg-black/70 border border-white/[0.08] py-2">
                        <div className="text-[10px] text-[#6c737c] font-bold">الأسيست</div>
                        <div className="text-sm font-black text-white tabular-nums mt-0.5">
                          {p.assists}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-white/[0.08] text-[11px]">
                      <span className="inline-flex items-center gap-1 font-extrabold text-[#94CB25]">
                        <span>معلومات اللاعب</span>
                        <ArrowLeft className="w-3 h-3" />
                      </span>

                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            openEditorFor({
                              open: true,
                              player: p,
                              defaultClubId: p.club_id
                            })
                          }
                          title="تعديل"
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-[#a1a8b0] hover:text-white transition cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setDeleteTarget(p)}
                          title="حذف"
                          className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {filtered.length > visibleLimit ? (
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setVisibleLimit((v) => v + 24)}
                className="px-4 h-9 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-extrabold cursor-pointer"
              >
                عرض المزيد ({filtered.length - visibleLimit} متبقٍ)
              </button>
            </div>
          ) : null}
        </>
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
