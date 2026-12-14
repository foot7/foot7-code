'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Calculator,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Users
} from 'lucide-react';
import type { Club, MatchRecord, Player } from '@/lib/types';
import { ClubEditorView, type ClubEditorSection } from './ClubEditorView';
import { ConfirmModal } from './UiHelpers';
import type { MutateFn } from './shared';

export type ClubsSubPage = 'standings' | 'editor' | 'archived';

interface RecalcOptions {
  mode?: 'sort' | 'from_matches';
  qualifyCount?: number;
  playoffCount?: number;
}

export interface ClubNavTarget {
  clubId: string | 'new';
  section?: ClubEditorSection;
  ts: number;
}

interface ClubsTabProps {
  subPage?: ClubsSubPage;
  onSubPageChange?: (next: ClubsSubPage) => void;
  clubs: Club[];
  setClubs: React.Dispatch<React.SetStateAction<Club[]>>;
  players?: Player[];
  setPlayers?: React.Dispatch<React.SetStateAction<Player[]>>;
  matches?: MatchRecord[];
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  onRecalculateRanks: (opts?: RecalcOptions) => void;
  onClubSynced?: (club: Club, isEdit: boolean) => void;
  onClubDeleted?: (clubId: string) => void;
  externalClubTarget?: ClubNavTarget | null;
  onOpenPlayerEditor?: (opts: { mode: 'create' | 'edit'; player?: Player; clubId: string }) => void;
  onOpenMatch?: (matchId: string) => void;
}

type ClubViewState =
  | { mode: 'create' }
  | { mode: 'edit'; clubId: string; section: ClubEditorSection }
  | null;

