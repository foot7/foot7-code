'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Calculator,
  Camera,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Flame,
  LayoutGrid,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Star,
  Table2,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import { computePlayerRating10, getRatingBadgeMeta } from '@/lib/player-rating';
import type { Club, Player, PreviousClubItem } from '@/lib/types';
import { ConfirmModal, MediaUploadBox } from './UiHelpers';
import type { MutateFn } from './shared';

interface PlayersTabProps {
  players: Player[];
  setPlayers: React.Dispatch<React.SetStateAction<Player[]>>;
  clubs: Club[];
  clubNameById: Map<string, string>;
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
}

type SortKey = 'default' | 'rating' | 'goals' | 'assists' | 'matches' | 'shirt';
type PosFilter = 'الكل' | Player['position_ar'];
type ModalTab = 'basic' | 'stats' | 'history';
type ViewMode = 'grid' | 'table';

const POSITION_TABS: PosFilter[] = ['الكل', 'هجوم', 'وسط', 'دفاع', 'حارس'];

const POSITION_DEFAULTS: Record<Player['position_ar'], { code: string; title: string }> = {
  حارس: { code: 'GK', title: 'حارس مرمى' },
  دفاع: { code: 'CB', title: 'قلب دفاع' },
  وسط: { code: 'CM', title: 'لاعب وسط' },
  هجوم: { code: 'ST', title: 'مهاجم صريح' }
};

const POS_CODE_PRESETS = ['GK', 'CB', 'LB', 'RB', 'CDM', 'CM', 'CAM', 'RW', 'LW', 'ST'];

function positionBadgeStyle(pos: Player['position_ar']): string {
  switch (pos) {
    case 'حارس':
      return 'bg-amber-400/15 border-amber-400/35 text-amber-300';
    case 'دفاع':
      return 'bg-sky-400/15 border-sky-400/35 text-sky-300';
    case 'وسط':
      return 'bg-violet-400/15 border-violet-400/35 text-violet-300';
    case 'هجوم':
    default:
      return 'bg-[#94CB25]/15 border-[#94CB25]/40 text-[#94CB25]';
  }
}

/** Finds lowest available jersey number (1..99) inside a club. */
function findNextAvailableShirt(
  players: Player[],
  clubId: string,
  excludePlayerId?: string
): number {
  const used = new Set(
    players
      .filter((p) => p.club_id === clubId && p.id !== excludePlayerId)
      .map((p) => p.shirt_number)
  );
  for (let num = 1; num <= 99; num++) {
    if (!used.has(num)) return num;
  }
  return 10;
}

/** Shared inline stepper control used in both Grid Cards and Quick Table rows. */
function StatStepper({
  value,
  busy,
  accent,
  compact,
  label,
  onStep
}: {
  value: number;
  busy: boolean;
  accent?: boolean;
  compact?: boolean;
  label: string;
  onStep: (delta: number) => void;
}) {
  return (
    <div className="flex items-center justify-center gap-1.5">
      <button
        type="button"
        disabled={busy || value <= 0}
        onClick={() => onStep(-1)}
        className={`${
          compact ? 'w-5 h-5 rounded-md' : 'w-6 h-6 rounded-lg'
        } bg-white/5 hover:bg-white/15 disabled:opacity-30 flex items-center justify-center transition`}
        title={`إنقاص ${label}`}
      >
        <Minus className="w-3 h-3" />
      </button>
      <span
        className={`${compact ? 'min-w-5 text-xs' : 'text-sm min-w-5'} font-black tabular-nums text-center ${
          accent ? 'text-[#94CB25]' : 'text-white'
        }`}
      >
        {value}
      </span>
      <button
        type="button"
        disabled={busy}
        onClick={() => onStep(1)}
        className={`${
          compact ? 'w-5 h-5 rounded-md' : 'w-6 h-6 rounded-lg'
        } flex items-center justify-center transition ${
          accent
            ? 'bg-[#94CB25] text-black hover:brightness-110'
            : 'bg-white/10 hover:bg-[#94CB25] hover:text-black'
        }`}
        title={`زيادة ${label}`}
      >
        <Plus className="w-3 h-3" />
      </button>
    </div>
  );
}

