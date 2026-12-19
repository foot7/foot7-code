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
  Trash2
} from 'lucide-react';
import type { Club, Player } from '@/lib/types';
import { normalizeStandingsList } from '@/lib/standings';
import { ClubEditorView, type ClubEditorSection } from './ClubEditorView';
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
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  onClubSynced?: (club: Club, isEdit: boolean, allClubs?: Club[]) => void;
  onClubDeleted?: (clubId: string, allClubs?: Club[]) => void;
  externalClubTarget?: ClubNavTarget | null;
}

type ClubViewState =
  | { mode: 'create' }
  | { mode: 'edit'; clubId: string; section: ClubEditorSection }
  | null;

/**
 * Dedicated module for Icon #3 ("إضافة نادي"):
 * Contains ONLY club creation, club directory, and club editing/archiving/deletion.
 */
export function ClubsTab({
  clubs,
  setClubs,
  players,
  busy,
  apiMutate,
  notify,
  onClubSynced,
  onClubDeleted,
  externalClubTarget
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
    const list = normalizeStandingsList(leagueClubs, { includeInactive: showWithdrawn })
      .sort((a, b) => {
        const tA = a.created_at ? Date.parse(a.created_at) : 0;
        const tB = b.created_at ? Date.parse(b.created_at) : 0;
        if (Number.isFinite(tB) && Number.isFinite(tA) && tB !== tA) {
          return tB - tA;
        }
        return 0;
      });
    return list.filter(
      (c) => !q || c.name_ar.toLowerCase().includes(q) || c.city.toLowerCase().includes(q)
    );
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
    const out = await apiMutate<{ club: Club; clubs?: Club[] }>('/api/admin/clubs', 'PATCH', {
      id: c.id,
      is_active: nextActive
    });
    if (out?.clubs) {
      setClubs(out.clubs.filter((item) => item.slug !== '__free_agent_market__'));
      notify(nextActive ? `تمت استعادة ${c.name_ar} للدوري` : `تمت أرشفة ${c.name_ar} كفريق منسحب`);
    } else if (out?.club) {
      setClubs((prev) => prev.map((item) => (item.id === c.id ? out.club : item)));
      notify(nextActive ? `تمت استعادة ${c.name_ar} للدوري` : `تمت أرشفة ${c.name_ar} كفريق منسحب`);
    }
  }

  async function confirmDeleteClub() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const out = await apiMutate<{ deleted: boolean; clubs?: Club[] }>(
      `/api/admin/clubs?id=${target.id}`,
      'DELETE'
    );
    if (out?.deleted) {
      if (out.clubs) {
        setClubs(out.clubs.filter((item) => item.slug !== '__free_agent_market__'));
      } else {
        setClubs((prev) => prev.filter((item) => item.id !== target.id));
      }
      onClubDeleted?.(target.id, out.clubs);
      if (activeView && 'clubId' in activeView && activeView.clubId === target.id) {
        setActiveView(null);
      }
      setDeleteTarget(null);
      notify(`تم حذف ${target.name_ar}`);
    }
  }

  function handleClubSaved(saved: Club, isEdit: boolean, allClubs?: Club[]) {
    if (onClubSynced) {
      onClubSynced(saved, isEdit, allClubs);
    } else if (allClubs) {
      setClubs(allClubs.filter((c) => c.slug !== '__free_agent_market__'));
    } else if (isEdit) {
      setClubs((prev) => prev.map((c) => (c.id === saved.id ? saved : c)));
    } else {
      setClubs((prev) => (prev.some((c) => c.id === saved.id) ? prev.map((c) => (c.id === saved.id ? saved : c)) : [saved, ...prev]));
    }
    if (!isEdit) {
      setActiveView(null);
    }
  }

  if (activeView?.mode === 'create' || (activeView?.mode === 'edit' && editingClub)) {
    return (
      <>
        <ClubEditorView
          club={activeView.mode === 'edit' ? editingClub : null}
          initialSection={activeView.mode === 'edit' ? activeView.section : 'info'}
          clubs={leagueClubs}
          busy={busy}
          apiMutate={apiMutate}
          notify={notify}
          onBack={() => setActiveView(null)}
          onSaved={handleClubSaved}
          onToggleActive={(c) => void toggleClubActive(c)}
          onRequestDeleteClub={(c) => setDeleteTarget(c)}
        />

        <ConfirmModal
          open={Boolean(deleteTarget)}
          title="حذف النادي"
          message={`هل أنت متأكد من حذف نادي "${deleteTarget?.name_ar ?? ''}" وجميع لاعبيه؟`}
          busy={busy}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDeleteClub}
        />
      </>
    );
  }

  return (
    <section className="space-y-3.5">
      {/* Compact System Header + Toolbar */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-black text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#94CB25]" />
            <span>قائمة النوادي ({filtered.length})</span>
          </h1>
          <p className="text-[11px] text-[#6c737c] mt-0.5">
            إضافة نادٍ جديد وإدارة بيانات وشعارات وصور الأندية المشاركة في الدوري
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
            <span>إضافة نادٍ جديد</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-10 text-center space-y-2.5 text-xs">
          <p className="text-sm font-black text-white">لا توجد أندية مضافة حالياً</p>
          <p className="text-[#6c737c]">اضغط على &quot;إضافة نادٍ جديد&quot; لتسجيل أول نادٍ في الدوري.</p>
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
          {/* Mobile Phone Cards */}
          <div className="md:hidden space-y-2.5">
            {filtered.map((c) => {
              const isWithdrawn = c.is_active === false;
              const squadCount = playersCountByClub.get(c.id) ?? 0;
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
                        setActiveView({ mode: 'edit', clubId: c.id, section: 'info' })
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
                      <div className="text-[11px] font-black text-[#94CB25] tabular-nums">
                        {squadCount}/20 لاعب
                      </div>
                      <div className="text-[10px] font-bold text-[#a1a8b0] tabular-nums">
                        {c.points} ن
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveView({ mode: 'edit', clubId: c.id, section: 'info' })
                      }
                      className="flex-1 h-9 px-3 rounded-lg bg-[#94CB25] text-black font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>تعديل النادي</span>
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

          {/* Desktop View: Table or Cards */}
          {viewMode === 'table' ? (
            <div className="hidden md:block rounded-lg bg-[#080b09] border border-white/[0.08] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-right min-w-[700px]">
                  <thead className="bg-[#0b0f0c] text-[#a1a8b0] border-b border-white/[0.08]">
                    <tr>
                      <th className="py-2.5 px-3 w-12 text-center font-extrabold">#</th>
                      <th className="py-2.5 px-3 font-extrabold">النادي</th>
                      <th className="py-2.5 px-3 font-extrabold">المحافظة والملعب</th>
                      <th className="py-2.5 px-3 font-extrabold text-center">اللاعبون</th>
                      <th className="py-2.5 px-3 text-center font-extrabold">القيمة السوقية</th>
                      <th className="py-2.5 px-3 text-center font-extrabold">الحالة</th>
                      <th className="py-2.5 px-3 text-left font-extrabold">إجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filtered.map((c) => {
                      const isWithdrawn = c.is_active === false;
                      const squadCount = playersCountByClub.get(c.id) ?? 0;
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
                                setActiveView({ mode: 'edit', clubId: c.id, section: 'info' })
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
                          <td className="py-2.5 px-3 text-center font-black text-[#94CB25] tabular-nums">
                            {squadCount} / 20
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold text-white">
                            {c.market_value}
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
                                  setActiveView({ mode: 'edit', clubId: c.id, section: 'info' })
                                }
                                className="h-7 px-2.5 rounded-md bg-[#94CB25] text-black font-black inline-flex items-center gap-1 cursor-pointer hover:brightness-110"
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
            <div className="hidden md:grid grid-cols-2 xl:grid-cols-3 gap-3">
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
                          {squadCount}/20
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 pt-2 border-t border-white/[0.06] text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveView({ mode: 'edit', clubId: c.id, section: 'info' })
                        }
                        className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-md bg-[#94CB25] text-black font-black hover:brightness-110 transition cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>تعديل النادي</span>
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