export function ClubsTab({
  subPage = 'standings',
  onSubPageChange,
  clubs,
  setClubs,
  players = [],
  setPlayers,
  matches = [],
  busy,
  apiMutate,
  notify,
  onRecalculateRanks,
  onClubSynced,
  onClubDeleted,
  externalClubTarget,
  onOpenPlayerEditor,
  onOpenMatch
}: ClubsTabProps) {
  const [search, setSearch] = useState('');
  const [showWithdrawn, setShowWithdrawn] = useState(subPage === 'archived');
  const [qualifyCount, setQualifyCount] = useState(
    () => clubs.filter((c) => c.rank_zone === 'qualify').length || 1
  );
  const [playoffCount, setPlayoffCount] = useState(
    () => clubs.filter((c) => c.rank_zone === 'playoff').length
  );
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
      return;
    }

    if (subPage === 'editor') {
      setActiveView((prev) => prev ?? { mode: 'create' });
    } else if (subPage === 'archived') {
      setActiveView(null);
      setShowWithdrawn(true);
    } else {
      setActiveView(null);
      setShowWithdrawn(false);
    }
  }, [subPage, externalClubTarget]);

  const playersCountByClub = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of players) {
      map.set(p.club_id, (map.get(p.club_id) ?? 0) + 1);
    }
    return map;
  }, [players]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clubs
      .filter((c) => {
        const okActive =
          subPage === 'archived'
            ? c.is_active === false
            : showWithdrawn || c.is_active !== false;
        const okText = !q || c.name_ar.toLowerCase().includes(q) || c.city.toLowerCase().includes(q);
        return okActive && okText;
      })
      .sort((a, b) => a.rank_order - b.rank_order);
  }, [clubs, search, showWithdrawn, subPage]);

  const withdrawnCount = useMemo(
    () => clubs.filter((c) => c.is_active === false).length,
    [clubs]
  );

  const editingClub = useMemo(
    () =>
      activeView?.mode === 'edit'
        ? clubs.find((c) => c.id === activeView.clubId) ?? null
        : null,
    [activeView, clubs]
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

  async function adjustPoints(c: Club, deltaPoints: number, deltaPlayed: number, deltaWon: number) {
    const out = await apiMutate<{ club: Club }>('/api/admin/clubs', 'PATCH', {
      id: c.id,
      points: Math.max(0, c.points + deltaPoints),
      played: Math.max(0, c.played + deltaPlayed),
      won: Math.max(0, c.won + deltaWon)
    });
    if (out?.club) {
      setClubs((prev) => prev.map((item) => (item.id === c.id ? out.club : item)));
      notify(`تم تحديث رصيد ${c.name_ar} وتفريغ كاش الترتيب`);
    }
  }

  async function confirmDeleteClub() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const out = await apiMutate<{ deleted: boolean }>(`/api/admin/clubs?id=${target.id}`, 'DELETE');
    if (out?.deleted) {
      setClubs((prev) => prev.filter((item) => item.id !== target.id));
      onClubDeleted?.(target.id);
      if (activeView?.mode === 'edit' && activeView.clubId === target.id) {
        setActiveView(null);
      }
      setDeleteTarget(null);
      notify(`تم حذف ${target.name_ar}`);
    }
  }

  function openClubView(next: Exclude<ClubViewState, null>) {
    setActiveView(next);
    onSubPageChange?.('editor');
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
        openClubView({ mode: 'edit', clubId: saved.id, section: 'players' });
      } else {
        setActiveView(null);
        onSubPageChange?.('standings');
      }
    }
  }

  if (activeView?.mode === 'create' || (activeView?.mode === 'edit' && editingClub)) {
    return (
      <>
        <ClubEditorView
          club={activeView.mode === 'edit' ? editingClub : null}
          initialSection={activeView.mode === 'edit' ? activeView.section : 'info'}
          clubs={clubs}
          players={players}
          setPlayers={setPlayers}
          matches={matches}
          busy={busy}
          apiMutate={apiMutate}
          notify={notify}
          onBack={() => {
            setActiveView(null);
            onSubPageChange?.('standings');
          }}
          onSaved={handleClubSaved}
          onToggleActive={(c) => void toggleClubActive(c)}
          onRequestDeleteClub={(c) => setDeleteTarget(c)}
          onOpenPlayerEditor={onOpenPlayerEditor}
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
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-black flex items-center gap-2">
          <Trophy className="w-5 h-5 text-[#94CB25]" />
          <span>جدول الترتيب والأندية ({filtered.length})</span>
        </h2>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-48">
            <Search className="w-3.5 h-3.5 text-[#6c737c] absolute right-3 top-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث عن نادي..."
              className="w-full h-9 pr-8 pl-3 rounded-xl bg-[#0b0d0b] border border-white/10 text-xs outline-none focus:border-[#94CB25]"
            />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              onRecalculateRanks({
                mode: 'from_matches',
                qualifyCount,
                playoffCount
              })
            }
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-[#94CB25]/20 hover:text-[#94CB25] text-xs font-extrabold transition cursor-pointer"
            title="حساب النقاط وفارق الأهداف والترتيب تلقائياً من نتائج المباريات المنتهية"
          >
            <Calculator className="w-3.5 h-3.5 text-[#94CB25]" />
            <span>احتساب من المباريات</span>
          </button>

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
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-extrabold cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#94CB25]" />
            <span>فرز الترتيب</span>
          </button>

          <button
            type="button"
            onClick={() => openClubView({ mode: 'create' })}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#94CB25] text-black text-xs font-black hover:brightness-110 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة نادٍ</span>
          </button>
        </div>
      </div>

      {/* Flexible Qualification & Archive Settings Bar */}
      <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[#a1a8b0] font-bold">نطاقات التأهل عند الفرز:</span>
          <label className="inline-flex items-center gap-1.5">
            <span className="text-[#94CB25] font-bold">متأهل</span>
            <input
              type="number"
              min={0}
              max={20}
              value={qualifyCount}
              onChange={(e) => setQualifyCount(Math.max(0, Number(e.target.value) || 0))}
              className="w-12 h-7 rounded-lg bg-black border border-white/15 text-center font-black"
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
              className="w-12 h-7 rounded-lg bg-black border border-white/15 text-center font-black"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={() => setShowWithdrawn((v) => !v)}
          className={`px-3 py-1 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
            showWithdrawn
              ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
              : 'bg-black border-white/10 text-[#a1a8b0] hover:text-white'
          }`}
        >
          {showWithdrawn
            ? `إخفاء المنسحبين (${withdrawnCount})`
            : `عرض المنسحبين (${withdrawnCount})`}
        </button>
      </div>

      {/* Mobile Cards View */}
      <div className="md:hidden space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-6 text-center text-xs text-[#a1a8b0]">
            لا توجد أندية مطابقة — يمكنك إضافة نادٍ جديد من زر &quot;إضافة نادٍ&quot;
          </div>
        ) : (
          filtered.map((c) => {
            const drawn = Math.max(0, c.points - c.won * 3);
            const lost = Math.max(0, c.played - c.won - drawn);
            const isWithdrawn = c.is_active === false;
            const squadCount = playersCountByClub.get(c.id) ?? 0;
            return (
              <div
                key={`mob-${c.id}`}
                onClick={() => openClubView({ mode: 'edit', clubId: c.id, section: 'info' })}
                className={`rounded-2xl bg-[#0b0d0b] border border-white/10 hover:border-[#94CB25]/45 p-3.5 space-y-3 transition cursor-pointer ${
                  isWithdrawn ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center text-xs font-black text-[#94CB25] shrink-0">
                      {isWithdrawn ? '—' : c.rank_order}
                    </span>
                    {c.crest_url ? (
                      <img
                        src={c.crest_url}
                        alt={c.name_ar}
                        className="w-8 h-8 rounded-lg object-cover bg-black shrink-0"
                      />
                    ) : null}
                    <div className="min-w-0">
                      <div className="font-black text-sm text-white truncate">{c.name_ar}</div>
                      <div className="text-[11px] text-[#a1a8b0] truncate">
                        {c.city} • {c.played} لعب ({c.won}/{drawn}/{lost})
                      </div>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <div className="text-base font-black text-[#94CB25] tabular-nums">{c.points} ن</div>
                    <div className="text-[10px] font-bold text-[#a1a8b0]" dir="ltr">
                      {c.goal_diff}
                    </div>
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => adjustPoints(c, 3, 1, 1)}
                      className="px-2.5 py-1 rounded-lg bg-[#94CB25] text-black font-black text-[11px]"
                    >
                      +3 ف
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => adjustPoints(c, 1, 1, 0)}
                      className="px-2.5 py-1 rounded-lg bg-white/10 font-bold text-[11px]"
                    >
                      +1 ت
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => adjustPoints(c, 0, 1, 0)}
                      className="px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 font-bold text-[11px] text-[#a1a8b0]"
                    >
                      +0 خ
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openClubView({ mode: 'edit', clubId: c.id, section: 'players' })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] font-bold"
                    >
                      <Users className="w-3 h-3 text-[#94CB25]" />
                      <span>{squadCount}</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => toggleClubActive(c)}
                      className="p-1.5 rounded-lg bg-white/5 text-amber-300"
                    >
                      {isWithdrawn ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => openClubView({ mode: 'edit', clubId: c.id, section: 'info' })}
                      className="p-1.5 rounded-lg bg-white/10 text-white"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDeleteTarget(c)}
                      className="p-1.5 rounded-lg bg-red-500/10 text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table View */}
      <div className="hidden md:block rounded-2xl bg-[#0b0d0b] border border-white/10 overflow-x-auto">
        <table className="w-full text-xs text-right min-w-[700px]">
          <thead className="bg-[#121512] text-[#a1a8b0]">
            <tr>
              <th className="p-3">#</th>
              <th className="p-3">النادي</th>
              <th className="p-3">المحافظة</th>
              <th className="p-3">اللاعبون</th>
              <th className="p-3">لعب (ف/ت/خ)</th>
              <th className="p-3">+/-</th>
              <th className="p-3">النطاق</th>
              <th className="p-3">النقاط</th>
              <th className="p-3">إدارة سريعة</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-[#a1a8b0]">
                  لا توجد أندية مطابقة — يمكنك إضافة نادٍ جديد من زر &quot;إضافة نادٍ&quot;
                </td>
              </tr>
            ) : (
              filtered.map((c) => {
                const drawn = Math.max(0, c.points - c.won * 3);
                const lost = Math.max(0, c.played - c.won - drawn);
                const isWithdrawn = c.is_active === false;
                const squadCount = playersCountByClub.get(c.id) ?? 0;
                return (
                  <tr
                    key={c.id}
                    onClick={() => openClubView({ mode: 'edit', clubId: c.id, section: 'info' })}
                    className={`border-t border-white/10 hover:bg-white/[0.03] transition cursor-pointer ${
                      isWithdrawn ? 'opacity-55' : ''
                    }`}
                  >
                    <td className="p-3 font-black">{isWithdrawn ? '—' : c.rank_order}</td>
                    <td className="p-3 font-black">
                      <div className="flex items-center gap-2">
                        {c.crest_url ? (
                          <img
                            src={c.crest_url}
                            alt={c.name_ar}
                            className="w-6 h-6 rounded-md object-cover bg-black"
                          />
                        ) : null}
                        <span>{c.name_ar}</span>
                        {isWithdrawn ? (
                          <span className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-300 text-[10px]">
                            منسحب
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="p-3 text-[#a1a8b0]">{c.city}</td>
                    <td className="p-3" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => openClubView({ mode: 'edit', clubId: c.id, section: 'players' })}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/5 hover:bg-[#94CB25]/15 hover:text-[#94CB25] border border-white/10 text-[11px] font-bold transition cursor-pointer"
                        title="عرض وإضافة لاعبي الفريق"
                      >
                        <Users className="w-3 h-3" />
                        <span>{squadCount}</span>
                      </button>
                    </td>
                    <td className="p-3 text-[#a1a8b0] tabular-nums">
                      {c.played} ({c.won}/{drawn}/{lost})
                    </td>
                    <td className="p-3 font-bold text-[#94CB25]" dir="ltr">
                      {c.goal_diff}
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          c.rank_zone === 'qualify'
                            ? 'bg-[#94CB25]/15 text-[#94CB25]'
                            : c.rank_zone === 'playoff'
                            ? 'bg-amber-400/15 text-amber-300'
                            : 'bg-white/5 text-[#a1a8b0]'
                        }`}
                      >
                        {c.rank_zone === 'qualify'
                          ? 'صدارة'
                          : c.rank_zone === 'playoff'
                          ? 'ملحق'
                          : 'عادي'}
                      </span>
                    </td>
                    <td className="p-3 font-black text-white tabular-nums">{c.points}</td>
                    <td className="p-3 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => adjustPoints(c, 3, 1, 1)}
                        className="px-2 py-1 rounded-lg bg-[#94CB25] text-black font-black text-[11px]"
                        title="تسجيل فوز (+3 نقاط و+1 لعب)"
                      >
                        +3 ف
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => adjustPoints(c, 1, 1, 0)}
                        className="px-2 py-1 rounded-lg bg-white/10 font-bold text-[11px]"
                        title="تسجيل تعادل (+1 نقطة و+1 لعب)"
                      >
                        +1 ت
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => adjustPoints(c, 0, 1, 0)}
                        className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 font-bold text-[11px] text-[#a1a8b0]"
                        title="تسجيل خسارة (+1 لعب)"
                      >
                        +0 خ
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => toggleClubActive(c)}
                        className={`p-1.5 rounded-lg ${
                          isWithdrawn
                            ? 'bg-[#94CB25]/15 text-[#94CB25]'
                            : 'bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                        }`}
                        title={isWithdrawn ? 'إعادة تنشيط النادي' : 'أرشفة كفريق منسحب (حفظ التاريخ)'}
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
                        onClick={() => openClubView({ mode: 'edit', clubId: c.id, section: 'info' })}
                        className="p-1.5 rounded-lg bg-white/10 text-white hover:bg-white/20"
                        title="فتح صفحة النادي"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setDeleteTarget(c)}
                        className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20"
                        title="حذف النادي نهائياً"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف النادي"
        message={`هل أنت متأكد من حذف نادي "${deleteTarget?.name_ar ?? ''}"؟`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteClub}
      />
    </section>
  );
}
