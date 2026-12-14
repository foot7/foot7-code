'use client';

import { useEffect, useMemo, useState } from 'react';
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
  Users,
  X
} from 'lucide-react';
import type {
  Club,
  ClubAchievementItem,
  ClubMediaItem,
  ClubStaffItem,
  Player,
  RankZone
} from '@/lib/types';
import { ConfirmModal, MediaUploadBox } from './UiHelpers';
import type { MutateFn } from './shared';

interface RecalcOptions {
  mode?: 'sort' | 'from_matches';
  qualifyCount?: number;
  playoffCount?: number;
}

interface ClubsTabProps {
  clubs: Club[];
  setClubs: React.Dispatch<React.SetStateAction<Club[]>>;
  players?: Player[];
  setPlayers?: React.Dispatch<React.SetStateAction<Player[]>>;
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  onRecalculateRanks: (opts?: RecalcOptions) => void;
  onClubDeleted?: (clubId: string) => void;
}

type ModalSection = 'info' | 'players' | 'album' | 'mgmt';

const POS_DEFAULTS: Record<Player['position_ar'], { code: string; title: string }> = {
  حارس: { code: 'GK', title: 'حارس مرمى' },
  دفاع: { code: 'CB', title: 'قلب دفاع' },
  وسط: { code: 'CM', title: 'لاعب وسط' },
  هجوم: { code: 'ST', title: 'مهاجم صريح' }
};

