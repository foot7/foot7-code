'use client';

import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Eye,
  Film,
  MessageCircle,
  Pencil,
  Phone,
  Search,
  Shield,
  Sparkles,
  Trash2,
  UserPlus
} from 'lucide-react';
import type { Club, Player, PlayerVideoItem } from '@/lib/types';
import { PlayerEditorView } from './PlayerEditorView';
import { PlayerProfileView } from './PlayerProfileView';
import {
  AppPlayerProCard,
  buildWhatsAppUrl,
  POSITION_TABS,
  type PosFilter
} from './PlayerShared';
import { ConfirmModal } from './UiHelpers';
import type { MutateFn } from './shared';

interface TransfersMarketTabProps {
  players: Player[];
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  clubs: Club[];
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  onClubCreated?: (club: Club) => void;
  onOpenClub?: (clubId: string) => void;
}

type MarketViewState =
  | { mode: 'list' }
  | { mode: 'view'; playerId: string }
  | { mode: 'editor'; player: Player | null };

export function TransfersMarketTab({
  players,
  setPlayers,
  clubs,
  busy,
  apiMutate,
  notify,
  onClubCreated,
  onOpenClub
}: TransfersMarketTabProps) {
  const [search, setSearch] = useState('');
  const [posFilter, setPosFilter] = useState<PosFilter>('الكل');
  const [view, setView] = useState<MarketViewState>({ mode: 'list' });
  const [signingId, setSigningId] = useState<string | null>(null);
  const [signTargetClubId, setSignTargetClubId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Player | null>(null);

  const activeClubs = useMemo(
    () =>
      clubs.filter(
        (c) => c.is_active !== false && c.slug !== '__free_agent_market__'
      ),
    [clubs]
  );

  // ONLY subscribed free-agent marketing players without a club belong in Transfers Market
  const marketPlayers = useMemo(
    () =>
      players
        .filter((p) => p.is_free_agent === true || !p.club_id)
        .sort((a, b) => Number(b.match_rating ?? 0) - Number(a.match_rating ?? 0)),
    [players]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return marketPlayers.filter((p) => {
      const okPos = posFilter === 'الكل' || p.position_ar === posFilter;
      const okText =
        !q ||
        p.name_ar.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.pos_title.toLowerCase().includes(q) ||
        p.pos_code.toLowerCase().includes(q) ||
        (p.contact_phone ?? '').toLowerCase().includes(q);
      return okPos && okText;
    });
  }, [marketPlayers, posFilter, search]);

  const featuredCount = useMemo(
    () => marketPlayers.filter((p) => p.is_featured).length,
    [marketPlayers]
  );

  const avgRating = useMemo(() => {
    if (marketPlayers.length === 0) return '0.0';
    const sum = marketPlayers.reduce((acc, p) => acc + Number(p.match_rating ?? 6), 0);
    return (sum / marketPlayers.length).toFixed(1);
  }, [marketPlayers]);

  const viewingPlayer =
    view.mode === 'view' ? players.find((p) => p.id === view.playerId) ?? null : null;

  async function signPlayerToClub(player: Player, targetClub: Club) {
    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: player.id,
      club_id: targetClub.id,
      is_free_agent: false
    });
    if (out?.player) {
      setPlayers((prev) => prev.map((p) => (p.id === player.id ? out.player : p)));
      setSigningId(null);
      notify(`تم التعاقد مع ${out.player.name_ar} ونقله إلى قائمة ${targetClub.name_ar}`);
    }
  }

  async function toggleFeatured(player: Player) {
    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: player.id,
      is_featured: !player.is_featured
    });
    if (out?.player) {
      setPlayers((prev) => prev.map((p) => (p.id === player.id ? out.player : p)));
      notify(
        out.player.is_featured
          ? `تم تمييز ${out.player.name_ar} في سوق الانتقالات`
          : `تم إلغاء تمييز ${out.player.name_ar}`
      );
    }
  }

  async function adjustPlayerStat(
    player: Player,
    field: 'goals' | 'assists' | 'matches_played',
    delta: number
  ) {
    const nextValue = Math.max(0, Number(player[field] ?? 0) + delta);
    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: player.id,
      [field]: nextValue
    });
    if (out?.player) {
      setPlayers((prev) => prev.map((p) => (p.id === player.id ? out.player : p)));
    }
  }

  async function updatePlayerVideos(player: Player, nextVideos: PlayerVideoItem[]) {
    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: player.id,
      videos: nextVideos,
      video_url: nextVideos[0]?.url ?? null,
      video_title: nextVideos[0]?.title ?? null
    });
    if (out?.player) {
      setPlayers((prev) => prev.map((p) => (p.id === player.id ? out.player : p)));
      notify('تم حفظ فيديوهات اللاعب وتحديث التطبيق');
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
      if (view.mode === 'view' && view.playerId === target.id) {
        setView({ mode: 'list' });
      }
      setDeleteTarget(null);
      notify(`تم حذف ${target.name_ar} من سوق الانتقالات`);
    }
  }

  if (view.mode === 'editor') {
    return (
      <PlayerEditorView
        player={view.player}
        defaultClubId=""
        modeContext="free_agent"
        players={players}
        clubs={clubs}
        busy={busy}
        apiMutate={apiMutate}
        notify={notify}
        backLabel="العودة لسوق الانتقالات"
        onBack={() => setView({ mode: 'list' })}
        onSaved={(saved, wasEdit) => {
          if (wasEdit) {
            setPlayers((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
          } else {
            setPlayers((prev) => [saved, ...prev]);
          }
          setView({ mode: 'list' });
        }}
        onClubCreated={onClubCreated}
        onOpenClub={onOpenClub}
      />
    );
  }

  if (view.mode === 'view' && viewingPlayer) {
    return (
      <>
        <PlayerProfileView
          player={viewingPlayer}
          clubTitle={
            viewingPlayer.is_free_agent || !viewingPlayer.club_id
              ? 'متاح للتعاقد • سوق الانتقالات'
              : viewingPlayer.club_name || 'نادٍ بالدوري'
          }
          backLabel="العودة لسوق الانتقالات"
          busy={busy}
          notify={notify}
          onBack={() => setView({ mode: 'list' })}
          onEdit={() => setView({ mode: 'editor', player: viewingPlayer })}
          onDelete={() => setDeleteTarget(viewingPlayer)}
          onToggleFeatured={() => void toggleFeatured(viewingPlayer)}
          onAdjustStat={(field, delta) => void adjustPlayerStat(viewingPlayer, field, delta)}
          onUpdateVideos={(nextVideos) => updatePlayerVideos(viewingPlayer, nextVideos)}
          onOpenClub={
            viewingPlayer.club_id && !viewingPlayer.is_free_agent && onOpenClub
              ? () => onOpenClub(viewingPlayer.club_id!)
              : undefined
          }
        />

        <ConfirmModal
          open={Boolean(deleteTarget)}
          title="حذف من سوق الانتقالات"
          message={`هل أنت متأكد من حذف "${deleteTarget?.name_ar ?? ''}"؟`}
          busy={busy}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDeletePlayer}
        />
      </>
    );
  }

  return (
    <section className="space-y-4">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-l from-[#0e1610] via-[#0a0e0b] to-[#080b09] border border-white/[0.09] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-lg">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#94CB25]/15 border border-[#94CB25]/35 flex items-center justify-center text-[#94CB25]">
              <Sparkles className="w-4 h-4" />
            </span>
            <h2 className="text-base font-black text-white">
              سوق الانتقالات — اللاعبون المشتركون ({marketPlayers.length})
            </h2>
          </div>
          <p className="text-xs text-[#a1a8b0]">
            منصة تسويق اللاعبين المشتركين بدون نادٍ — يظهر هؤلاء اللاعبون مباشرة ببطاقاتهم داخل تبويب &quot;الانتقالات&quot; في التطبيق.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setView({ mode: 'editor', player: null })}
          className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-[#94CB25] text-black text-xs font-black hover:brightness-110 transition shadow-[0_4px_18px_rgba(148,203,37,0.28)] cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>إضافة لاعب مشترك للتسويق</span>
        </button>
      </div>

      {/* Quick KPI Strip */}
      <div className="grid grid-cols-3 gap-2.5 text-xs">
        <div className="rounded-2xl bg-[#0a0e0b] border border-white/[0.08] p-3.5">
          <div className="text-[#a1a8b0] text-[11px] font-bold">متاحون للتعاقد</div>
          <div className="text-xl font-black text-[#94CB25] mt-0.5 tabular-nums">
            {marketPlayers.length}
          </div>
        </div>
        <div className="rounded-2xl bg-[#0a0e0b] border border-white/[0.08] p-3.5">
          <div className="text-[#a1a8b0] text-[11px] font-bold">موثق ومميز</div>
          <div className="text-xl font-black text-white mt-0.5 tabular-nums">{featuredCount}</div>
        </div>
        <div className="rounded-2xl bg-[#0a0e0b] border border-white/[0.08] p-3.5">
          <div className="text-[#a1a8b0] text-[11px] font-bold">متوسط التقييم</div>
          <div className="text-xl font-black text-white mt-0.5 tabular-nums">
            {avgRating} <span className="text-xs text-[#94CB25]">/ 10</span>
          </div>
        </div>
      </div>

      {/* Search & Position Filter */}
      <div className="rounded-2xl bg-[#0a0e0b] border border-white/[0.08] p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
        <div className="relative flex-1 min-w-52">
          <Search className="w-3.5 h-3.5 text-[#6c737c] absolute right-3 top-3" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم اللاعب، المحافظة، المركز، أو الهاتف..."
            className="w-full h-9 pr-8 pl-3 rounded-xl bg-black border border-white/10 outline-none focus:border-[#94CB25]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {POSITION_TABS.map((pos) => (
            <button
              key={pos}
              type="button"
              onClick={() => setPosFilter(pos)}
              className={`px-3 h-8 rounded-xl font-extrabold border transition cursor-pointer ${
                posFilter === pos
                  ? 'bg-[#94CB25] text-black border-[#94CB25]'
                  : 'bg-black border-white/10 text-[#a1a8b0] hover:text-white'
              }`}
            >
              {pos}
            </button>
          ))}
        </div>
      </div>

      {/* App-Matched Pro Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#0a0e0b] border border-white/[0.08] p-10 text-center space-y-3">
          <p className="text-sm font-black text-white">
            {marketPlayers.length === 0
              ? 'لا يوجد لاعبون مشتركون في سوق الانتقالات حتى الآن'
              : 'لا توجد نتائج مطابقة لبحثك'}
          </p>
          <p className="text-xs text-[#a1a8b0]">
            {marketPlayers.length === 0
              ? 'أضف لاعبين بدون نادٍ ليظهروا بنفس بطاقة التطبيق داخل تبويب الانتقالات، بينما لاعبو الأندية يُدارون داخل صفحة كل نادٍ.'
              : 'جرّب تغيير كلمة البحث أو تصفية المركز.'}
          </p>
          {marketPlayers.length === 0 ? (
            <button
              type="button"
              onClick={() => setView({ mode: 'editor', player: null })}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-[#94CB25] text-black text-xs font-black cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>إضافة أول لاعب مشترك</span>
            </button>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {filtered.map((p) => {
            const isSigning = signingId === p.id;
            const waUrl = buildWhatsAppUrl(p.contact_phone, p.name_ar);
            return (
              <AppPlayerProCard
                key={p.id}
                player={p}
                subtitle={`${p.city} • ${p.pos_title}`}
                onCardClick={() => setView({ mode: 'view', playerId: p.id })}
                onToggleFeatured={() => void toggleFeatured(p)}
                extraMeta={
                  p.contact_phone || (p.videos?.length ?? 0) > 0 || p.video_url ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#a1a8b0] px-1">
                      {p.contact_phone ? (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3 text-[#94CB25]" />
                          <span dir="ltr">{p.contact_phone}</span>
                        </span>
                      ) : (
                        <span />
                      )}
                      {(p.videos?.length ?? 0) > 0 || p.video_url ? (
                        <span className="inline-flex items-center gap-1 text-[#94CB25] font-bold">
                          <Film className="w-3 h-3" />
                          <span>
                            {(p.videos?.length ?? 0) > 0 ? p.videos!.length : 1} فيديو
                          </span>
                        </span>
                      ) : null}
                    </div>
                  ) : null
                }
                actions={
                  <>
                    <button
                      type="button"
                      onClick={() => setView({ mode: 'view', playerId: p.id })}
                      className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-white/[0.06] hover:bg-white/10 font-bold text-white cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#94CB25]" />
                      <span>الملف</span>
                    </button>

                    {waUrl ? (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-[#25D366] text-black font-black hover:brightness-110 transition cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>واتساب</span>
                      </a>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => setView({ mode: 'editor', player: p })}
                      className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-white/[0.06] hover:bg-[#94CB25] hover:text-black font-extrabold transition cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>

                    {activeClubs.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (isSigning) {
                            setSigningId(null);
                          } else {
                            setSigningId(p.id);
                            setSignTargetClubId(activeClubs[0]?.id ?? '');
                          }
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border font-extrabold transition cursor-pointer ${
                          isSigning
                            ? 'bg-[#94CB25] text-black border-[#94CB25]'
                            : 'bg-[#94CB25]/10 border-[#94CB25]/35 text-[#94CB25] hover:bg-[#94CB25]/20'
                        }`}
                      >
                        <ArrowLeftRight className="w-3 h-3" />
                        <span>تعاقد</span>
                      </button>
                    ) : null}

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
                  isSigning ? (
                    <div className="pt-2 border-t border-white/10 space-y-2 text-xs">
                      <span className="text-[11px] font-bold text-[#94CB25] inline-flex items-center gap-1">
                        <Shield className="w-3 h-3" />
                        توقيع مع نادٍ:
                      </span>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={signTargetClubId}
                          onChange={(e) => setSignTargetClubId(e.target.value)}
                          className="flex-1 min-w-0 h-8 rounded-lg bg-black border border-white/15 px-2 text-[11px] outline-none focus:border-[#94CB25]"
                        >
                          {activeClubs.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name_ar} — {c.city}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={busy || !signTargetClubId}
                          onClick={() => {
                            const dest = activeClubs.find((c) => c.id === signTargetClubId);
                            if (dest) void signPlayerToClub(p, dest);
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
        title="حذف من سوق الانتقالات"
        message={`هل أنت متأكد من حذف اللاعب "${deleteTarget?.name_ar ?? ''}" من سوق الانتقالات؟`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeletePlayer}
      />
    </section>
  );
}
