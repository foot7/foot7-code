'use client';

import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Eye,
  Film,
  Image as ImageIcon,
  LayoutGrid,
  List,
  MessageCircle,
  Pencil,
  Search,
  Shield,
  Trash2,
  UserPlus
} from 'lucide-react';
import type { Club, Player, PlayerVideoItem } from '@/lib/types';
import { PlayerEditorView } from './PlayerEditorView';
import { PlayerProfileView } from './PlayerProfileView';
import {
  AppPlayerProCard,
  buildWhatsAppUrl,
  PlayerAvatar,
  positionBadgeStyle,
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
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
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

  async function updatePlayerPhotos(player: Player, nextPhotos: string[]) {
    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: player.id,
      gallery_urls: nextPhotos
    });
    if (out?.player) {
      setPlayers((prev) => prev.map((p) => (p.id === player.id ? out.player : p)));
      notify('تم حفظ صور اللاعب وتحديث التطبيق');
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
          setPlayers((prev) =>
            wasEdit || prev.some((p) => p.id === saved.id)
              ? prev.map((p) => (p.id === saved.id ? saved : p))
              : [saved, ...prev]
          );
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
          onUpdatePhotos={(nextPhotos) => updatePlayerPhotos(viewingPlayer, nextPhotos)}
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
    <section className="space-y-3.5">
      {/* Compact System Header */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-sm font-black text-white flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-[#94CB25]" />
            <span>سوق الانتقالات — اللاعبون المشتركون ({marketPlayers.length})</span>
          </h1>
          <p className="text-[11px] text-[#6c737c] mt-0.5">
            إدارة اللاعبين الأحرار بدون نادٍ وصورهم وفيديوهاتهم وأرقام الواتساب الخاصة بالتعاقد
          </p>
        </div>

        <button
          type="button"
          onClick={() => setView({ mode: 'editor', player: null })}
          className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg bg-[#94CB25] text-black text-xs font-black hover:brightness-110 transition cursor-pointer shrink-0"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>إضافة لاعب للتسويق</span>
        </button>
      </div>

      {/* Unified Compact KPI Strip */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-white/[0.07] text-xs">
        <div className="px-3.5 py-2.5">
          <div className="text-[#6c737c] text-[10.5px] font-bold">متاحون للتعاقد</div>
          <div className="text-lg font-black text-[#94CB25] mt-0.5 tabular-nums">
            {marketPlayers.length}
          </div>
        </div>
        <div className="px-3.5 py-2.5">
          <div className="text-[#6c737c] text-[10.5px] font-bold">موثق ومميز</div>
          <div className="text-lg font-black text-white mt-0.5 tabular-nums">{featuredCount}</div>
        </div>
        <div className="px-3.5 py-2.5">
          <div className="text-[#6c737c] text-[10.5px] font-bold">واتساب مفعّل</div>
          <div className="text-lg font-black text-[#25D366] mt-0.5 tabular-nums">
            {marketPlayers.filter((p) => Boolean(p.contact_phone?.trim())).length}
          </div>
        </div>
        <div className="px-3.5 py-2.5">
          <div className="text-[#6c737c] text-[10.5px] font-bold">متوسط التقييم</div>
          <div className="text-lg font-black text-white mt-0.5 tabular-nums">
            {avgRating} <span className="text-[11px] text-[#94CB25]">/ 10</span>
          </div>
        </div>
      </div>

      {/* Unified Toolbar: Search + Position Tabs + View Mode */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="relative flex-1 min-w-52">
          <Search className="w-3.5 h-3.5 text-[#6c737c] absolute right-2.5 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم اللاعب، المحافظة، المركز، أو الواتساب..."
            className="w-full h-8 pr-8 pl-3 rounded-lg bg-[#050706] border border-white/[0.08] outline-none focus:border-[#94CB25]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 w-full md:w-auto">
            {POSITION_TABS.map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => setPosFilter(pos)}
                className={`px-3 h-8 rounded-md text-[11px] font-extrabold border transition cursor-pointer shrink-0 ${
                  posFilter === pos
                    ? 'bg-[#94CB25] text-black border-[#94CB25]'
                    : 'bg-[#050706] border-white/[0.08] text-[#a1a8b0] hover:text-white'
                }`}
              >
                {pos}
              </button>
            ))}
          </div>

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
              onClick={() => setViewMode('cards')}
              title="معاينة بطاقات التطبيق"
              className={`h-7 px-2 rounded-md inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white/10 text-white'
                  : 'text-[#6c737c] hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">بطاقات</span>
            </button>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-10 text-center space-y-2.5 text-xs">
          <p className="text-sm font-black text-white">
            {marketPlayers.length === 0
              ? 'لا يوجد لاعبون مشتركون في سوق الانتقالات حتى الآن'
              : 'لا توجد نتائج مطابقة لبحثك'}
          </p>
          <p className="text-[#6c737c]">
            {marketPlayers.length === 0
              ? 'أضف لاعبين بدون نادٍ ليظهروا مباشرة في تبويب "الانتقالات" داخل التطبيق.'
              : 'جرّب تغيير كلمة البحث أو تصفية المركز.'}
          </p>
          {marketPlayers.length === 0 ? (
            <button
              type="button"
              onClick={() => setView({ mode: 'editor', player: null })}
              className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-lg bg-[#94CB25] text-black font-black cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>إضافة أول لاعب مشترك</span>
            </button>
          ) : null}
        </div>
      ) : (
        <>
          {/* Mobile Phone Touch Cards (Zero horizontal table scrolling) */}
          <div className="md:hidden space-y-2.5">
            {filtered.map((p) => {
              const isSigning = signingId === p.id;
              const waUrl = buildWhatsAppUrl(p.contact_phone, p.name_ar);
              const videoCount =
                Array.isArray(p.videos) && p.videos.length > 0
                  ? p.videos.length
                  : p.video_url
                  ? 1
                  : 0;
              const photoCount = Array.isArray(p.gallery_urls) ? p.gallery_urls.length : 0;
              const rating = Math.min(10, Math.max(1, Number(p.match_rating ?? 6.0)));
              return (
                <div
                  key={`mob-tr-${p.id}`}
                  className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => setView({ mode: 'view', playerId: p.id })}
                      className="flex items-center gap-2.5 min-w-0 text-right cursor-pointer"
                    >
                      <PlayerAvatar player={p} size="sm" />
                      <div className="min-w-0">
                        <div className="font-black text-sm text-white truncate">{p.name_ar}</div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-black border ${positionBadgeStyle(
                              p.position_ar
                            )}`}
                          >
                            {p.pos_code} • {p.pos_title}
                          </span>
                          <span className="text-[10.5px] font-black text-amber-300 truncate">
                            {p.market_value || '5,000 ج.م'}
                          </span>
                          <span className="text-[10.5px] text-[#6c737c] truncate">{p.city}</span>
                        </div>
                      </div>
                    </button>

                    <span className="px-2 py-1 rounded bg-[#94CB25]/12 border border-[#94CB25]/35 font-black text-xs text-[#94CB25] tabular-nums shrink-0">
                      {rating.toFixed(1)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-[#050706] border border-white/[0.06] px-3 py-1.5 text-[11px] font-bold text-[#d1d5db] tabular-nums">
                    <span>{p.matches_played} م</span>
                    <span className="text-[#94CB25]">{p.goals} هدف</span>
                    <span>{p.assists} أسيست</span>
                    <span className="text-[#a1a8b0] inline-flex items-center gap-2">
                      <span className="inline-flex items-center gap-1">
                        <ImageIcon className="w-3 h-3 text-[#94CB25]" />
                        {photoCount}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Film className="w-3 h-3 text-[#94CB25]" />
                        {videoCount}
                      </span>
                    </span>
                  </div>

                  {waUrl ? (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full h-9 rounded-lg bg-[#25D366] text-black text-xs font-black flex items-center justify-center gap-2"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>تواصل واتساب ({p.contact_phone})</span>
                    </a>
                  ) : null}

                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setView({ mode: 'view', playerId: p.id })}
                      className="flex-1 h-9 px-2.5 rounded-lg bg-white/[0.06] text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#94CB25]" />
                      <span>الملف</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setView({ mode: 'editor', player: p })}
                      className="flex-1 h-9 px-2.5 rounded-lg bg-white/[0.06] text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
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
                        className={`flex-1 h-9 px-2.5 rounded-lg border font-black inline-flex items-center justify-center gap-1 cursor-pointer ${
                          isSigning
                            ? 'bg-[#94CB25] text-black border-[#94CB25]'
                            : 'bg-[#94CB25]/10 border-[#94CB25]/35 text-[#94CB25]'
                        }`}
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>تعاقد</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setDeleteTarget(p)}
                      className="w-9 h-9 rounded-lg bg-red-500/10 text-red-400 flex items-center justify-center cursor-pointer shrink-0"
                      title="حذف اللاعب"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {isSigning ? (
                    <div className="pt-2 border-t border-white/[0.08] flex flex-col gap-2 text-xs">
                      <select
                        value={signTargetClubId}
                        onChange={(e) => setSignTargetClubId(e.target.value)}
                        className="w-full h-9 rounded-lg bg-[#050706] border border-white/15 px-2.5 text-xs outline-none focus:border-[#94CB25]"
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
                        className="w-full h-9 rounded-lg bg-[#94CB25] text-black font-black cursor-pointer"
                      >
                        تأكيد الانضمام للنادي
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          {/* Desktop View: Table or App Cards */}
          {viewMode === 'table' ? (
            <div className="hidden md:block rounded-lg bg-[#080b09] border border-white/[0.08] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right min-w-[780px]">
              <thead className="bg-[#0b0f0c] text-[#a1a8b0] border-b border-white/[0.08]">
                <tr>
                  <th className="py-2.5 px-3 font-extrabold">اللاعب</th>
                  <th className="py-2.5 px-3 font-extrabold">المركز</th>
                  <th className="py-2.5 px-3 text-center font-extrabold">القيمة السوقية</th>
                  <th className="py-2.5 px-3 font-extrabold">التواصل واتساب</th>
                  <th className="py-2.5 px-3 text-center font-extrabold">الأرقام</th>
                  <th className="py-2.5 px-3 text-center font-extrabold">التقييم</th>
                  <th className="py-2.5 px-3 text-center font-extrabold">الوسائط</th>
                  <th className="py-2.5 px-3 text-left font-extrabold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.map((p) => {
                  const isSigning = signingId === p.id;
                  const waUrl = buildWhatsAppUrl(p.contact_phone, p.name_ar);
                  const videoCount =
                    Array.isArray(p.videos) && p.videos.length > 0
                      ? p.videos.length
                      : p.video_url
                      ? 1
                      : 0;
                  const photoCount = Array.isArray(p.gallery_urls) ? p.gallery_urls.length : 0;
                  const rating = Math.min(10, Math.max(1, Number(p.match_rating ?? 6.0)));
                  return (
                    <tr key={`tr-row-${p.id}`} className="hover:bg-white/[0.025] transition">
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => setView({ mode: 'view', playerId: p.id })}
                          className="flex items-center gap-2.5 text-right hover:text-[#94CB25] transition cursor-pointer"
                        >
                          <PlayerAvatar player={p} size="sm" />
                          <div className="min-w-0">
                            <div className="font-black text-white truncate">{p.name_ar}</div>
                            <div className="text-[10.5px] text-[#6c737c] truncate">
                              {p.city} • متاح للتعاقد
                            </div>
                          </div>
                        </button>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-[10.5px] font-black border ${positionBadgeStyle(
                            p.position_ar
                          )}`}
                        >
                          {p.pos_code} • {p.pos_title}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex px-2 py-0.5 rounded bg-amber-500/12 border border-amber-400/30 text-[11px] font-black text-amber-300">
                          {p.market_value || '5,000 ج.م'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        {waUrl ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md bg-[#25D366]/15 border border-[#25D366]/40 text-[#4ade80] hover:bg-[#25D366] hover:text-black font-black text-[11px] transition"
                          >
                            <MessageCircle className="w-3 h-3" />
                            <span dir="ltr">{p.contact_phone}</span>
                          </a>
                        ) : (
                          <span className="text-[11px] text-[#6c737c]">بدون رقم واتساب</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center text-[11px] text-[#d1d5db] font-bold tabular-nums">
                        {p.matches_played} م • <span className="text-[#94CB25]">{p.goals} هـ</span> •{' '}
                        {p.assists} أ
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex px-2 py-0.5 rounded bg-[#94CB25]/12 border border-[#94CB25]/35 font-black text-[#94CB25] tabular-nums">
                          {rating.toFixed(1)}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {photoCount > 0 || videoCount > 0 ? (
                          <div className="inline-flex items-center gap-1.5">
                            {photoCount > 0 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.06] text-white font-bold text-[10.5px]">
                                <ImageIcon className="w-3 h-3 text-[#94CB25]" />
                                <span>{photoCount}</span>
                              </span>
                            ) : null}
                            {videoCount > 0 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.06] text-white font-bold text-[10.5px]">
                                <Film className="w-3 h-3 text-[#94CB25]" />
                                <span>{videoCount}</span>
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#6c737c]">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="space-y-2">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setView({ mode: 'view', playerId: p.id })}
                              className="h-7 px-2.5 rounded-md bg-white/[0.06] hover:bg-white/12 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3 h-3 text-[#94CB25]" />
                              <span>الملف</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setView({ mode: 'editor', player: p })}
                              className="h-7 px-2.5 rounded-md bg-white/[0.06] hover:bg-[#94CB25] hover:text-black font-bold inline-flex items-center gap-1 cursor-pointer transition"
                            >
                              <Pencil className="w-3 h-3" />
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
                                className={`h-7 px-2.5 rounded-md border font-black inline-flex items-center gap-1 cursor-pointer transition ${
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
                              className="w-7 h-7 rounded-md bg-red-500/10 hover:bg-red-500/20 text-red-400 flex items-center justify-center cursor-pointer"
                              title="حذف اللاعب"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>

                          {isSigning ? (
                            <div className="flex items-center justify-end gap-1.5 pt-1">
                              <select
                                value={signTargetClubId}
                                onChange={(e) => setSignTargetClubId(e.target.value)}
                                className="h-7 rounded-md bg-[#050706] border border-white/15 px-2 text-[11px] outline-none focus:border-[#94CB25]"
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
                                className="h-7 px-2.5 rounded-md bg-[#94CB25] text-black font-black text-[11px] cursor-pointer"
                              >
                                تأكيد
                              </button>
                            </div>
                          ) : null}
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
                  p.contact_phone ||
                  (p.gallery_urls?.length ?? 0) > 0 ||
                  (p.videos?.length ?? 0) > 0 ||
                  p.video_url ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#a1a8b0] px-1">
                      {p.contact_phone ? (
                        <span className="inline-flex items-center gap-1" dir="ltr">
                          {p.contact_phone}
                        </span>
                      ) : (
                        <span />
                      )}
                      <div className="inline-flex items-center gap-2.5">
                        {(p.gallery_urls?.length ?? 0) > 0 ? (
                          <span className="inline-flex items-center gap-1 text-[#94CB25] font-bold">
                            <ImageIcon className="w-3 h-3" />
                            <span>{p.gallery_urls.length} صورة</span>
                          </span>
                        ) : null}
                        {(p.videos?.length ?? 0) > 0 || p.video_url ? (
                          <span className="inline-flex items-center gap-1 text-[#94CB25] font-bold">
                            <Film className="w-3 h-3" />
                            <span>
                              {(p.videos?.length ?? 0) > 0 ? p.videos!.length : 1} فيديو
                            </span>
                          </span>
                        ) : null}
                      </div>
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
        </>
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