export function ClubsTab({
  clubs,
  setClubs,
  players = [],
  setPlayers,
  busy,
  apiMutate,
  notify,
  onRecalculateRanks,
  onClubDeleted
}: ClubsTabProps) {
  const [search, setSearch] = useState('');
  const [showWithdrawn, setShowWithdrawn] = useState(false);
  const [qualifyCount, setQualifyCount] = useState(
    () => clubs.filter((c) => c.rank_zone === 'qualify').length || 1
  );
  const [playoffCount, setPlayoffCount] = useState(
    () => clubs.filter((c) => c.rank_zone === 'playoff').length
  );
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Club | null>(null);
  const [modalSection, setModalSection] = useState<ModalSection>('info');
  const [deleteTarget, setDeleteTarget] = useState<Club | null>(null);

  // Extras & quick squad draft inside Club Modal
  const [staff, setStaff] = useState<ClubStaffItem[]>([]);
  const [achievements, setAchievements] = useState<ClubAchievementItem[]>([]);
  const [media, setMedia] = useState<ClubMediaItem[]>([]);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState('مدير فني');
  const [newAchTitle, setNewAchTitle] = useState('');
  const [newAchYear, setNewAchYear] = useState('2026');
  const [newMediaUrl, setNewMediaUrl] = useState<string | null>(null);
  const [newMediaTitle, setNewMediaTitle] = useState('');

  // Quick Add Player to Club inside Modal
  const [quickPlayerName, setQuickPlayerName] = useState('');
  const [quickPlayerPos, setQuickPlayerPos] = useState<Player['position_ar']>('هجوم');
  const [quickPlayerShirt, setQuickPlayerShirt] = useState('10');
  const [quickPlayerRating, setQuickPlayerRating] = useState('7.0');
  const [quickPlayerValue, setQuickPlayerValue] = useState('5,000 ج.م');

  // New Club Form State
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [city, setCity] = useState('القاهرة');
  const [stadiumName, setStadiumName] = useState('ملعب FOOT7');
  const [presidentName, setPresidentName] = useState('');
  const [marketValue, setMarketValue] = useState('15,000 ج.م');
  const [crestUrl, setCrestUrl] = useState<string | null>(null);

  useEffect(() => {
    setStaff([]);
    setAchievements([]);
    setMedia([]);
    if (!editing) return;
    const controller = new AbortController();
    fetch(`/api/admin/club-extras?clubId=${editing.id}`, { signal: controller.signal })
      .then((r) => {
        if (r.status === 401 && typeof window !== 'undefined') {
          window.location.assign('/login');
          return null;
        }
        return r.ok ? r.json() : null;
      })
      .then((json) => {
        if (!json || controller.signal.aborted) return;
        setStaff(json.staff ?? []);
        setAchievements(json.achievements ?? []);
        setMedia(json.media ?? []);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [editing?.id]);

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
        const okActive = showWithdrawn || c.is_active !== false;
        const okText = !q || c.name_ar.toLowerCase().includes(q) || c.city.toLowerCase().includes(q);
        return okActive && okText;
      })
      .sort((a, b) => a.rank_order - b.rank_order);
  }, [clubs, search, showWithdrawn]);

  const withdrawnCount = useMemo(
    () => clubs.filter((c) => c.is_active === false).length,
    [clubs]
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

  async function handleCreateClub(e: React.FormEvent) {
    e.preventDefault();
    if (!nameAr.trim()) return;
    const activeCount = clubs.filter((c) => c.is_active !== false).length;
    const out = await apiMutate<{ club: Club }>('/api/admin/clubs', 'POST', {
      slug: `club-${Date.now()}`,
      name_ar: nameAr.trim(),
      name_en: nameEn.trim() || nameAr.trim(),
      city: city.trim() || 'القاهرة',
      stadium_name: stadiumName.trim() || 'ملعب FOOT7',
      president_name: presidentName.trim() || 'رئيس النادي',
      market_value: marketValue.trim() || '15,000 ج.م',
      crest_url: crestUrl,
      rank_order: activeCount + 1
    });
    if (out?.club) {
      setClubs((prev) => [...prev, out.club]);
      setNameAr('');
      setNameEn('');
      setPresidentName('');
      setCrestUrl(null);
      setShowCreate(false);
      notify('تمت إضافة النادي للدوري بنجاح وتفريغ الكاش');
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const out = await apiMutate<{ club: Club }>('/api/admin/clubs', 'PATCH', {
      id: editing.id,
      name_ar: editing.name_ar,
      name_en: editing.name_en,
      city: editing.city,
      played: Number(editing.played),
      won: Number(editing.won),
      goal_diff: editing.goal_diff,
      points: Number(editing.points),
      rank_order: Number(editing.rank_order),
      rank_zone: editing.rank_zone,
      market_value: editing.market_value,
      value_growth: editing.value_growth,
      stadium_name: editing.stadium_name,
      president_name: editing.president_name,
      crest_url: editing.crest_url,
      bio: editing.bio
    });
    if (out?.club) {
      setClubs((prev) => prev.map((c) => (c.id === editing.id ? out.club : c)));
      setEditing(null);
      notify(`تم حفظ تعديلات ${out.club.name_ar}`);
    }
  }

  function openClubModal(club: Club, initialSection: ModalSection = 'info') {
    setModalSection(initialSection);
    setQuickPlayerName('');
    setEditing(club);
  }

  async function handleQuickAddPlayerToClub(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || !quickPlayerName.trim()) return;
    const meta = POS_DEFAULTS[quickPlayerPos];
    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'POST', {
      slug: `player-${Date.now()}`,
      club_id: editing.id,
      name_ar: quickPlayerName.trim(),
      position_ar: quickPlayerPos,
      pos_code: meta.code,
      pos_title: meta.title,
      shirt_number: Math.min(99, Math.max(1, Number(quickPlayerShirt) || 10)),
      match_rating: Math.min(10, Math.max(1, Number(quickPlayerRating) || 7.0)),
      market_value: quickPlayerValue.trim() || '5,000 ج.م',
      city: editing.city || 'القاهرة'
    });
    if (out?.player) {
      setPlayers?.((prev) => [out.player, ...prev]);
      setQuickPlayerName('');
      const nextNum = Math.min(99, (Number(quickPlayerShirt) || 10) + 1);
      setQuickPlayerShirt(String(nextNum));
      notify(`تمت إضافة ${out.player.name_ar} لقائمة ${editing.name_ar}`);
    }
  }

  async function handleRemovePlayerFromClub(player: Player) {
    const out = await apiMutate<{ deleted: boolean }>(
      `/api/admin/players?id=${player.id}`,
      'DELETE'
    );
    if (out?.deleted) {
      setPlayers?.((prev) => prev.filter((p) => p.id !== player.id));
      notify(`تم حذف ${player.name_ar}`);
    }
  }

  async function confirmDeleteClub() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    const out = await apiMutate<{ deleted: boolean }>(`/api/admin/clubs?id=${target.id}`, 'DELETE');
    if (out?.deleted) {
      setClubs((prev) => prev.filter((item) => item.id !== target.id));
      onClubDeleted?.(target.id);
      setDeleteTarget(null);
      notify(`تم حذف ${target.name_ar}`);
    }
  }

  async function addExtraStaff() {
    if (!editing || !newStaffName.trim()) return;
    const out = await apiMutate<{ item: ClubStaffItem }>('/api/admin/club-extras', 'POST', {
      kind: 'staff',
      club_id: editing.id,
      name: newStaffName.trim(),
      role: newStaffRole.trim() || 'عضو إدارة'
    });
    if (out?.item) {
      setStaff((prev) => [...prev, out.item]);
      setNewStaffName('');
      notify('تمت إضافة عضو الإدارة');
    }
  }

  async function addExtraAchievement() {
    if (!editing || !newAchTitle.trim()) return;
    const out = await apiMutate<{ item: ClubAchievementItem }>('/api/admin/club-extras', 'POST', {
      kind: 'achievement',
      club_id: editing.id,
      title: newAchTitle.trim(),
      season_year: newAchYear.trim() || '2026'
    });
    if (out?.item) {
      setAchievements((prev) => [...prev, out.item]);
      setNewAchTitle('');
      notify('تمت إضافة البطولة');
    }
  }

  async function addExtraMedia() {
    if (!editing || !newMediaUrl) return;
    const out = await apiMutate<{ item: ClubMediaItem }>('/api/admin/club-extras', 'POST', {
      kind: 'media',
      club_id: editing.id,
      media_type: 'photo',
      media_url: newMediaUrl,
      title: newMediaTitle.trim() || null
    });
    if (out?.item) {
      setMedia((prev) => [...prev, out.item]);
      setNewMediaUrl(null);
      setNewMediaTitle('');
      notify('تمت إضافة الصورة لألبوم النادي');
    }
  }

  async function deleteExtra(kind: 'staff' | 'achievement' | 'media', id: string) {
    if (!editing) return;
    const out = await apiMutate<{ deleted: boolean }>(
      `/api/admin/club-extras?kind=${kind}&id=${id}&clubId=${editing.id}`,
      'DELETE'
    );
    if (out?.deleted) {
      if (kind === 'staff') setStaff((prev) => prev.filter((x) => x.id !== id));
      if (kind === 'achievement') setAchievements((prev) => prev.filter((x) => x.id !== id));
      if (kind === 'media') setMedia((prev) => prev.filter((x) => x.id !== id));
      notify('تم الحذف وتحديث الكاش');
    }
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
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-[#94CB25]/20 hover:text-[#94CB25] text-xs font-extrabold transition"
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
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-extrabold"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#94CB25]" />
            <span>فرز الترتيب</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#94CB25] text-black text-xs font-black"
          >
            <Plus className="w-4 h-4" />
            <span>{showCreate ? 'إغلاق' : 'نادي جديد'}</span>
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
          className={`px-3 py-1 rounded-xl border text-[11px] font-bold transition ${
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

      {showCreate ? (
        <form
          onSubmit={handleCreateClub}
          className="rounded-2xl bg-[#0b0d0b] border border-[#94CB25]/35 p-4 grid sm:grid-cols-4 gap-3"
        >
          <input
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            placeholder="اسم النادي (عربي)"
            required
            className="h-10 rounded-xl bg-black border border-white/10 px-3 text-xs"
          />
          <input
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder="الاسم بالإنجليزية (اختياري)"
            className="h-10 rounded-xl bg-black border border-white/10 px-3 text-xs"
          />
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="المحافظة (مثال: الإسكندرية)"
            required
            className="h-10 rounded-xl bg-black border border-white/10 px-3 text-xs"
          />
          <input
            value={stadiumName}
            onChange={(e) => setStadiumName(e.target.value)}
            placeholder="اسم الملعب السباعي"
            required
            className="h-10 rounded-xl bg-black border border-white/10 px-3 text-xs"
          />
          <input
            value={presidentName}
            onChange={(e) => setPresidentName(e.target.value)}
            placeholder="رئيس / مدير الفريق"
            required
            className="h-10 rounded-xl bg-black border border-white/10 px-3 text-xs"
          />
          <input
            value={marketValue}
            onChange={(e) => setMarketValue(e.target.value)}
            placeholder="القيمة السوقية (15,000 ج.م)"
            className="sm:col-span-3 h-10 rounded-xl bg-black border border-white/10 px-3 text-xs"
          />
          <div className="sm:col-span-4">
            <MediaUploadBox
              label="شعار النادي (اختياري)"
              bucket="club-crests"
              value={crestUrl}
              onChange={setCrestUrl}
              onError={notify}
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="sm:col-span-4 h-10 rounded-xl bg-[#94CB25] text-black font-black text-xs"
          >
            حفظ النادي في Supabase
          </button>
        </form>
      ) : null}

      {/* Mobile Cards View */}
      <div className="md:hidden space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-6 text-center text-xs text-[#a1a8b0]">
            لا توجد أندية مطابقة — يمكنك إضافة نادٍ جديد من زر &quot;نادي جديد&quot;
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
                className={`rounded-2xl bg-[#0b0d0b] border border-white/10 p-3.5 space-y-3 ${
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

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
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
                      onClick={() => openClubModal(c, 'players')}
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
                      onClick={() => openClubModal(c, 'info')}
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
                  لا توجد أندية مطابقة — يمكنك إضافة نادٍ جديد من زر &quot;نادي جديد&quot;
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
                    className={`border-t border-white/10 hover:bg-white/[0.02] ${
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
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => openClubModal(c, 'players')}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/5 hover:bg-[#94CB25]/15 hover:text-[#94CB25] border border-white/10 text-[11px] font-bold transition"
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
                    <td className="p-3 flex items-center gap-1">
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
                        onClick={() => openClubModal(c, 'info')}
                        className="p-1.5 rounded-lg bg-white/10 text-white hover:bg-white/20"
                        title="تعديل النادي واللاعبين والألبوم والإدارة"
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

      {/* Comprehensive Club Editor Modal */}
      {editing ? (() => {
        const clubPlayers = players
          .filter((p) => p.club_id === editing.id)
          .sort((a, b) => a.shirt_number - b.shirt_number);
        const quickNum = Number(quickPlayerShirt);
        const dupShirt =
          Number.isFinite(quickNum) &&
          clubPlayers.some((p) => p.shirt_number === quickNum);

        return (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0b0d0b] border border-[#94CB25]/40 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm">إدارة النادي: {editing.name_ar}</h3>
              <button type="button" onClick={() => setEditing(null)} className="text-[#a1a8b0]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5 bg-black p-1 rounded-xl border border-white/10 text-xs">
              {[
                { k: 'info', l: 'البيانات والشعار' },
                { k: 'players', l: `قائمة اللاعبين (${clubPlayers.length})` },
                { k: 'album', l: `ألبوم الصور (${media.length})` },
                { k: 'mgmt', l: `الإدارة والبطولات (${staff.length + achievements.length})` }
              ].map((t) => (
                <button
                  key={t.k}
                  type="button"
                  onClick={() => setModalSection(t.k as ModalSection)}
                  className={`flex-1 min-w-24 h-8 px-2 rounded-lg font-extrabold transition ${
                    modalSection === t.k ? 'bg-[#94CB25] text-black' : 'text-[#a1a8b0]'
                  }`}
                >
                  {t.l}
                </button>
              ))}
            </div>

            {modalSection === 'info' ? (
              <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
                <MediaUploadBox
                  label="شعار النادي"
                  bucket="club-crests"
                  value={editing.crest_url}
                  onChange={(url) => setEditing({ ...editing, crest_url: url })}
                  onError={notify}
                />

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">اسم النادي</label>
                    <input
                      value={editing.name_ar}
                      onChange={(e) => setEditing({ ...editing, name_ar: e.target.value })}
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
                    <label className="block text-[#a1a8b0] mb-1">النقاط</label>
                    <input
                      type="number"
                      value={editing.points}
                      onChange={(e) => setEditing({ ...editing, points: Number(e.target.value) })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">لعب</label>
                    <input
                      type="number"
                      value={editing.played}
                      onChange={(e) => setEditing({ ...editing, played: Number(e.target.value) })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">فوز</label>
                    <input
                      type="number"
                      value={editing.won}
                      onChange={(e) => setEditing({ ...editing, won: Number(e.target.value) })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">فارق الأهداف</label>
                    <input
                      value={editing.goal_diff}
                      onChange={(e) => setEditing({ ...editing, goal_diff: e.target.value })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">الترتيب</label>
                    <input
                      type="number"
                      value={editing.rank_order}
                      onChange={(e) => setEditing({ ...editing, rank_order: Number(e.target.value) })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">النطاق</label>
                    <select
                      value={editing.rank_zone}
                      onChange={(e) =>
                        setEditing({ ...editing, rank_zone: e.target.value as RankZone })
                      }
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    >
                      <option value="qualify">متأهل</option>
                      <option value="playoff">ملحق</option>
                      <option value="out">خارج المنافسة</option>
                    </select>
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
                    <label className="block text-[#a1a8b0] mb-1">الملعب</label>
                    <input
                      value={editing.stadium_name}
                      onChange={(e) => setEditing({ ...editing, stadium_name: e.target.value })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                  <div>
                    <label className="block text-[#a1a8b0] mb-1">رئيس النادي</label>
                    <input
                      value={editing.president_name}
                      onChange={(e) => setEditing({ ...editing, president_name: e.target.value })}
                      className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[#a1a8b0] mb-1">نبذة عن النادي</label>
                  <textarea
                    rows={3}
                    value={editing.bio}
                    onChange={(e) => setEditing({ ...editing, bio: e.target.value })}
                    className="w-full rounded-xl bg-black border border-white/10 p-3"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditing(null)}
                    className="px-4 h-9 rounded-xl bg-white/10 font-bold"
                  >
                    إغلاق
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 h-9 rounded-xl bg-[#94CB25] text-black font-black"
                  >
                    حفظ التعديلات
                  </button>
                </div>
              </form>
            ) : null}

            {modalSection === 'players' ? (
              <div className="space-y-3 text-xs">
                <form
                  onSubmit={handleQuickAddPlayerToClub}
                  className="rounded-xl bg-black border border-white/10 p-3 space-y-2.5"
                >
                  <div className="font-black text-[#94CB25]">
                    إضافة لاعب سريع إلى {editing.name_ar} (عدد غير محدود)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <input
                      value={quickPlayerName}
                      onChange={(e) => setQuickPlayerName(e.target.value)}
                      placeholder="اسم اللاعب *"
                      className="col-span-2 h-9 rounded-lg bg-[#0b0d0b] border border-white/10 px-3"
                      required
                    />
                    <select
                      value={quickPlayerPos}
                      onChange={(e) =>
                        setQuickPlayerPos(e.target.value as Player['position_ar'])
                      }
                      className="h-9 rounded-lg bg-[#0b0d0b] border border-white/10 px-2"
                    >
                      <option value="هجوم">هجوم</option>
                      <option value="وسط">وسط</option>
                      <option value="دفاع">دفاع</option>
                      <option value="حارس">حارس</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={quickPlayerShirt}
                      onChange={(e) => setQuickPlayerShirt(e.target.value)}
                      placeholder="القميص"
                      className="h-9 rounded-lg bg-[#0b0d0b] border border-white/10 px-2 text-center"
                    />
                    <input
                      type="number"
                      min={1}
                      max={10}
                      step="0.1"
                      value={quickPlayerRating}
                      onChange={(e) => setQuickPlayerRating(e.target.value)}
                      placeholder="تقييم /10"
                      className="h-9 rounded-lg bg-[#0b0d0b] border border-white/10 px-2 text-center"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        value={quickPlayerValue}
                        onChange={(e) => setQuickPlayerValue(e.target.value)}
                        placeholder="القيمة (5,000 ج.م)"
                        className="w-32 h-8 rounded-lg bg-[#0b0d0b] border border-white/10 px-2.5"
                      />
                      {dupShirt ? (
                        <span className="text-[11px] font-bold text-amber-300">
                          تنبيه: القميص #{quickNum} مستخدم حالياً في الفريق
                        </span>
                      ) : null}
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 h-8 rounded-lg bg-[#94CB25] text-black font-black"
                    >
                      + إضافة للفريق
                    </button>
                  </div>
                </form>

                {clubPlayers.length === 0 ? (
                  <div className="rounded-xl bg-black/50 border border-white/10 p-5 text-center text-[#a1a8b0]">
                    لا يوجد لاعبون مسجلون لهذا النادي حتى الآن
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {clubPlayers.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-xl bg-black px-3 py-2 border border-white/10"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-[#94CB25]/15 text-[#94CB25] font-black flex items-center justify-center shrink-0">
                            #{p.shirt_number}
                          </span>
                          <div className="min-w-0">
                            <div className="font-bold truncate">{p.name_ar}</div>
                            <div className="text-[10px] text-[#a1a8b0]">
                              {p.pos_title} ({p.position_ar}) • {p.goals} هدف •{' '}
                              {Number(p.match_rating ?? 7).toFixed(1)}/10
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRemovePlayerFromClub(p)}
                          className="p-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20"
                          title="حذف اللاعب"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            {modalSection === 'album' ? (
              <div className="space-y-3 text-xs">
                <MediaUploadBox
                  label="رفع صورة جديدة لألبوم النادي"
                  bucket="club-media"
                  value={newMediaUrl}
                  onChange={setNewMediaUrl}
                  onError={notify}
                />
                <div className="flex gap-2">
                  <input
                    value={newMediaTitle}
                    onChange={(e) => setNewMediaTitle(e.target.value)}
                    placeholder="وصف اللقطة (اختياري)"
                    className="flex-1 h-9 rounded-xl bg-black border border-white/10 px-3"
                  />
                  <button
                    type="button"
                    disabled={busy || !newMediaUrl}
                    onClick={addExtraMedia}
                    className="px-4 h-9 rounded-xl bg-[#94CB25] text-black font-black disabled:opacity-40"
                  >
                    إضافة للألبوم
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2">
                  {media.map((m) => (
                    <div key={m.id} className="relative rounded-xl overflow-hidden border border-white/10 bg-black">
                      <img src={m.media_url} alt={m.title ?? ''} className="w-full h-24 object-cover" />
                      <button
                        type="button"
                        onClick={() => deleteExtra('media', m.id)}
                        className="absolute top-1.5 left-1.5 p-1 rounded-lg bg-black/75 text-red-400 hover:bg-red-500 hover:text-white"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {modalSection === 'mgmt' ? (
              <div className="space-y-4 text-xs">
                <div className="space-y-2">
                  <div className="font-black text-[#94CB25]">مجلس الإدارة والجهاز الفني</div>
                  <div className="flex gap-2">
                    <input
                      value={newStaffName}
                      onChange={(e) => setNewStaffName(e.target.value)}
                      placeholder="الاسم"
                      className="flex-1 h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                    <input
                      value={newStaffRole}
                      onChange={(e) => setNewStaffRole(e.target.value)}
                      placeholder="المنصب"
                      className="w-36 h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={addExtraStaff}
                      className="px-3.5 h-9 rounded-xl bg-[#94CB25] text-black font-black"
                    >
                      إضافة
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {staff.map((s) => (
                      <div key={s.id} className="flex items-center justify-between rounded-xl bg-black px-3 py-2 border border-white/10">
                        <div>
                          <span className="font-bold">{s.name}</span>{' '}
                          <span className="text-[#a1a8b0]">— {s.role}</span>
                        </div>
                        <button type="button" onClick={() => deleteExtra('staff', s.id)} className="text-red-400">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-white/10 pt-3">
                  <div className="font-black text-[#94CB25]">بطولات وإنجازات النادي</div>
                  <div className="flex gap-2">
                    <input
                      value={newAchTitle}
                      onChange={(e) => setNewAchTitle(e.target.value)}
                      placeholder="اسم البطولة / اللقب"
                      className="flex-1 h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                    <input
                      value={newAchYear}
                      onChange={(e) => setNewAchYear(e.target.value)}
                      placeholder="السنة"
                      className="w-24 h-9 rounded-xl bg-black border border-white/10 px-3"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={addExtraAchievement}
                      className="px-3.5 h-9 rounded-xl bg-[#94CB25] text-black font-black"
                    >
                      إضافة
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {achievements.map((a) => (
                      <div key={a.id} className="flex items-center justify-between rounded-xl bg-black px-3 py-2 border border-white/10">
                        <div>
                          <span className="font-bold">{a.title}</span>{' '}
                          <span className="text-[#94CB25]">({a.season_year})</span>
                        </div>
                        <button type="button" onClick={() => deleteExtra('achievement', a.id)} className="text-red-400">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
        );
      })() : null}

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
