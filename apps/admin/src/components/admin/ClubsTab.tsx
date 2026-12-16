'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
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
    <section className="space-y-4">
      <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#94CB25]" />
            <h2 className="text-base font-black text-white">
              أندية الدوري ولاعبوها ({filtered.length})
            </h2>
          </div>
          <p className="text-xs text-[#a1a8b0]">
            إدارة الأندية المشاركة في الدوري وإضافة وإزالة لاعبي كل نادٍ من داخل صفحة النادي.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-52">
            <Search className="w-3.5 h-3.5 text-[#6c737c] absolute right-3 top-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث باسم النادي أو المحافظة..."
              className="w-full h-9 pr-8 pl-3 rounded-xl bg-black border border-white/10 text-xs outline-none focus:border-[#94CB25]"
            />
          </div>

          {withdrawnCount > 0 ? (
            <button
              type="button"
              onClick={() => setShowWithdrawn((v) => !v)}
              className={`px-3 h-9 rounded-xl border text-xs font-bold transition cursor-pointer ${
                showWithdrawn
                  ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                  : 'bg-black border-white/10 text-[#a1a8b0] hover:text-white'
              }`}
            >
              {showWithdrawn
                ? `إخفاء المنسحبين (${withdrawnCount})`
                : `المنسحبون (${withdrawnCount})`}
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setActiveView({ mode: 'create' })}
            className="flex items-center gap-1.5 px-4 h-9 rounded-xl bg-[#94CB25] text-black text-xs font-black hover:brightness-110 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة نادٍ</span>
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-10 text-center space-y-3">
          <p className="text-sm font-black text-white">لا توجد أندية مطابقة حالياً</p>
          <p className="text-xs text-[#a1a8b0]">
            يمكنك إضافة الأندية وتكوين قوائم اللاعبين الخاصة بكل نادٍ بسهولة.
          </p>
          <button
            type="button"
            onClick={() => setActiveView({ mode: 'create' })}
            className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-[#94CB25] text-black text-xs font-black cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة أول نادٍ</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {filtered.map((c) => {
            const isWithdrawn = c.is_active === false;
            const squadCount = playersCountByClub.get(c.id) ?? 0;
            return (
              <div
                key={c.id}
                className={`group rounded-[20px] bg-gradient-to-b from-[#0b120d] via-[#080b09] to-[#050706] border border-white/[0.13] hover:border-[#94CB25]/55 overflow-hidden flex flex-col justify-between transition shadow-[0_12px_30px_rgba(0,0,0,0.5)] ${
                  isWithdrawn ? 'opacity-60' : ''
                }`}
              >
                <div className="p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      {c.crest_url ? (
                        <img
                          src={c.crest_url}
                          alt={c.name_ar}
                          className="w-14 h-14 rounded-2xl object-cover bg-black border-2 border-[#94CB25]/45 shadow-[0_0_14px_rgba(148,203,37,0.18)] shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-2xl bg-[#111811] border-2 border-[#94CB25]/35 flex items-center justify-center text-[#94CB25] shadow-[0_0_14px_rgba(148,203,37,0.12)] shrink-0">
                          <Shield className="w-6 h-6" />
                        </div>
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-[15px] text-white truncate">
                            {c.name_ar}
                          </span>
                          {isWithdrawn ? (
                            <span className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-300 text-[10px] font-bold">
                              منسحب
                            </span>
                          ) : null}
                        </div>
                        <div className="text-[11px] font-bold text-[#a1a8b0] truncate">
                          {c.city} • {c.stadium_name}
                        </div>
                      </div>
                    </div>

                    <div className="w-11 h-11 rounded-full border-2 border-[#94CB25]/70 bg-black/70 flex flex-col items-center justify-center shrink-0">
                      <span className="text-xs font-black text-white leading-none tabular-nums">
                        {isWithdrawn ? '—' : `#${c.rank_order}`}
                      </span>
                      <span className="text-[9px] font-bold text-[#94CB25] mt-0.5 tabular-nums">
                        {c.points} ن
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-black/70 border border-white/[0.07] p-2.5 text-center text-[11px]">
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

                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/[0.08] text-xs">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveView({ mode: 'edit', clubId: c.id, section: 'players' })
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl bg-[#94CB25] text-black font-black hover:brightness-110 transition cursor-pointer"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>لاعبو النادي ({squadCount}/20)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setActiveView({ mode: 'edit', clubId: c.id, section: 'info' })
                      }
                      className="inline-flex items-center gap-1 h-9 px-3 rounded-xl bg-white/[0.07] hover:bg-white/15 font-extrabold text-white transition cursor-pointer"
                      title="تعديل بيانات النادي"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void toggleClubActive(c)}
                      className="w-9 h-9 rounded-xl bg-white/[0.05] hover:bg-amber-400/15 text-amber-300 flex items-center justify-center cursor-pointer"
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
                      className="w-9 h-9 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 flex items-center justify-center cursor-pointer"
                      title="حذف النادي"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="h-[2.5px] w-3/5 mx-auto rounded-t-full bg-[#94CB25]/75 group-hover:bg-[#94CB25] shadow-[0_0_12px_rgba(148,203,37,0.7)] transition" />
              </div>
            );
          })}
        </div>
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