export function PlayersTab({
  players,
  setPlayers,
  clubs,
  clubNameById,
  busy,
  apiMutate,
  notify
}: PlayersTabProps) {
  const [search, setSearch] = useState('');
  const [clubFilter, setClubFilter] = useState('all');
  const [posFilter, setPosFilter] = useState<PosFilter>('الكل');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [duplicatesOnly, setDuplicatesOnly] = useState(false);
  const [missingPortraitOnly, setMissingPortraitOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('default');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [visibleLimit, setVisibleLimit] = useState(24);

  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkClubId, setBulkClubId] = useState(clubs[0]?.id ?? '');
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  // Create Form State (Streamlined Rapid Squad Entry without FIFA skills)
  const [showCreate, setShowCreate] = useState(false);
  const [showAdvancedCreate, setShowAdvancedCreate] = useState(false);
  const [keepCreatingOpen, setKeepCreatingOpen] = useState(true);
  const [playerName, setPlayerName] = useState('');
  const [playerClubId, setPlayerClubId] = useState(clubs[0]?.id ?? '');
  const [playerPos, setPlayerPos] = useState<Player['position_ar']>('هجوم');
  const [playerPosCode, setPlayerPosCode] = useState('ST');
  const [playerPosTitle, setPlayerPosTitle] = useState('مهاجم صريح');
  const [playerShirt, setPlayerShirt] = useState(() =>
    String(findNextAvailableShirt(players, clubs[0]?.id ?? ''))
  );
  const [playerGoalsInit, setPlayerGoalsInit] = useState('0');
  const [playerAssistsInit, setPlayerAssistsInit] = useState('0');
  const [playerMatchesInit, setPlayerMatchesInit] = useState('0');
  const [playerValue, setPlayerValue] = useState('5,000 ج.م');
  const [playerCity, setPlayerCity] = useState('القاهرة');
  const [playerAge, setPlayerAge] = useState('٢٣ سنة');
  const [playerHeight, setPlayerHeight] = useState('178 سم');
  const [playerFoot, setPlayerFoot] = useState('اليمنى');
  const [portraitUrl, setPortraitUrl] = useState<string | null>(null);

  // Edit Modal State
  const [editing, setEditing] = useState<Player | null>(null);
  const [modalTab, setModalTab] = useState<ModalTab>('basic');
  const [deleteTarget, setDeleteTarget] = useState<Player | null>(null);
  const [prevPeriod, setPrevPeriod] = useState('2024 - 2025');
  const [prevClubName, setPrevClubName] = useState('');

  useEffect(() => {
    setVisibleLimit(24);
  }, [search, clubFilter, posFilter, featuredOnly, duplicatesOnly, missingPortraitOnly, sortBy]);

  const effectiveCreateClubId = clubs.some((c) => c.id === playerClubId)
    ? playerClubId
    : (clubs[0]?.id ?? '');

  const effectiveBulkClubId = clubs.some((c) => c.id === bulkClubId)
    ? bulkClubId
    : (clubs[0]?.id ?? '');

  const clubPlayerCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of players) {
      map.set(p.club_id, (map.get(p.club_id) ?? 0) + 1);
    }
    return map;
  }, [players]);

  const duplicatePlayerIds = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const p of players) {
      const key = `${p.club_id}:${p.shirt_number}`;
      const arr = groups.get(key) ?? [];
      arr.push(p.id);
      groups.set(key, arr);
    }
    const dupSet = new Set<string>();
    for (const ids of groups.values()) {
      if (ids.length > 1) {
        ids.forEach((id) => dupSet.add(id));
      }
    }
    return dupSet;
  }, [players]);

  const missingPortraitCount = useMemo(
    () => players.filter((p) => !p.portrait_url).length,
    [players]
  );

  // Position counts scoped dynamically to active club filter
  const posCounts = useMemo(() => {
    const scoped =
      clubFilter === 'all' ? players : players.filter((p) => p.club_id === clubFilter);
    const counts: Record<PosFilter, number> = {
      الكل: scoped.length,
      هجوم: 0,
      وسط: 0,
      دفاع: 0,
      حارس: 0
    };
    for (const p of scoped) {
      if (p.position_ar in counts) counts[p.position_ar]++;
    }
    return counts;
  }, [players, clubFilter]);

  const summary = useMemo(() => {
    let totalRating = 0;
    let topScorer: Player | null = null;
    let topAssist: Player | null = null;
    let topRated: Player | null = null;

    for (const p of players) {
      const rating = Number(p.match_rating ?? 6.0);
      totalRating += rating;
      if (!topScorer || p.goals > topScorer.goals) topScorer = p;
      if (!topAssist || p.assists > topAssist.assists) topAssist = p;
      if (!topRated || rating > Number(topRated.match_rating ?? 0)) topRated = p;
    }

    return {
      avgRating: players.length > 0 ? (totalRating / players.length).toFixed(1) : '6.0',
      topScorer,
      topAssist,
      topRated
    };
  }, [players]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    clubFilter !== 'all' ||
    posFilter !== 'الكل' ||
    featuredOnly ||
    duplicatesOnly ||
    missingPortraitOnly ||
    sortBy !== 'default';

  function resetFilters() {
    setSearch('');
    setClubFilter('all');
    setPosFilter('الكل');
    setFeaturedOnly(false);
    setDuplicatesOnly(false);
    setMissingPortraitOnly(false);
    setSortBy('default');
  }

  const filtered = useMemo(() => {
    const rawQ = search.trim().toLowerCase();
    const numQ = rawQ.replace(/^#/, '');
    const list = players.filter((p) => {
      const okClub = clubFilter === 'all' || p.club_id === clubFilter;
      const okPos = posFilter === 'الكل' || p.position_ar === posFilter;
      const okFeatured = !featuredOnly || p.is_featured;
      const okDup = !duplicatesOnly || duplicatePlayerIds.has(p.id);
      const okPortrait = !missingPortraitOnly || !p.portrait_url;
      const clubLabel = (p.club_name || clubNameById.get(p.club_id) || '').toLowerCase();
      const okText =
        !rawQ ||
        p.name_ar.toLowerCase().includes(rawQ) ||
        clubLabel.includes(rawQ) ||
        (p.city ?? '').toLowerCase().includes(rawQ) ||
        (p.pos_code ?? '').toLowerCase().includes(rawQ) ||
        String(p.shirt_number) === numQ;
      return okClub && okPos && okFeatured && okDup && okPortrait && okText;
    });

    if (sortBy === 'rating') {
      return [...list].sort(
        (a, b) => Number(b.match_rating ?? 0) - Number(a.match_rating ?? 0) || b.goals - a.goals
      );
    }
    if (sortBy === 'goals') return [...list].sort((a, b) => b.goals - a.goals || b.assists - a.assists);
    if (sortBy === 'assists') return [...list].sort((a, b) => b.assists - a.assists || b.goals - a.goals);
    if (sortBy === 'matches') return [...list].sort((a, b) => b.matches_played - a.matches_played);
    if (sortBy === 'shirt') return [...list].sort((a, b) => a.shirt_number - b.shirt_number);
    return list;
  }, [
    players,
    clubFilter,
    posFilter,
    featuredOnly,
    duplicatesOnly,
    missingPortraitOnly,
    duplicatePlayerIds,
    search,
    sortBy,
    clubNameById
  ]);

  const displayedPlayers = filtered.slice(0, visibleLimit);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allVisibleSelected =
    displayedPlayers.length > 0 && displayedPlayers.every((p) => selectedSet.has(p.id));

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleSelectAllVisible() {
    if (allVisibleSelected) {
      const visibleIds = new Set(displayedPlayers.map((p) => p.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...displayedPlayers.map((p) => p.id)]);
      setSelectedIds(Array.from(merged));
    }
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
    const nextStats = {
      goals: field === 'goals' ? nextVal : p.goals,
      assists: field === 'assists' ? nextVal : p.assists,
      matches_played: field === 'matches_played' ? nextVal : p.matches_played,
      position_ar: p.position_ar
    };
    const nextRating = computePlayerRating10(nextStats);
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
      notify(`تمت إعادة احتساب التقييم من 10 لعدد ${out.updatedCount} لاعب حسب الأهداف والأسيست والمباريات`);
    }
  }

  async function runBulkAction(
    payload:
      | { action: 'transfer_club'; targetClubId: string }
      | { action: 'increment_matches'; delta: number }
      | { action: 'set_featured'; featured: boolean }
      | { action: 'delete_many' }
  ) {
    if (selectedIds.length === 0) return;
    const out = await apiMutate<{
      updatedCount?: number;
      deletedCount?: number;
      players?: Player[];
      playerIds?: string[];
    }>('/api/admin/players/bulk', 'POST', {
      ...payload,
      playerIds: selectedIds
    });

    if (!out) return;

    if (payload.action === 'delete_many') {
      const delSet = new Set(out.playerIds ?? selectedIds);
      setPlayers((prev) => prev.filter((p) => !delSet.has(p.id)));
      setSelectedIds([]);
      setConfirmBulkDelete(false);
      notify(`تم حذف ${out.deletedCount ?? delSet.size} لاعب وتفريغ الكاش`);
      return;
    }

    if (out.players) {
      const updatedMap = new Map(out.players.map((p) => [p.id, p]));
      setPlayers((prev) => prev.map((p) => updatedMap.get(p.id) ?? p));
      setSelectedIds([]);
      if (payload.action === 'transfer_club') {
        notify(`تم نقل ${out.updatedCount ?? 0} لاعب إلى ${clubNameById.get(payload.targetClubId) ?? 'النادي'}`);
      } else if (payload.action === 'increment_matches') {
        notify(`تمت إضافة مباراة + تحديث التقييم/10 لـ ${out.updatedCount ?? 0} لاعب`);
      } else {
        notify(
          payload.featured
            ? `تم تمييز ${out.updatedCount ?? 0} لاعب`
            : `تمت إزالة التمييز عن ${out.updatedCount ?? 0} لاعب`
        );
      }
    }
  }

  async function handleCreatePlayer(e: React.FormEvent) {
    e.preventDefault();
    if (!playerName.trim()) return;
    const targetClubId = effectiveCreateClubId;
    const goals = Math.max(0, Number(playerGoalsInit) || 0);
    const assists = Math.max(0, Number(playerAssistsInit) || 0);
    const matches = Math.max(0, Number(playerMatchesInit) || 0);

    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'POST', {
      slug: `player-${Date.now()}`,
      club_id: targetClubId,
      name_ar: playerName.trim(),
      position_ar: playerPos,
      pos_code: playerPosCode.trim() || POSITION_DEFAULTS[playerPos].code,
      pos_title: playerPosTitle.trim() || POSITION_DEFAULTS[playerPos].title,
      shirt_number: Math.min(99, Math.max(1, Number(playerShirt) || 10)),
      goals,
      assists,
      matches_played: matches,
      market_value: playerValue.trim() || '5,000 ج.م',
      city: playerCity.trim() || 'القاهرة',
      age: playerAge.trim() || '٢٣ سنة',
      height: playerHeight.trim() || '178 سم',
      preferred_foot: playerFoot,
      portrait_url: portraitUrl
    });
    if (out?.player) {
      const nextPlayers = [out.player, ...players];
      setPlayers(nextPlayers);
      setPlayerName('');
      setPlayerGoalsInit('0');
      setPlayerAssistsInit('0');
      setPlayerMatchesInit('0');
      setPortraitUrl(null);
      setPlayerShirt(String(findNextAvailableShirt(nextPlayers, targetClubId)));
      if (!keepCreatingOpen) setShowCreate(false);
      notify(`تمت إضافة ${out.player.name_ar} (التقييم ${Number(out.player.match_rating).toFixed(1)}/10)`);
    }
  }

  function openEditModal(p: Player) {
    setEditing({
      ...p,
      previous_clubs: [...(p.previous_clubs ?? [])]
    });
    setModalTab('basic');
    setPrevClubName('');
  }

  function updateEditStatAndRating(
    field: 'goals' | 'assists' | 'matches_played' | 'position_ar',
    value: number | Player['position_ar']
  ) {
    if (!editing) return;
    const next = { ...editing, [field]: value };
    const nextRating = computePlayerRating10({
      goals: next.goals,
      assists: next.assists,
      matches_played: next.matches_played,
      position_ar: next.position_ar
    });
    setEditing({
      ...next,
      match_rating: nextRating
    });
  }

  function addPreviousClub() {
    if (!editing || !prevClubName.trim()) return;
    const item: PreviousClubItem = {
      period: prevPeriod.trim() || '2024',
      club: prevClubName.trim(),
      en: '',
      crest: ''
    };
    setEditing({
      ...editing,
      previous_clubs: [...(editing.previous_clubs ?? []), item]
    });
    setPrevClubName('');
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const clampedRating = Math.min(10, Math.max(1, Number(editing.match_rating) || 6.0));
    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: editing.id,
      name_ar: editing.name_ar.trim(),
      club_id: editing.club_id,
      position_ar: editing.position_ar,
      pos_code: editing.pos_code.trim() || POSITION_DEFAULTS[editing.position_ar].code,
      pos_title: editing.pos_title.trim() || editing.position_ar,
      shirt_number: Math.min(99, Math.max(1, Number(editing.shirt_number) || 1)),
      match_rating: Number(clampedRating.toFixed(1)),
      goals: Math.max(0, Number(editing.goals) || 0),
      assists: Math.max(0, Number(editing.assists) || 0),
      matches_played: Math.max(0, Number(editing.matches_played) || 0),
      market_value: editing.market_value,
      age: editing.age,
      height: editing.height,
      country: editing.country || 'مصر',
      city: editing.city,
      preferred_foot: editing.preferred_foot,
      portrait_url: editing.portrait_url,
      bio: editing.bio ?? '',
      is_featured: Boolean(editing.is_featured),
      previous_clubs: editing.previous_clubs ?? []
    });
    if (out?.player) {
      setPlayers((prev) => prev.map((p) => (p.id === editing.id ? { ...p, ...out.player } : p)));
      setEditing(null);
      notify(`تم حفظ تعديلات ${out.player.name_ar} وتحديث الكاش`);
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
      setSelectedIds((prev) => prev.filter((id) => id !== target.id));
      setDeleteTarget(null);
      notify(`تم حذف ${target.name_ar} وتفريغ الكاش`);
    }
  }

  const createShirtNum = Number(playerShirt) || 0;
  const createShirtDuplicate = players.some(
    (p) => p.club_id === effectiveCreateClubId && p.shirt_number === createShirtNum
  );
  const suggestedCreateShirt = findNextAvailableShirt(players, effectiveCreateClubId);

  const editShirtDuplicate = editing
    ? players.some(
        (p) =>
          p.id !== editing.id &&
          p.club_id === editing.club_id &&
          p.shirt_number === editing.shirt_number
      )
    : false;
  const suggestedEditShirt = editing
    ? findNextAvailableShirt(players, editing.club_id, editing.id)
    : 10;

  const previewCreateRating = computePlayerRating10({
    goals: Number(playerGoalsInit) || 0,
    assists: Number(playerAssistsInit) || 0,
    matches_played: Number(playerMatchesInit) || 0,
    position_ar: playerPos
  });

  return (
    <section className="space-y-4">
      {/* Top Summary + Data Health Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#94CB25]/15 border border-[#94CB25]/30 text-[#94CB25] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-[#a1a8b0] font-bold">اللاعبون • متوسط التقييم</div>
            <div className="text-base font-black">
              {players.length}{' '}
              <span className="text-[11px] text-[#94CB25]">• {summary.avgRating}/10</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/30 text-amber-300 flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-[#a1a8b0] font-bold">هدّاف الدوري</div>
            <div className="text-sm font-black truncate">
              {summary.topScorer ? `${summary.topScorer.name_ar} (${summary.topScorer.goals})` : '—'}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-400/15 border border-sky-400/30 text-sky-300 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] text-[#a1a8b0] font-bold">الأعلى تقييماً / صناعة</div>
            <div className="text-sm font-black truncate">
              {summary.topRated
                ? `${summary.topRated.name_ar} (${Number(summary.topRated.match_rating).toFixed(1)}/10)`
                : '—'}
            </div>
            {summary.topAssist ? (
              <div className="text-[10px] text-sky-300/90 font-bold truncate">
                الأكثر صناعة: {summary.topAssist.name_ar} ({summary.topAssist.assists})
              </div>
            ) : null}
          </div>
        </div>

        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-3.5 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 text-white flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-[#a1a8b0] font-bold">فحص القوائم</div>
            <div className="flex flex-wrap gap-1.5 mt-1 text-[10px]">
              <button
                type="button"
                onClick={() => setDuplicatesOnly((v) => !v)}
                className={`px-2 py-0.5 rounded-md font-black border transition ${
                  duplicatesOnly
                    ? 'bg-amber-400 text-black border-amber-400'
                    : duplicatePlayerIds.size > 0
                    ? 'bg-amber-400/15 border-amber-400/35 text-amber-300'
                    : 'bg-white/5 border-white/10 text-[#6c737c]'
                }`}
              >
                مكرر: {duplicatePlayerIds.size}
              </button>
              <button
                type="button"
                onClick={() => setMissingPortraitOnly((v) => !v)}
                className={`px-2 py-0.5 rounded-md font-black border transition ${
                  missingPortraitOnly
                    ? 'bg-sky-400 text-black border-sky-400'
                    : missingPortraitCount > 0
                    ? 'bg-sky-400/15 border-sky-400/35 text-sky-300'
                    : 'bg-white/5 border-white/10 text-[#6c737c]'
                }`}
              >
                بدون صورة: {missingPortraitCount}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Toolbar: Positions + Recalc /10 + Grid/Table + Add */}
      <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {POSITION_TABS.map((pos) => {
              const active = posFilter === pos;
              return (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setPosFilter(pos)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#94CB25] text-black'
                      : 'bg-white/5 text-[#a1a8b0] hover:bg-white/10'
                  }`}
                >
                  <span>{pos}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                      active ? 'bg-black/15 text-black' : 'bg-black/40 text-white/70'
                    }`}
                  >
                    {posCounts[pos]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy || players.length === 0}
              onClick={() => void handleRecalculateAllRatings()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-[#94CB25]/20 hover:text-[#94CB25] text-xs font-extrabold transition"
              title="احتساب التقييم من 10 لجميع اللاعبين من أهدافهم وأسيستاتهم ومبارياتهم"
            >
              <Calculator className="w-3.5 h-3.5 text-[#94CB25]" />
              <span>تحديث التقييم (/10) للجميع</span>
            </button>

            <div className="flex bg-black border border-white/10 p-0.5 rounded-xl text-xs">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1 font-bold transition ${
                  viewMode === 'grid' ? 'bg-white/15 text-white' : 'text-[#a1a8b0]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>بطاقات</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1 font-bold transition ${
                  viewMode === 'table' ? 'bg-white/15 text-white' : 'text-[#a1a8b0]'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span>جدول</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!showCreate && clubFilter !== 'all') {
                  setPlayerClubId(clubFilter);
                  setPlayerShirt(String(findNextAvailableShirt(players, clubFilter)));
                }
                setShowCreate((v) => !v);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#94CB25] text-black text-xs font-black hover:brightness-110 transition"
            >
              <UserPlus className="w-4 h-4" />
              <span>{showCreate ? 'إغلاق النموذج' : 'إضافة لاعب جديد'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-white/10">
          <div className="relative sm:col-span-4">
            <Search className="w-3.5 h-3.5 text-[#6c737c] absolute right-3 top-3" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالاسم، النادي، القميص (#9)، المحافظة..."
              className="w-full h-9 pr-8 pl-3 rounded-xl bg-black border border-white/10 text-xs outline-none focus:border-[#94CB25]"
            />
          </div>

          <select
            value={clubFilter}
            onChange={(e) => setClubFilter(e.target.value)}
            className="sm:col-span-3 h-9 rounded-xl bg-black border border-white/10 px-3 text-xs outline-none focus:border-[#94CB25]"
          >
            <option value="all">كل الأندية ({players.length} لاعب)</option>
            {clubs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name_ar} ({clubPlayerCounts.get(c.id) ?? 0})
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            className="sm:col-span-2 h-9 rounded-xl bg-black border border-white/10 px-3 text-xs outline-none focus:border-[#94CB25]"
          >
            <option value="default">الافتراضي</option>
            <option value="rating">الأعلى تقييماً (/10)</option>
            <option value="goals">الأكثر أهدافاً</option>
            <option value="assists">الأكثر صناعة</option>
            <option value="matches">الأكثر مشاركة</option>
            <option value="shirt">رقم القميص</option>
          </select>

          <div className="sm:col-span-3 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFeaturedOnly((v) => !v)}
              className={`h-9 px-2.5 rounded-xl border text-xs font-extrabold flex items-center gap-1 transition ${
                featuredOnly
                  ? 'bg-amber-400/15 border-amber-400/50 text-amber-300'
                  : 'bg-black border-white/10 text-[#a1a8b0] hover:bg-white/5'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${featuredOnly ? 'fill-amber-300' : ''}`} />
              <span>مميزون</span>
            </button>

            <button
              type="button"
              onClick={toggleSelectAllVisible}
              className={`flex-1 h-9 px-2.5 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-1 transition ${
                allVisibleSelected
                  ? 'bg-[#94CB25]/15 border-[#94CB25]/50 text-[#94CB25]'
                  : 'bg-black border-white/10 text-[#a1a8b0] hover:bg-white/5'
              }`}
            >
              {allVisibleSelected ? (
                <CheckSquare className="w-3.5 h-3.5" />
              ) : (
                <Square className="w-3.5 h-3.5" />
              )}
              <span>تحديد المعروض</span>
            </button>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                title="إعادة ضبط الفلاتر"
                className="h-9 px-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-[#a1a8b0] hover:text-white flex items-center justify-center"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Multi-Select Bulk Action Bar */}
      {selectedIds.length > 0 ? (
        <div className="rounded-2xl bg-[#101810] border border-[#94CB25]/45 p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="px-3 py-1 rounded-xl bg-[#94CB25] text-black font-black">
              تم تحديد {selectedIds.length} لاعب
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-[#a1a8b0] hover:text-white font-bold"
            >
              إلغاء التحديد
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-black/70 border border-white/10 rounded-xl p-1">
              <select
                value={effectiveBulkClubId}
                onChange={(e) => setBulkClubId(e.target.value)}
                className="h-8 rounded-lg bg-transparent px-2 text-xs outline-none"
              >
                {clubs.map((c) => (
                  <option key={c.id} value={c.id} className="bg-black">
                    {c.name_ar}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy || !effectiveBulkClubId}
                onClick={() =>
                  void runBulkAction({ action: 'transfer_club', targetClubId: effectiveBulkClubId })
                }
                className="px-3 h-8 rounded-lg bg-[#94CB25] text-black font-black"
              >
                نقل المحدد
              </button>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void runBulkAction({ action: 'increment_matches', delta: 1 })}
              className="px-3 h-9 rounded-xl bg-white/10 hover:bg-white/15 font-extrabold"
            >
              +1 مباراة للجميع
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void runBulkAction({ action: 'set_featured', featured: true })}
              className="px-3 h-9 rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-300 font-extrabold"
            >
              تمييز ⭐
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmBulkDelete(true)}
              className="px-3 h-9 rounded-xl bg-red-500/15 border border-red-500/35 text-red-300 hover:bg-red-500 hover:text-white font-black transition"
            >
              حذف المحدد
            </button>
          </div>
        </div>
      ) : null}

      {/* Streamlined Rapid Create Form */}
      {showCreate ? (
        <form
          onSubmit={handleCreatePlayer}
          className="rounded-2xl bg-[#0b0d0b] border border-[#94CB25]/40 p-4 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
            <div>
              <span className="text-xs font-black text-[#94CB25]">
                إضافة لاعب جديد — التقييم من 10 تلقائياً ({previewCreateRating.toFixed(1)}/10)
              </span>
              <p className="text-[11px] text-[#a1a8b0]">
                التقييم يُحتسب تلقائياً بناءً على الأهداف والأسيست وعدد المباريات بدون أي مهارات افتراضية.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAdvancedCreate((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-bold text-[#d1d5db]"
            >
              <span>أرقام وتفاصيل إضافية</span>
              {showAdvancedCreate ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs">
            <div className="col-span-2">
              <label className="block text-[#a1a8b0] mb-1">اسم اللاعب *</label>
              <input
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="مثال: أحمد محمد"
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                required
              />
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">النادي</label>
              <select
                value={effectiveCreateClubId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setPlayerClubId(cid);
                  setPlayerShirt(String(findNextAvailableShirt(players, cid)));
                }}
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              >
                {clubs.map((c) => (
                  <option key={c.id} value={c.id}>{c.name_ar}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">المركز</label>
              <select
                value={playerPos}
                onChange={(e) => {
                  const nextPos = e.target.value as Player['position_ar'];
                  setPlayerPos(nextPos);
                  setPlayerPosCode(POSITION_DEFAULTS[nextPos].code);
                  setPlayerPosTitle(POSITION_DEFAULTS[nextPos].title);
                }}
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              >
                <option value="هجوم">هجوم</option>
                <option value="وسط">وسط</option>
                <option value="دفاع">دفاع</option>
                <option value="حارس">حارس</option>
              </select>
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">رقم القميص</label>
              <input
                type="number"
                min={1}
                max={99}
                value={playerShirt}
                onChange={(e) => setPlayerShirt(e.target.value)}
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              />
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">القيمة السوقية</label>
              <input
                value={playerValue}
                onChange={(e) => setPlayerValue(e.target.value)}
                className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
              />
            </div>
          </div>

          {createShirtDuplicate ? (
            <div className="rounded-xl bg-amber-400/10 border border-amber-400/35 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-amber-300">
              <span>تنبيه: الرقم #{playerShirt} مستخدم بالفعل في نفس النادي.</span>
              <button
                type="button"
                onClick={() => setPlayerShirt(String(suggestedCreateShirt))}
                className="px-2.5 py-1 rounded-lg bg-amber-400 text-black font-black"
              >
                استخدام #{suggestedCreateShirt} المتاح
              </button>
            </div>
          ) : null}

          {showAdvancedCreate ? (
            <div className="space-y-3 pt-2 border-t border-white/10 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[#a1a8b0] font-bold ml-1">اختصار المركز:</span>
                {POS_CODE_PRESETS.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setPlayerPosCode(code)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${
                      playerPosCode === code
                        ? 'bg-[#94CB25] text-black border-[#94CB25]'
                        : 'bg-black border-white/10 text-[#a1a8b0]'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                <div>
                  <label className="block text-[#a1a8b0] mb-1">أهداف</label>
                  <input
                    type="number"
                    min={0}
                    value={playerGoalsInit}
                    onChange={(e) => setPlayerGoalsInit(e.target.value)}
                    className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                  />
                </div>
                <div>
                  <label className="block text-[#a1a8b0] mb-1">أسيست</label>
                  <input
                    type="number"
                    min={0}
                    value={playerAssistsInit}
                    onChange={(e) => setPlayerAssistsInit(e.target.value)}
                    className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                  />
                </div>
                <div>
                  <label className="block text-[#a1a8b0] mb-1">مباريات</label>
                  <input
                    type="number"
                    min={0}
                    value={playerMatchesInit}
                    onChange={(e) => setPlayerMatchesInit(e.target.value)}
                    className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                  />
                </div>
                <div>
                  <label className="block text-[#a1a8b0] mb-1">المسمى</label>
                  <input
                    value={playerPosTitle}
                    onChange={(e) => setPlayerPosTitle(e.target.value)}
                    className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                  />
                </div>
                <div>
                  <label className="block text-[#a1a8b0] mb-1">المحافظة</label>
                  <input
                    value={playerCity}
                    onChange={(e) => setPlayerCity(e.target.value)}
                    className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                  />
                </div>
                <div>
                  <label className="block text-[#a1a8b0] mb-1">القدم المفضلة</label>
                  <select
                    value={playerFoot}
                    onChange={(e) => setPlayerFoot(e.target.value)}
                    className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                  >
                    <option value="اليمنى">اليمنى</option>
                    <option value="اليسرى">اليسرى</option>
                    <option value="كلتاهما">كلتاهما</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#a1a8b0] mb-1">العمر</label>
                  <input
                    value={playerAge}
                    onChange={(e) => setPlayerAge(e.target.value)}
                    className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                  />
                </div>
                <div>
                  <label className="block text-[#a1a8b0] mb-1">الطول</label>
                  <input
                    value={playerHeight}
                    onChange={(e) => setPlayerHeight(e.target.value)}
                    className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                  />
                </div>
              </div>
            </div>
          ) : null}

          <MediaUploadBox
            label="صورة اللاعب (اختياري)"
            bucket="player-portraits"
            value={portraitUrl}
            onChange={setPortraitUrl}
            onError={notify}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 text-xs text-[#a1a8b0] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={keepCreatingOpen}
                onChange={(e) => setKeepCreatingOpen(e.target.checked)}
                className="accent-[#94CB25]"
              />
              <span>البقاء في النموذج لإضافة لاعب آخر لنفس النادي تلقائياً</span>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="px-6 h-10 rounded-xl bg-[#94CB25] text-black font-black text-xs hover:brightness-110 transition"
            >
              حفظ اللاعب + تفريغ الكاش
            </button>
          </div>
        </form>
      ) : null}

      {/* Players Content */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-10 text-center space-y-3">
          <div className="text-sm font-black text-[#a1a8b0]">
            لا يوجد لاعبون مطابقون لمعايير البحث الحالية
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
      ) : (
        <div className="space-y-3">
          {viewMode === 'table' ? (
            <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-black/60 text-[#a1a8b0] border-b border-white/10">
                  <tr>
                    <th className="p-3 text-right w-9">
                      <button type="button" onClick={toggleSelectAllVisible}>
                        {allVisibleSelected ? (
                          <CheckSquare className="w-4 h-4 text-[#94CB25]" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </th>
                    <th className="p-3 text-right">اللاعب</th>
                    <th className="p-3 text-right">النادي</th>
                    <th className="p-3 text-center">المركز</th>
                    <th className="p-3 text-center">القميص</th>
                    <th className="p-3 text-center">التقييم / 10</th>
                    <th className="p-3 text-center">أهداف</th>
                    <th className="p-3 text-center">أسيست</th>
                    <th className="p-3 text-center">مباريات</th>
                    <th className="p-3 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {displayedPlayers.map((p) => {
                    const clubTitle = p.club_name || clubNameById.get(p.club_id) || 'بدون نادٍ';
                    const isDup = duplicatePlayerIds.has(p.id);
                    const isSel = selectedSet.has(p.id);
                    const ratingNum = Number(p.match_rating ?? 6.0);
                    const ratingMeta = getRatingBadgeMeta(ratingNum);
                    return (
                      <tr
                        key={p.id}
                        className={`transition ${
                          isSel ? 'bg-[#94CB25]/8' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className="p-3">
                          <button type="button" onClick={() => toggleSelectOne(p.id)}>
                            {isSel ? (
                              <CheckSquare className="w-4 h-4 text-[#94CB25]" />
                            ) : (
                              <Square className="w-4 h-4 text-[#6c737c]" />
                            )}
                          </button>
                        </td>
                        <td className="p-3">
                          <div className="flex items-center gap-2.5">
                            {p.portrait_url ? (
                              <img
                                src={p.portrait_url}
                                alt={p.name_ar}
                                className="w-9 h-9 rounded-xl object-cover border border-[#94CB25]/35 shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#6c737c] shrink-0">
                                <Camera className="w-3.5 h-3.5" />
                              </div>
                            )}
                            <div>
                              <div className="font-black text-white">{p.name_ar}</div>
                              <div className="text-[10px] text-[#a1a8b0]">{p.market_value}</div>
                            </div>
                          </div>
                        </td>
                        <td className="p-3 font-bold text-[#d1d5db]">{clubTitle}</td>
                        <td className="p-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-black ${positionBadgeStyle(
                              p.position_ar
                            )}`}
                          >
                            {p.pos_code}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <span
                            className={`font-black tabular-nums ${
                              isDup ? 'text-amber-300' : 'text-white'
                            }`}
                          >
                            #{p.shirt_number}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-lg border font-black tabular-nums ${ratingMeta.cls}`}
                          >
                            {ratingNum.toFixed(1)} / 10
                          </span>
                        </td>
                        <td className="p-3">
                          <StatStepper
                            compact
                            accent
                            label="أهداف"
                            value={p.goals}
                            busy={busy}
                            onStep={(d) => void adjustPlayerStat(p, 'goals', d)}
                          />
                        </td>
                        <td className="p-3">
                          <StatStepper
                            compact
                            label="أسيست"
                            value={p.assists}
                            busy={busy}
                            onStep={(d) => void adjustPlayerStat(p, 'assists', d)}
                          />
                        </td>
                        <td className="p-3">
                          <StatStepper
                            compact
                            label="مباريات"
                            value={p.matches_played}
                            busy={busy}
                            onStep={(d) => void adjustPlayerStat(p, 'matches_played', d)}
                          />
                        </td>
                        <td className="p-3">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                patchPlayerQuick(
                                  p,
                                  { is_featured: !p.is_featured },
                                  p.is_featured
                                    ? `تمت إزالة ${p.name_ar} من المميزين`
                                    : `تم تمييز ${p.name_ar}`
                                )
                              }
                              className={`p-1.5 rounded-lg ${
                                p.is_featured ? 'text-amber-300' : 'text-[#6c737c]'
                              }`}
                            >
                              <Star className={`w-3.5 h-3.5 ${p.is_featured ? 'fill-amber-300' : ''}`} />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => openEditModal(p)}
                              className="p-1.5 rounded-lg bg-white/10 hover:bg-[#94CB25] hover:text-black"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setDeleteTarget(p)}
                              className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20"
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
            /* Upgraded Dark Emerald Pro Player Cards */
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {displayedPlayers.map((p) => {
                const clubTitle = p.club_name || clubNameById.get(p.club_id) || 'بدون نادٍ';
                const isDup = duplicatePlayerIds.has(p.id);
                const isSel = selectedSet.has(p.id);
                const ratingNum = Number(p.match_rating ?? 6.0);
                const ratingMeta = getRatingBadgeMeta(ratingNum);
                const totalContributions = p.goals + p.assists;
                const contribRate =
                  p.matches_played > 0
                    ? (totalContributions / p.matches_played).toFixed(1)
                    : totalContributions.toFixed(1);

                return (
                  <div
                    key={p.id}
                    className={`group relative overflow-hidden rounded-2xl border transition flex flex-col justify-between ${
                      isSel
                        ? 'bg-gradient-to-b from-[#162415] via-[#0b0e0b] to-[#080a08] border-[#94CB25]/70 shadow-lg shadow-[#94CB25]/10'
                        : 'bg-gradient-to-b from-[#111711] via-[#0b0d0b] to-[#080a08] border-white/12 hover:border-[#94CB25]/40'
                    }`}
                  >
                    {/* Card Content */}
                    <div className="p-4 space-y-3.5">
                      {/* Top Bar: Select + Rating Ring (/10) + Featured Star */}
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative shrink-0">
                            {p.portrait_url ? (
                              <img
                                src={p.portrait_url}
                                alt={p.name_ar}
                                className="w-16 h-16 rounded-2xl object-cover border-2 border-[#94CB25]/45 bg-black shadow-md"
                              />
                            ) : (
                              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#172117] to-black border-2 border-[#94CB25]/35 flex flex-col items-center justify-center">
                                <span className="text-lg font-black text-[#94CB25] leading-none">
                                  {p.shirt_number}
                                </span>
                                <span className="text-[10px] font-bold text-[#a1a8b0] mt-1">
                                  {p.pos_code}
                                </span>
                              </div>
                            )}

                            {/* Corner Shirt Pill */}
                            <span className="absolute -bottom-1.5 -left-1.5 px-1.5 py-0.5 rounded-md bg-black/90 border border-[#94CB25]/50 text-[#94CB25] text-[10px] font-black leading-none shadow">
                              #{p.shirt_number}
                            </span>

                            {/* Top-Right Select Checkbox */}
                            <button
                              type="button"
                              onClick={() => toggleSelectOne(p.id)}
                              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-md bg-black/90 border border-white/20 flex items-center justify-center text-[#a1a8b0] hover:text-[#94CB25]"
                              title="تحديد اللاعب"
                            >
                              {isSel ? (
                                <CheckSquare className="w-3.5 h-3.5 text-[#94CB25]" />
                              ) : (
                                <Square className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>

                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-1.5">
                              <h4 className="font-black text-[15px] text-white truncate">
                                {p.name_ar}
                              </h4>
                              {isDup ? (
                                <span
                                  className="inline-flex items-center text-amber-300 shrink-0"
                                  title="رقم قميص مكرر في النادي"
                                >
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                </span>
                              ) : null}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-md border text-[10px] font-black ${positionBadgeStyle(
                                  p.position_ar
                                )}`}
                              >
                                {p.pos_code} • {p.position_ar}
                              </span>
                              <span className="text-[11px] font-bold text-[#a1a8b0] truncate">
                                {clubTitle}
                              </span>
                            </div>

                            <div className="text-[10px] text-[#6c737c] truncate">
                              {p.pos_title} • {p.city}
                            </div>
                          </div>
                        </div>

                        {/* Hero /10 Rating Ring + Star */}
                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                patchPlayerQuick(
                                  p,
                                  { is_featured: !p.is_featured },
                                  p.is_featured
                                    ? `تمت إزالة ${p.name_ar} من المميزين`
                                    : `تم تمييز ${p.name_ar} في التطبيق`
                                )
                              }
                              title={p.is_featured ? 'إزالة من المميزين' : 'تمييز اللاعب'}
                              className={`p-1.5 rounded-lg border transition ${
                                p.is_featured
                                  ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                                  : 'bg-white/5 border-white/10 text-[#6c737c] hover:text-white'
                              }`}
                            >
                              <Star className={`w-3.5 h-3.5 ${p.is_featured ? 'fill-amber-300' : ''}`} />
                            </button>

                            <div
                              className={`px-2.5 py-1 rounded-xl border text-center leading-tight ${ratingMeta.cls}`}
                              title="التقييم من 10 بناءً على الأهداف والأسيست والمباريات"
                            >
                              <div className="text-sm font-black tabular-nums">
                                {ratingNum.toFixed(1)}
                                <span className="text-[10px] opacity-75">/10</span>
                              </div>
                              <div className="text-[9px] font-extrabold">{ratingMeta.label}</div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Contribution Insights Strip */}
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/55 border border-white/8 px-3 py-2 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-extrabold text-white">
                          <Flame className="w-3.5 h-3.5 text-[#94CB25]" />
                          <span>المساهمات:</span>
                          <span className="text-[#94CB25] font-black">{totalContributions}</span>
                        </span>
                        <span className="text-[#a1a8b0] font-bold">
                          معدل {contribRate} / مباراة
                        </span>
                        <span className="text-[#94CB25] font-black">{p.market_value}</span>
                      </div>

                      {/* Live Steppers (Goals / Assists / Matches) */}
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { field: 'goals' as const, label: 'أهداف', value: p.goals, accent: true },
                          {
                            field: 'assists' as const,
                            label: 'أسيست',
                            value: p.assists,
                            accent: false
                          },
                          {
                            field: 'matches_played' as const,
                            label: 'مباريات',
                            value: p.matches_played,
                            accent: false
                          }
                        ].map((item) => (
                          <div
                            key={item.field}
                            className="rounded-xl bg-black/75 border border-white/10 px-2 py-2 text-center space-y-1.5"
                          >
                            <div className="text-[10px] text-[#a1a8b0] font-bold">{item.label}</div>
                            <StatStepper
                              value={item.value}
                              busy={busy}
                              accent={item.accent}
                              label={item.label}
                              onStep={(d) => void adjustPlayerStat(p, item.field, d)}
                            />
                          </div>
                        ))}
                      </div>

                      {/* Action Footer */}
                      <div className="flex items-center justify-between pt-2 border-t border-white/10 text-[11px]">
                        <div className="text-[#a1a8b0] font-bold">
                          القدم: {p.preferred_foot} • {p.age}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openEditModal(p)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-[#94CB25] hover:text-black font-black transition"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setDeleteTarget(p)}
                            className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20"
                            title="حذف اللاعب"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Signature Emerald Glow Bar */}
                    <div className="h-[2px] w-2/3 mx-auto bg-gradient-to-r from-transparent via-[#94CB25]/70 to-transparent" />
                  </div>
                );
              })}
            </div>
          )}

          {filtered.length > visibleLimit ? (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((v) => v + 24)}
                className="px-4 h-9 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-extrabold"
              >
                عرض المزيد ({filtered.length - visibleLimit} متبقٍ)
              </button>
              <button
                type="button"
                onClick={() => setVisibleLimit(filtered.length)}
                className="px-4 h-9 rounded-xl bg-[#94CB25]/15 text-[#94CB25] border border-[#94CB25]/35 text-xs font-extrabold"
              >
                عرض الكل ({filtered.length})
              </button>
            </div>
          ) : null}
        </div>
      )}

      {/* Full Player Profile + /10 Performance Rating Modal (Zero Skills) */}
      {editing ? (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0b0d0b] border border-[#94CB25]/40 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-black text-sm">تعديل ملف اللاعب: {editing.name_ar}</h3>
                <p className="text-[11px] text-[#a1a8b0]">
                  {clubNameById.get(editing.club_id) ?? editing.club_name ?? ''} • {editing.pos_code} •
                  التقييم: {Number(editing.match_rating ?? 6.0).toFixed(1)} / 10
                </p>
              </div>
              <button type="button" onClick={() => setEditing(null)} className="text-[#a1a8b0]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-1.5 border-b border-white/10 pb-3">
              {[
                { key: 'basic' as const, label: 'البيانات والنقل' },
                { key: 'stats' as const, label: 'الأرقام والتقييم (/10)' },
                { key: 'history' as const, label: `الأندية السابقة (${(editing.previous_clubs ?? []).length})` }
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setModalTab(t.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                    modalTab === t.key
                      ? 'bg-[#94CB25] text-black'
                      : 'bg-white/5 text-[#a1a8b0] hover:bg-white/10'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {modalTab === 'basic' ? (
              <div className="space-y-4">
                <MediaUploadBox
                  label="صورة اللاعب"
                  bucket="player-portraits"
                  value={editing.portrait_url}
                  onChange={(url) => setEditing({ ...editing, portrait_url: url })}
                  onError={notify}
                />

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">اسم اللاعب</label>
                    <input
                      value={editing.name_ar}
                      onChange={(e) => setEditing({ ...editing, name_ar: e.target.value })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">النادي (نقل لاعب)</label>
                    <select
                      value={editing.club_id}
                      onChange={(e) => setEditing({ ...editing, club_id: e.target.value })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    >
                      {clubs.map((c) => (
                        <option key={c.id} value={c.id}>{c.name_ar}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">المركز</label>
                    <select
                      value={editing.position_ar}
                      onChange={(e) =>
                        updateEditStatAndRating(
                          'position_ar',
                          e.target.value as Player['position_ar']
                        )
                      }
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    >
                      <option value="هجوم">هجوم</option>
                      <option value="وسط">وسط</option>
                      <option value="دفاع">دفاع</option>
                      <option value="حارس">حارس</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">رمز المركز (RW/ST/GK)</label>
                    <input
                      value={editing.pos_code}
                      onChange={(e) =>
                        setEditing({ ...editing, pos_code: e.target.value.toUpperCase() })
                      }
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">المسمى</label>
                    <input
                      value={editing.pos_title}
                      onChange={(e) => setEditing({ ...editing, pos_title: e.target.value })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">رقم القميص</label>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={editing.shirt_number}
                      onChange={(e) =>
                        setEditing({ ...editing, shirt_number: Number(e.target.value) })
                      }
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                    {editShirtDuplicate ? (
                      <div className="flex items-center justify-between gap-1 mt-1 text-[10px] text-amber-300">
                        <span>مستخدم في النادي!</span>
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({ ...editing, shirt_number: suggestedEditShirt })
                          }
                          className="underline font-black"
                        >
                          استخدام #{suggestedEditShirt}
                        </button>
                      </div>
                    ) : null}
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">القيمة السوقية</label>
                    <input
                      value={editing.market_value}
                      onChange={(e) => setEditing({ ...editing, market_value: e.target.value })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">العمر</label>
                    <input
                      value={editing.age}
                      onChange={(e) => setEditing({ ...editing, age: e.target.value })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">الطول</label>
                    <input
                      value={editing.height}
                      onChange={(e) => setEditing({ ...editing, height: e.target.value })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">البلد</label>
                    <input
                      value={editing.country}
                      onChange={(e) => setEditing({ ...editing, country: e.target.value })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">المحافظة</label>
                    <input
                      value={editing.city}
                      onChange={(e) => setEditing({ ...editing, city: e.target.value })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">القدم المفضلة</label>
                    <select
                      value={editing.preferred_foot}
                      onChange={(e) => setEditing({ ...editing, preferred_foot: e.target.value })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    >
                      <option value="اليمنى">اليمنى</option>
                      <option value="اليسرى">اليسرى</option>
                      <option value="كلتاهما">كلتاهما</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(editing.is_featured)}
                      onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked })}
                      className="accent-[#94CB25] w-4 h-4"
                    />
                    <span className="font-bold text-white">عرض كلاعب مميز في التطبيق</span>
                  </label>

                  <div>
                    <label className="block text-[#a1a8b0] mb-1">نبذة عن اللاعب (اختياري)</label>
                    <textarea
                      rows={2}
                      value={editing.bio ?? ''}
                      onChange={(e) => setEditing({ ...editing, bio: e.target.value })}
                      placeholder="وصف مختصر لأسلوب لعب اللاعب أو أبرز إنجازاته..."
                      className="w-full rounded-xl bg-black border border-white/10 p-3 text-xs resize-none"
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {modalTab === 'stats' ? (
              <div className="space-y-4 text-xs">
                {/* 10-Point Performance Summary Card */}
                <div className="rounded-2xl bg-gradient-to-l from-[#94CB25]/15 via-black to-black border border-[#94CB25]/40 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-[11px] text-[#a1a8b0] font-bold">
                      تقييم الأداء المحسوب من الأهداف والأسيست والمباريات
                    </div>
                    <div className="text-2xl font-black text-[#94CB25] tabular-nums">
                      {Number(editing.match_rating ?? 6.0).toFixed(1)}{' '}
                      <span className="text-sm text-[#a1a8b0]">/ 10</span>
                    </div>
                    <div className="text-[11px] text-[#d1d5db]">
                      إجمالي المساهمات: <strong>{editing.goals + editing.assists}</strong> • المعدل:{' '}
                      <strong>
                        {editing.matches_played > 0
                          ? ((editing.goals + editing.assists) / editing.matches_played).toFixed(2)
                          : '0.00'}
                      </strong>{' '}
                      لكل مباراة
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        match_rating: computePlayerRating10({
                          goals: editing.goals,
                          assists: editing.assists,
                          matches_played: editing.matches_played,
                          position_ar: editing.position_ar
                        })
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl bg-[#94CB25] text-black font-black"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>إعادة الاحتساب من الإحصائيات</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">المباريات</label>
                    <input
                      type="number"
                      min={0}
                      value={editing.matches_played}
                      onChange={(e) =>
                        updateEditStatAndRating('matches_played', Number(e.target.value) || 0)
                      }
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">الأهداف</label>
                    <input
                      type="number"
                      min={0}
                      value={editing.goals}
                      onChange={(e) =>
                        updateEditStatAndRating('goals', Number(e.target.value) || 0)
                      }
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 text-[#94CB25] font-black"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">الأسيست</label>
                    <input
                      type="number"
                      min={0}
                      value={editing.assists}
                      onChange={(e) =>
                        updateEditStatAndRating('assists', Number(e.target.value) || 0)
                      }
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">تعديل التقييم (/10)</label>
                    <input
                      type="number"
                      step="0.1"
                      min={1}
                      max={10}
                      value={editing.match_rating}
                      onChange={(e) =>
                        setEditing({ ...editing, match_rating: Number(e.target.value) })
                      }
                      className="w-full h-9 rounded-xl bg-black border border-[#94CB25]/40 px-3 text-[#94CB25] font-black"
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {modalTab === 'history' ? (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap gap-2">
                  <input
                    value={prevPeriod}
                    onChange={(e) => setPrevPeriod(e.target.value)}
                    placeholder="الفترة (2023 - 2024)"
                    className="w-36 h-9 rounded-xl bg-black border border-white/10 px-3"
                  />
                  <input
                    value={prevClubName}
                    onChange={(e) => setPrevClubName(e.target.value)}
                    placeholder="اسم النادي السابق..."
                    className="flex-1 min-w-40 h-9 rounded-xl bg-black border border-white/10 px-3"
                  />
                  <button
                    type="button"
                    onClick={addPreviousClub}
                    className="px-4 h-9 rounded-xl bg-[#94CB25] text-black font-black"
                  >
                    + إضافة
                  </button>
                </div>

                {(editing.previous_clubs ?? []).length === 0 ? (
                  <div className="rounded-xl bg-black/50 border border-white/10 p-4 text-center text-[#a1a8b0]">
                    لا توجد أندية سابقة مسجلة لهذا اللاعب
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(editing.previous_clubs ?? []).map((item, idx) => (
                      <div
                        key={`${item.club}-${idx}`}
                        className="flex items-center justify-between rounded-xl bg-black/70 border border-white/10 px-3 py-2"
                      >
                        <div>
                          <span className="font-black text-white">{item.club}</span>
                          <span className="text-[#a1a8b0] mr-2">({item.period})</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              ...editing,
                              previous_clubs: (editing.previous_clubs ?? []).filter(
                                (_, i) => i !== idx
                              )
                            })
                          }
                          className="text-red-400 hover:text-red-300"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 h-9 rounded-xl bg-white/10 text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 h-9 rounded-xl bg-[#94CB25] text-black text-xs font-black"
              >
                حفظ التعديلات
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="حذف اللاعب"
        message={`هل أنت متأكد من حذف اللاعب "${deleteTarget?.name_ar ?? ''}"؟`}
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeletePlayer}
      />

      <ConfirmModal
        open={confirmBulkDelete}
        title="حذف جماعي للاعبين"
        message={`هل أنت متأكد من حذف ${selectedIds.length} لاعب محدد نهائياً من قاعدة البيانات؟`}
        busy={busy}
        onCancel={() => setConfirmBulkDelete(false)}
        onConfirm={() => void runBulkAction({ action: 'delete_many' })}
      />
    </section>
  );
}
