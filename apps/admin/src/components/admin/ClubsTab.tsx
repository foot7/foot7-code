'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  Users
} from 'lucide-react';
import type { Club, MatchRecord, Player } from '@/lib/types';
import { ClubEditorView, type ClubEditorSection } from './ClubEditorView';
import { PlayerEditorView } from './PlayerEditorView';
import { ConfirmModal } from './UiHelpers';
import type { MutateFn } from './shared';

export interface ClubNavTarget {
  clubId: string | 'new';
  section?: ClubEditorSection;
  ts: number;
}

interface ClubsTabProps {
  clubs: Club[];
  setClubs: React.Dispatch<React.SetStateAction<Club[]>>;
  players: Player[];
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  matches?: MatchRecord[];
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  onClubSynced?: (club: Club, isEdit: boolean) => void;
  onClubDeleted?: (clubId: string) => void;
  externalClubTarget?: ClubNavTarget | null;
  onOpenMatch?: (matchId: string) => void;
}

type ClubViewState =
  | { mode: 'create' }
  | { mode: 'edit'; clubId: string; section: ClubEditorSection }
  | { mode: 'player_editor'; clubId: string; player: Player | null }
  | null;

export function ClubsTab({
  clubs,
  setClubs,
  players,
  setPlayers,
  matches = [],
  busy,
  apiMutate,
  notify,
  onClubSynced,
  onClubDeleted,
  externalClubTarget,
  onOpenMatch
}: ClubsTabProps) {
  const [search, setSearch] = useState('');
  const [showWithdrawn, setShowWithdrawn] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [activeView, setActiveView] = useState<ClubViewState>(null);
  const [deleteTarget, setDeleteTarget] = useState<Club | null>(null);
  const handledTargetTsRef = useRef<number>(0);

  useEffect(() => {
    if (externalClubTarget && externalClubTarget.ts !== handledTargetTsRef.current) {
      handledTargetTsRef.current = externalClubTarget.ts;
      if (externalClubTarget.clubId === 'new') {
        setActiveView({ mode: 'create' });
      } else {
        setActiveView({
          mode: 'edit',
          clubId: externalClubTarget.clubId,
          section: externalClubTarget.section ?? 'info'
        });
      }
    }
  }, [externalClubTarget]);

  const leagueClubs = useMemo(
    () => clubs.filter((c) => c.slug !== '__free_agent_market__'),
    [clubs]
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

  const withdrawnCount = useMemo(
    () => leagueClubs.filter((c) => c.is_active === false).length,
    [leagueClubs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leagueClubs
      .filter((c) => {
        const okActive = showWithdrawn || c.is_active !== false;
        const okText = !q || c.name_ar.toLowerCase().includes(q) || c.city.toLowerCase().includes(q);
        return okActive && okText;
      })
      .sort((a, b) => a.rank_order - b.rank_order);
  }, [leagueClubs, search, showWithdrawn]);

  const editingClub = useMemo(
    () =>
      activeView?.mode === 'edit'
        ? leagueClubs.find((c) => c.id === activeView.clubId) ?? null
        : null,
    [activeView, leagueClubs]
  );

  async function toggleClubActive(c: Club) {
    const nextActive = c.is_active === false;
    const out = await apiMutate<{ club: Club }>('/api/admin/clubs', 'PATCH', {
      id: c.id,
      is_active: nextActive
    });
    if (out?.club) {
      setClubs((prev) => prev.map((item) => (item.id === c.id ? out.club : item)));
      notify(nextActive ? `تمت استعادة ${c.name_ar} للدوري` : `تمت أرشفة ${c.name_ar} كفريق منسحب`);
    }
  }

  async function confirmDeleteClub() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const out = await apiMutate<{ deleted: boolean }>(`/api/admin/clubs?id=${target.id}`, 'DELETE');
    if (out?.deleted) {
      setClubs((prev) => prev.filter((item) => item.id !== target.id));
      onClubDeleted?.(target.id);
      if (activeView && 'clubId' in activeView && activeView.clubId === target.id) {
        setActiveView(null);
      }
      setDeleteTarget(null);
      notify(`تم حذف ${target.name_ar}`);
    }
  }

  function handleClubSaved(saved: Club, isEdit: boolean, stayInPlayers?: boolean) {
    if (onClubSynced) {
      onClubSynced(saved, isEdit);
    } else if (isEdit) {
      setClubs((prev) => prev.map((c) => (c.id === saved.id ? saved : c)));
    } else {
      setClubs((prev) => [...prev, saved]);
    }

    if (!isEdit) {
      if (stayInPlayers) {
        setActiveView({ mode: 'edit', clubId: saved.id, section: 'players' });
      } else {
        setActiveView(null);
      }
    }
  }

  // Sub-view: Full Player Add/Edit scoped directly to this Club
  if (activeView?.mode === 'player_editor') {
    const parentClub = leagueClubs.find((c) => c.id === activeView.clubId);
    return (
      <PlayerEditorView
        player={activeView.player}
        defaultClubId={activeView.clubId}
        modeContext="club"
        players={players}
        clubs={leagueClubs}
        busy={busy}
        apiMutate={apiMutate}
        notify={notify}
        backLabel={parentClub ? `العودة للاعبي ${parentClub.name_ar}` : 'العودة لقائمة النادي'}
        onBack={() =>
          setActiveView({ mode: 'edit', clubId: activeView.clubId, section: 'players' })
        }
        onSaved={(saved, wasEdit) => {
          if (wasEdit) {
            setPlayers((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
          } else {
            setPlayers((prev) => [saved, ...prev]);
          }
          setActiveView({
            mode: 'edit',
            clubId: saved.club_id && !saved.is_free_agent ? saved.club_id : activeView.clubId,
            section: 'players'
          });
        }}
        onClubCreated={(club) => onClubSynced?.(club, false)}
        onOpenClub={(cid) => setActiveView({ mode: 'edit', clubId: cid, section: 'info' })}
      />
    );
  }

  // Sub-view: Create or Edit Club (+ Club Players Squad inside)
  if (activeView?.mode === 'create' || (activeView?.mode === 'edit' && editingClub)) {
    return (
      <>
        <ClubEditorView
          club={activeView.mode === 'edit' ? editingClub : null}
          initialSection={activeView.mode === 'edit' ? activeView.section : 'info'}
          clubs={leagueClubs}
          players={players}
          setPlayers={setPlayers}
          matches={matches}
          busy={busy}
          apiMutate={apiMutate}
          notify={notify}
          onBack={() => setActiveView(null)}
          onSaved={handleClubSaved}
          onToggleActive={(c) => void toggleClubActive(c)}
          onRequestDeleteClub={(c) => setDeleteTarget(c)}
          onOpenPlayerEditor={({ player, clubId }) =>
            setActiveView({ mode: 'player_editor', clubId, player: player ?? null })
          }
          onOpenMatch={onOpenMatch}
        />

        <ConfirmModal
          open={Boolean(deleteTarget)}
          title="حذف النادي"
          message={`هل أنت متأكد من حذف نادي "${deleteTarget?.name_ar ?? ''}"؟`}
          busy={busy}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDeleteClub}
        />
      </>
    );
  }

  return (
    <section className="space-y-3.5">
      {/* Compact System Header + Unified Toolbar */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-black text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#94CB25]" />
            <span>أندية الدوري وقوائم اللاعبين ({filtered.length})</span>
          </h1>
          <p className="text-[11px] text-[#6c737c] mt-0.5">
            إدارة الأندية المشاركة وقوائم الـ 20 لاعباً الخاصة بكل نادٍ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 sm:w-52">
            <Search className="w-3.5 h-3.5 text-[#6c737c] absolute right-2.5 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث باسم النادي أو المحافظة..."
              className="w-full h-8 pr-8 pl-3 rounded-lg bg-[#050706] border border-white/[0.08] text-xs outline-none focus:border-[#94CB25]"
            />
          </div>

          {withdrawnCount > 0 ? (
            <button
              type="button"
              onClick={() => setShowWithdrawn((v) => !v)}
              className={`px-2.5 h-8 rounded-lg border text-[11px] font-bold transition cursor-pointer ${
                showWithdrawn
                  ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                  : 'bg-[#050706] border-white/[0.08] text-[#a1a8b0] hover:text-white'
              }`}
            >
              {showWithdrawn
                ? `إخفاء المنسحبين (${withdrawnCount})`
                : `المنسحبون (${withdrawnCount})`}
            </button>
          ) : null}

          <div className="hidden md:flex items-center bg-[#050706] border border-white/[0.08] rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              title="عرض جدول النظام"
              className={`h-7 px-2 rounded-md inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white/10 text-white'
                  : 'text-[#6c737c] hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">جدول</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              title="عرض شبكة البطاقات"
              className={`h-7 px-2 rounded-md inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white/10 text-white'
                  : 'text-[#6c737c] hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">بطاقات</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveView({ mode: 'create' })}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 sm:h-8 rounded-lg bg-[#94CB25] text-black text-xs font-black hover:brightness-110 transition cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة نادٍ</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-10 text-center space-y-2.5 text-xs">
          <p className="text-sm font-black text-white">لا توجد أندية مطابقة حالياً</p>
          <p className="text-[#6c737c]">
            يمكنك إضافة الأندية وتكوين قوائم اللاعبين الخاصة بكل نادٍ (بحد أقصى 20 لاعباً).
          </p>
          <button
            type="button"
            onClick={() => setActiveView({ mode: 'create' })}
            className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg bg-[#94CB25] text-black font-black cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة أول نادٍ</span>
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Phone Touch Cards (Zero horizontal table scrolling) */}
          <div className="md:hidden space-y-2.5">
            {filtered.map((c) => {
              const isWithdrawn = c.is_active === false;
              const squadCount = playersCountByClub.get(c.id) ?? 0;
              const squadPct = Math.min(100, Math.round((squadCount / 20) * 100));
              return (
                <div
                  key={`mob-club-${c.id}`}
                  className={`rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 space-y-3 ${
                    isWithdrawn ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveView({ mode: 'edit', clubId: c.id, section: 'players' })
                      }
                      className="flex items-center gap-2.5 min-w-0 text-right cursor-pointer"
                    >
                      {c.crest_url ? (
                        <img
                          src={c.crest_url}
                          alt={c.name_ar}
                          className="w-10 h-10 rounded-lg object-cover bg-black border border-white/10 shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-[#111512] border border-white/10 flex items-center justify-center text-[#94CB25] shrink-0">
                          <Shield className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-sm text-white truncate">{c.name_ar}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-black shrink-0 ${
                              isWithdrawn
                                ? 'bg-red-500/15 text-red-300'
                                : 'bg-[#94CB25]/12 text-[#94CB25]'
                            }`}
                          >
                            {isWithdrawn ? 'منسحب' : 'نشط'}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#6c737c] truncate">
                          {c.city} • {c.stadium_name}
                        </div>
                      </div>
                    </button>

                    <div className="px-2.5 py-1 rounded bg-[#050706] border border-white/[0.08] text-center shrink-0">
                      <div className="text-xs font-black text-white tabular-nums">
                        {isWithdrawn ? '—' : `#${c.rank_order}`}
                      </div>
                      <div className="text-[10px] font-bold text-[#94CB25] tabular-nums">
                        {c.points} ن
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1 bg-[#050706] border border-white/[0.06] rounded-md px-3 py-2">
                    <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                      <span className="text-[#a1a8b0]">سعة قائمة الفريق</span>
                      <span className={squadCount >= 20 ? 'text-amber-300' : 'text-[#94CB25]'}>
                        {squadCount} / 20 لاعب
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          squadCount >= 20 ? 'bg-amber-400' : 'bg-[#94CB25]'
                        }`}
                        style={{ width: `${squadPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveView({ mode: 'edit', clubId: c.id, section: 'players' })
                      }
                      className="flex-1 h-9 px-3 rounded-lg bg-[#94CB25] text-black font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>اللاعبون ({squadCount}/20)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveView({ mode: 'edit', clubId: c.id, section: 'info' })
                      }
                      className="h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white/12 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void toggleClubActive(c)}
                      className="w-9 h-9 rounded-lg bg-white/[0.04] text-amber-300 flex items-center justify-center cursor-pointer shrink-0"
                      title={isWithdrawn ? 'استعادة' : 'أرشفة'}
                    >
                      {isWithdrawn ? (
                        <RotateCcw className="w-4 h-4" />
                      ) : (
                        <Archive className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDeleteTarget(c)}
                      className="w-9 h-9 rounded-lg bg-red-500/10 text-red-400 flex items-center justify-center cursor-pointer shrink-0"
                      title="حذف النادي"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop View: Table or Dense Grid */}
          {viewMode === 'table' ? (
            <div className="hidden md:block rounded-lg bg-[#080b09] border border-white/[0.08] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right min-w-[740px]">
              <thead className="bg-[#0b0f0c] text-[#a1a8b0] border-b border-white/[0.08]">
                <tr>
                  <th className="py-2.5 px-3 w-12 text-center font-extrabold">#</th>
                  <th className="py-2.5 px-3 font-extrabold">النادي</th>
                  <th className="py-2.5 px-3 font-extrabold">المحافظة والملعب</th>
                  <th className="py-2.5 px-3 font-extrabold w-40">قائمة الفريق</th>
                  <th className="py-2.5 px-3 text-center font-extrabold">النقاط</th>
                  <th className="py-2.5 px-3 text-center font-extrabold">الحالة</th>
                  <th className="py-2.5 px-3 text-left font-extrabold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.map((c) => {
                  const isWithdrawn = c.is_active === false;
                  const squadCount = playersCountByClub.get(c.id) ?? 0;
                  const squadPct = Math.min(100, Math.round((squadCount / 20) * 100));
                  return (
                    <tr
                      key={`tbl-${c.id}`}
                      className={`hover:bg-white/[0.025] transition ${
                        isWithdrawn ? 'opacity-60' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3 text-center font-black text-[#94CB25] tabular-nums">
                        {isWithdrawn ? '—' : c.rank_order}
                      </td>
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveView({ mode: 'edit', clubId: c.id, section: 'players' })
                          }
                          className="flex items-center gap-2.5 text-right hover:text-[#94CB25] transition cursor-pointer"
                        >
                          {c.crest_url ? (
                            <img
                              src={c.crest_url}
                              alt={c.name_ar}
                              className="w-8 h-8 rounded-md object-cover bg-black border border-white/10 shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-md bg-[#111512] border border-white/10 flex items-center justify-center text-[#94CB25] shrink-0">
                              <Shield className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="font-black text-white truncate">{c.name_ar}</div>
                            <div className="text-[10.5px] text-[#6c737c] truncate">{c.name_en}</div>
                          </div>
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-[#a1a8b0]">
                        {c.city} • {c.stadium_name}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                            <span className={squadCount >= 20 ? 'text-amber-300' : 'text-[#94CB25]'}>
                              {squadCount} / 20
                            </span>
                            <span className="text-[#6c737c]">{squadPct}%</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                squadCount >= 20 ? 'bg-amber-400' : 'bg-[#94CB25]'
                              }`}
                              style={{ width: `${squadPct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex min-w-8 h-6 px-2 rounded bg-white/[0.06] items-center justify-center font-black text-white tabular-nums">
                          {c.points} ن
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-black ${
                            isWithdrawn
                              ? 'bg-red-500/15 text-red-300'
                              : 'bg-[#94CB25]/12 text-[#94CB25]'
                          }`}
                        >
                          {isWithdrawn ? 'منسحب' : 'نشط'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveView({ mode: 'edit', clubId: c.id, section: 'players' })
                            }
                            className="h-7 px-2.5 rounded-md bg-[#94CB25] text-black font-black inline-flex items-center gap-1 cursor-pointer hover:brightness-110"
                          >
                            <Users className="w-3 h-3" />
                            <span>اللاعبون</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setActiveView({ mode: 'edit', clubId: c.id, section: 'info' })
                            }
                            className="h-7 px-2.5 rounded-md bg-white/[0.06] hover:bg-white/12 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                            title="تعديل النادي"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void toggleClubActive(c)}
                            className="w-7 h-7 rounded-md bg-white/[0.04] hover:bg-amber-400/15 text-amber-300 flex items-center justify-center cursor-pointer"
                            title={isWithdrawn ? 'استعادة للدوري' : 'أرشفة كفريق منسحب'}
                          >
                            {isWithdrawn ? (
                              <RotateCcw className="w-3 h-3" />
                            ) : (
                              <Archive className="w-3 h-3" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setDeleteTarget(c)}
                            className="w-7 h-7 rounded-md bg-red-500/10 hover:bg-red-500/20 text-red-400 flex items-center justify-center cursor-pointer"
                            title="حذف النادي"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map((c) => {
            const isWithdrawn = c.is_active === false;
            const squadCount = playersCountByClub.get(c.id) ?? 0;
            return (
              <div
                key={c.id}
                className={`rounded-lg bg-[#080b09] border border-white/[0.08] hover:border-[#94CB25]/45 p-3.5 space-y-3 transition ${
                  isWithdrawn ? 'opacity-60' : ''
                }`}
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
                      <div className="flex items-center gap-1.5">
                        <span className="font-black text-sm text-white truncate">{c.name_ar}</span>
                        {isWithdrawn ? (
                          <span className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-300 text-[10px] font-bold">
                            منسحب
                          </span>
                        ) : null}
                      </div>
                      <div className="text-[11px] text-[#6c737c] truncate">
                        {c.city} • {c.stadium_name}
                      </div>
                    </div>
                  </div>

                  <div className="px-2 py-1 rounded bg-[#050706] border border-white/[0.08] text-center shrink-0">
                    <div className="text-xs font-black text-white tabular-nums">
                      {isWithdrawn ? '—' : `#${c.rank_order}`}
                    </div>
                    <div className="text-[10px] font-bold text-[#94CB25] tabular-nums">
                      {c.points} ن
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-md bg-[#050706] border border-white/[0.06] p-2 text-center text-[11px]">
                  <div>
                    <div className="text-[#6c737c] text-[10px] font-bold">القائمة</div>
                    <div className="font-black text-[#94CB25] tabular-nums">{squadCount} / 20</div>
                  </div>
                  <div>
                    <div className="text-[#6c737c] text-[10px] font-bold">النقاط</div>
                    <div className="font-black text-white tabular-nums">{c.points}</div>
                  </div>
                  <div>
                    <div className="text-[#6c737c] text-[10px] font-bold">القيمة</div>
                    <div className="font-black text-white truncate">{c.market_value}</div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-1 border-t border-white/[0.06] text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveView({ mode: 'edit', clubId: c.id, section: 'players' })
                    }
                    className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-md bg-[#94CB25] text-black font-black hover:brightness-110 transition cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>لاعبو النادي ({squadCount}/20)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setActiveView({ mode: 'edit', clubId: c.id, section: 'info' })
                    }
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md bg-white/[0.06] hover:bg-white/12 font-bold text-white transition cursor-pointer"
                    title="تعديل بيانات النادي"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>تعديل</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void toggleClubActive(c)}
                    className="w-8 h-8 rounded-md bg-white/[0.04] hover:bg-amber-400/15 text-amber-300 flex items-center justify-center cursor-pointer"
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
                    disabled={busy}
                    onClick={() => setDeleteTarget(c)}
                    className="w-8 h-8 rounded-md bg-red-500/10 hover:bg-red-500/20 text-red-400 flex items-center justify-center cursor-pointer"
                    title="حذف النادي"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
          )}
        </>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف النادي"
        message={`هل أنت متأكد من حذف نادي "${deleteTarget?.name_ar ?? ''}" وجميع لاعبيه؟`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteClub}
      />
    </section>
  );
}
