'use client';

import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BadgeCheck,
  Eye,
  Pencil,
  Phone,
  Search,
  Shield,
  Sparkles,
  Trash2,
  UserPlus
} from 'lucide-react';
import { getRatingBadgeMeta } from '@/lib/player-rating';
import type { Club, Player } from '@/lib/types';
import { PlayerEditorView } from './PlayerEditorView';
import { PlayerProfileView } from './PlayerProfileView';
import {
  PlayerAvatar,
  POSITION_TABS,
  type PosFilter,
  positionBadgeStyle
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
          onBack={() => setView({ mode: 'list' })}
          onEdit={() => setView({ mode: 'editor', player: viewingPlayer })}
          onDelete={() => setDeleteTarget(viewingPlayer)}
          onToggleFeatured={() => void toggleFeatured(viewingPlayer)}
          onAdjustStat={(field, delta) => void adjustPlayerStat(viewingPlayer, field, delta)}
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
      <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#94CB25]" />
            <h2 className="text-base font-black text-white">
              سوق الانتقالات — اللاعبون المشتركون ({marketPlayers.length})
            </h2>
          </div>
          <p className="text-xs text-[#a1a8b0]">
            منصة تسويق اللاعبين المشتركين بدون نادٍ — يظهر هؤلاء اللاعبون مباشرة في تبويب &quot;الانتقالات&quot; داخل التطبيق.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setView({ mode: 'editor', player: null })}
          className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-[#94CB25] text-black text-xs font-black hover:brightness-110 transition cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>إضافة لاعب مشترك للتسويق</span>
        </button>
      </div>

      {/* Quick KPI Strip */}
      <div className="grid grid-cols-3 gap-2.5 text-xs">
        <div className="rounded-xl bg-[#0b0d0b] border border-white/10 p-3">
          <div className="text-[#a1a8b0] text-[11px] font-bold">متاحون للتعاقد</div>
          <div className="text-xl font-black text-[#94CB25] mt-0.5 tabular-nums">
            {marketPlayers.length}
          </div>
        </div>
        <div className="rounded-xl bg-[#0b0d0b] border border-white/10 p-3">
          <div className="text-[#a1a8b0] text-[11px] font-bold">موثق ومميز</div>
          <div className="text-xl font-black text-white mt-0.5 tabular-nums">{featuredCount}</div>
        </div>
        <div className="rounded-xl bg-[#0b0d0b] border border-white/10 p-3">
          <div className="text-[#a1a8b0] text-[11px] font-bold">متوسط التقييم</div>
          <div className="text-xl font-black text-white mt-0.5 tabular-nums">
            {avgRating} <span className="text-xs text-[#94CB25]">/ 10</span>
          </div>
        </div>
      </div>

      {/* Search & Position Filter */}
      <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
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

      {/* Market Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-10 text-center space-y-3">
          <p className="text-sm font-black text-white">
            {marketPlayers.length === 0
              ? 'لا يوجد لاعبون مشتركون في سوق الانتقالات حتى الآن'
              : 'لا توجد نتائج مطابقة لبحثك'}
          </p>
          <p className="text-xs text-[#a1a8b0]">
            {marketPlayers.length === 0
              ? 'أضف لاعبين بدون نادٍ ليتم عرضهم وتسويقهم مباشرة في تبويب الانتقالات بالتطبيق، بينما لاعبو الأندية يُدارون داخل صفحة كل نادٍ.'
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
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map((p) => {
            const rating = Math.min(10, Math.max(1, Number(p.match_rating ?? 6)));
            const ratingMeta = getRatingBadgeMeta(rating);
            const isSigning = signingId === p.id;
            return (
              <div
                key={p.id}
                className="rounded-2xl bg-[#0b0d0b] border border-white/10 hover:border-[#94CB25]/45 p-4 space-y-3 transition"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar player={p} size="md" />
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-black text-sm text-white truncate">{p.name_ar}</span>
                        {p.is_featured ? (
                          <BadgeCheck className="w-4 h-4 text-[#94CB25] shrink-0" />
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className={`px-1.5 py-0.5 rounded border font-black ${positionBadgeStyle(
                            p.position_ar
                          )}`}
                        >
                          {p.pos_code} • {p.pos_title}
                        </span>
                        <span className="text-[#a1a8b0]">{p.city}</span>
                      </div>
                    </div>
                  </div>

                  <div
                    className={`px-2 py-1 rounded-xl border text-center shrink-0 ${ratingMeta.cls}`}
                  >
                    <div className="text-sm font-black leading-none tabular-nums">
                      {rating.toFixed(1)}
                    </div>
                    <div className="text-[9px] font-bold opacity-80">/ 10</div>
                  </div>
                </div>

                {/* Market Price + Stats Strip */}
                <div className="rounded-xl bg-black/70 border border-white/[0.07] px-3 py-2 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <div className="text-[10px] text-[#6c737c] font-bold">سعر / قيمة التسويق</div>
                    <div className="font-black text-[#94CB25]">{p.market_value || '—'}</div>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-[#d1d5db] tabular-nums">
                    <span>{p.matches_played} م</span>
                    <span>{p.goals} هـ</span>
                    <span>{p.assists} أس</span>
                  </div>
                </div>

                {p.contact_phone ? (
                  <div className="flex items-center gap-1.5 text-[11px] text-[#a1a8b0]">
                    <Phone className="w-3 h-3 text-[#94CB25]" />
                    <span dir="ltr">{p.contact_phone}</span>
                  </div>
                ) : null}

                {/* Card Actions */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setView({ mode: 'view', playerId: p.id })}
                    className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-white/[0.06] hover:bg-white/10 font-bold text-white cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-[#94CB25]" />
                    <span>الملف</span>
                  </button>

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
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>تعاقد مع نادٍ</span>
                    </button>
                  ) : null}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDeleteTarget(p)}
                    className="mr-auto p-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 cursor-pointer"
                    title="حذف اللاعب"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {isSigning ? (
                  <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[11px] font-bold text-[#94CB25] inline-flex items-center gap-1">
                      <Shield className="w-3 h-3" />
                      نقل إلى نادٍ:
                    </span>
                    <select
                      value={signTargetClubId}
                      onChange={(e) => setSignTargetClubId(e.target.value)}
                      className="flex-1 min-w-36 h-8 rounded-lg bg-black border border-white/15 px-2 outline-none focus:border-[#94CB25]"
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
                      className="px-3 h-8 rounded-lg bg-[#94CB25] text-black font-black cursor-pointer"
                    >
                      تأكيد التوقيع
                    </button>
                  </div>
                ) : null}
              </div>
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
