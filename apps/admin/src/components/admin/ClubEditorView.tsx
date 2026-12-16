'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Image as ImageIcon,
  Pencil,
  Plus,
  RotateCcw,
  Shield,
  Trash2,
  Trophy,
  UserPlus,
  Users
} from 'lucide-react';
import { computePlayerRating10 } from '@/lib/player-rating';
import type {
  Club,
  ClubAchievementItem,
  ClubMediaItem,
  ClubStaffItem,
  MatchRecord,
  Player,
  RankZone
} from '@/lib/types';
import {
  AppPlayerProCard,
  findNextAvailableShirt,
  POSITION_DEFAULTS
} from './PlayerShared';
import { PlayerPhotosPanel } from './PlayerPhotosPanel';
import { ConfirmModal, MediaUploadBox, QuickStatStepper } from './UiHelpers';
import type { MutateFn } from './shared';

export type ClubEditorSection = 'info' | 'players' | 'album' | 'mgmt';
const MAX_CLUB_SQUAD_SIZE = 20;

interface ClubEditorViewProps {
  club: Club | null;
  initialSection?: ClubEditorSection;
  clubs: Club[];
  players: Player[];
  setPlayers?: React.Dispatch<React.SetStateAction<Player[]>>;
  matches: MatchRecord[];
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  onBack: () => void;
  onSaved: (saved: Club, isEdit: boolean, stayInPlayers?: boolean) => void;
  onToggleActive?: (club: Club) => void;
  onRequestDeleteClub?: (club: Club) => void;
  onOpenPlayerEditor?: (opts: { mode: 'create' | 'edit'; player?: Player; clubId: string }) => void;
  onOpenMatch?: (matchId: string) => void;
}

export function ClubEditorView({
  club,
  initialSection = 'info',
  clubs,
  players,
  setPlayers,
  busy,
  apiMutate,
  notify,
  onBack,
  onSaved,
  onToggleActive,
  onRequestDeleteClub,
  onOpenPlayerEditor
}: ClubEditorViewProps) {
  const isEdit = Boolean(club);
  const [section, setSection] = useState<ClubEditorSection>(initialSection);

  // Unified Create / Edit Club Fields
  const [nameAr, setNameAr] = useState(club?.name_ar ?? '');
  const [nameEn, setNameEn] = useState(club?.name_en ?? '');
  const [city, setCity] = useState(club?.city ?? 'القاهرة');
  const [country, setCountry] = useState(club?.country ?? 'مصر');
  const [foundedYear, setFoundedYear] = useState<number>(club?.founded_year ?? 2020);
  const [stadiumName, setStadiumName] = useState(club?.stadium_name ?? 'ملعب FOOT7');
  const [stadiumCapacity, setStadiumCapacity] = useState(club?.stadium_capacity ?? '٢,٠٠٠ متفرج');
  const [stadiumSurface, setStadiumSurface] = useState(club?.stadium_surface ?? 'نجيل صناعي');
  const [presidentName, setPresidentName] = useState(club?.president_name ?? '');
  const [presidentRole, setPresidentRole] = useState(club?.president_role ?? 'رئيس النادي');
  const [marketValue, setMarketValue] = useState(club?.market_value ?? '15,000 ج.م');
  const [valueGrowth, setValueGrowth] = useState(club?.value_growth ?? '+5.0%');
  const [points, setPoints] = useState<number>(club?.points ?? 0);
  const [played, setPlayed] = useState<number>(club?.played ?? 0);
  const [won, setWon] = useState<number>(club?.won ?? 0);
  const goalDiff = club?.goal_diff ?? '0';
  const [rankOrder, setRankOrder] = useState<number>(
    club?.rank_order ?? clubs.filter((c) => c.is_active !== false).length + 1
  );
  const [rankZone, setRankZone] = useState<RankZone>(club?.rank_zone ?? 'qualify');
  const [crestUrl, setCrestUrl] = useState<string | null>(club?.crest_url ?? null);
  const [stadiumImageUrl, setStadiumImageUrl] = useState<string | null>(
    club?.stadium_image_url ?? null
  );
  const [pendingAlbumUrls, setPendingAlbumUrls] = useState<string[]>([]);
  const [bio, setBio] = useState(club?.bio ?? '');

  // Extras state
  const [staff, setStaff] = useState<ClubStaffItem[]>([]);
  const [achievements, setAchievements] = useState<ClubAchievementItem[]>([]);
  const [media, setMedia] = useState<ClubMediaItem[]>([]);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState('مدير فني');
  const [newStaffAvatarUrl, setNewStaffAvatarUrl] = useState<string | null>(null);
  const [newAchTitle, setNewAchTitle] = useState('');
  const [newAchYear, setNewAchYear] = useState('2026');
  const [newMediaUrl, setNewMediaUrl] = useState<string | null>(null);
  const [newMediaTitle, setNewMediaTitle] = useState('');

  // Inline Quick Add Player inside Club Squad
  const [quickPlayerName, setQuickPlayerName] = useState('');
  const [quickPlayerPos, setQuickPlayerPos] = useState<Player['position_ar']>('هجوم');
  const [quickPlayerShirt, setQuickPlayerShirt] = useState(() =>
    club ? String(findNextAvailableShirt(players, club.id)) : '10'
  );
  const [quickPlayerValue, setQuickPlayerValue] = useState('5,000 ج.م');

  // Pull existing player from another club into this club
  const [pullPlayerId, setPullPlayerId] = useState('');
  const [signMarketId, setSignMarketId] = useState('');
  const [transferringId, setTransferringId] = useState<string | null>(null);
  const [transferTargetClubId, setTransferTargetClubId] = useState('');
  const [playerDeleteTarget, setPlayerDeleteTarget] = useState<Player | null>(null);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection, club?.id]);

  useEffect(() => {
    setNameAr(club?.name_ar ?? '');
    setNameEn(club?.name_en ?? '');
    setCity(club?.city ?? 'القاهرة');
    setCountry(club?.country ?? 'مصر');
    setFoundedYear(club?.founded_year ?? 2020);
    setStadiumName(club?.stadium_name ?? 'ملعب FOOT7');
    setStadiumCapacity(club?.stadium_capacity ?? '٢,٠٠٠ متفرج');
    setStadiumSurface(club?.stadium_surface ?? 'نجيل صناعي');
    setPresidentName(club?.president_name ?? '');
    setPresidentRole(club?.president_role ?? 'رئيس النادي');
    setMarketValue(club?.market_value ?? '15,000 ج.م');
    setValueGrowth(club?.value_growth ?? '+5.0%');
    setPoints(club?.points ?? 0);
    setPlayed(club?.played ?? 0);
    setWon(club?.won ?? 0);
    setRankOrder(
      club?.rank_order ?? clubs.filter((c) => c.is_active !== false).length + 1
    );
    setRankZone(club?.rank_zone ?? 'qualify');
    setCrestUrl(club?.crest_url ?? null);
    setStadiumImageUrl(club?.stadium_image_url ?? null);
    setPendingAlbumUrls([]);
    setNewStaffAvatarUrl(null);
    setBio(club?.bio ?? '');
    setQuickPlayerShirt(club ? String(findNextAvailableShirt(players, club.id)) : '10');
    setPullPlayerId('');
    setTransferringId(null);
  }, [club?.id]);

  useEffect(() => {
    setStaff([]);
    setAchievements([]);
    setMedia([]);
    if (!club) return;
    const controller = new AbortController();
    fetch(`/api/admin/club-extras?clubId=${club.id}`, { signal: controller.signal })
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
  }, [club?.id]);

  const clubPlayers = useMemo(
    () =>
      club
        ? players
            .filter((p) => p.club_id === club.id && !p.is_free_agent)
            .sort((a, b) => a.shirt_number - b.shirt_number)
        : [],
    [club, players]
  );
  const isSquadFull = clubPlayers.length >= MAX_CLUB_SQUAD_SIZE;

  const marketPlayers = useMemo(
    () =>
      players
        .filter((p) => p.is_free_agent || !p.club_id)
        .sort((a, b) => a.name_ar.localeCompare(b.name_ar, 'ar')),
    [players]
  );

  const otherPlayers = useMemo(
    () =>
      club
        ? players
            .filter((p) => p.club_id && p.club_id !== club.id && !p.is_free_agent)
            .sort((a, b) => a.name_ar.localeCompare(b.name_ar, 'ar'))
        : [],
    [club, players]
  );

  const otherClubs = useMemo(
    () =>
      clubs.filter(
        (c) =>
          c.id !== club?.id &&
          c.is_active !== false &&
          c.slug !== '__free_agent_market__'
      ),
    [clubs, club?.id]
  );

  const squadGoals = useMemo(
    () => clubPlayers.reduce((sum, p) => sum + (p.goals || 0), 0),
    [clubPlayers]
  );
  const avgSquadRating = useMemo(() => {
    if (clubPlayers.length === 0) return null;
    const sum = clubPlayers.reduce((acc, p) => acc + Number(p.match_rating ?? 6), 0);
    return (sum / clubPlayers.length).toFixed(1);
  }, [clubPlayers]);

  const clubNameLookup = useMemo(() => new Map(clubs.map((c) => [c.id, c.name_ar])), [clubs]);

  const quickNum = Number(quickPlayerShirt);
  const dupShirt =
    Boolean(club) &&
    Number.isFinite(quickNum) &&
    clubPlayers.some((p) => p.shirt_number === quickNum);
  const suggestedQuickShirt = club ? findNextAvailableShirt(players, club.id) : 10;

  async function submitClubForm(stayInPlayers = false) {
    if (nameAr.trim().length < 2) {
      notify('يرجى إدخال اسم النادي بالعربية');
      return;
    }

    if (isEdit && club) {
      const out = await apiMutate<{ club: Club }>('/api/admin/clubs', 'PATCH', {
        id: club.id,
        name_ar: nameAr.trim(),
        name_en: nameEn.trim() || nameAr.trim(),
        city: city.trim() || 'القاهرة',
        country: country.trim() || 'مصر',
        founded_year: Number(foundedYear) || 2020,
        played: Math.max(0, Number(played) || 0),
        won: Math.max(0, Number(won) || 0),
        goal_diff: goalDiff.trim() || '0',
        points: Math.max(0, Number(points) || 0),
        rank_order: Math.max(1, Number(rankOrder) || 1),
        rank_zone: rankZone,
        market_value: marketValue.trim() || '15,000 ج.م',
        value_growth: valueGrowth.trim() || '+5.0%',
        stadium_name: stadiumName.trim() || 'ملعب FOOT7',
        stadium_capacity: stadiumCapacity.trim() || '٢,٠٠٠ متفرج',
        stadium_surface: stadiumSurface.trim() || 'نجيل صناعي',
        president_name: presidentName.trim() || 'رئيس النادي',
        president_role: presidentRole.trim() || 'رئيس النادي',
        crest_url: crestUrl,
        stadium_image_url: stadiumImageUrl,
        bio: bio.trim()
      });
      if (out?.club) {
        onSaved(out.club, true, false);
        notify(`تم حفظ تعديلات ${out.club.name_ar} وتحديث الكاش`);
      }
      return;
    }

    const activeCount = clubs.filter((c) => c.is_active !== false).length;
    const out = await apiMutate<{ club: Club }>('/api/admin/clubs', 'POST', {
      slug: `club-${Date.now()}`,
      name_ar: nameAr.trim(),
      name_en: nameEn.trim() || nameAr.trim(),
      city: city.trim() || 'القاهرة',
      country: country.trim() || 'مصر',
      founded_year: Number(foundedYear) || 2020,
      stadium_name: stadiumName.trim() || 'ملعب FOOT7',
      stadium_capacity: stadiumCapacity.trim() || '٢,٠٠٠ متفرج',
      stadium_surface: stadiumSurface.trim() || 'نجيل صناعي',
      president_name: presidentName.trim() || 'رئيس النادي',
      president_role: presidentRole.trim() || 'رئيس النادي',
      market_value: marketValue.trim() || '15,000 ج.م',
      value_growth: valueGrowth.trim() || '+5.0%',
      rank_zone: rankZone,
      crest_url: crestUrl,
      stadium_image_url: stadiumImageUrl,
      bio: bio.trim(),
      rank_order: activeCount + 1
    });
    if (out?.club) {
      if (pendingAlbumUrls.length > 0) {
        await Promise.all(
          pendingAlbumUrls.map((mediaUrl) =>
            apiMutate<{ item: ClubMediaItem }>('/api/admin/club-extras', 'POST', {
              kind: 'media',
              club_id: out.club.id,
              media_type: 'photo',
              media_url: mediaUrl,
              title: null
            })
          )
        );
        setPendingAlbumUrls([]);
      }
      onSaved(out.club, false, stayInPlayers);
      notify(
        stayInPlayers
          ? `تم إنشاء ${out.club.name_ar} — يمكنك الآن إضافة لاعبي الفريق`
          : `تمت إضافة نادي ${out.club.name_ar} بنجاح`
      );
    }
  }

  async function handleQuickAddPlayer(e: React.FormEvent) {
    e.preventDefault();
    if (!club || !quickPlayerName.trim()) return;
    if (isSquadFull) {
      notify(`وصل ${club.name_ar} للحد الأقصى (${MAX_CLUB_SQUAD_SIZE} لاعباً)`);
      return;
    }
    const meta = POSITION_DEFAULTS[quickPlayerPos];
    const rating = computePlayerRating10({
      goals: 0,
      assists: 0,
      matches_played: 0,
      position_ar: quickPlayerPos
    });
    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'POST', {
      slug: `player-${Date.now()}`,
      club_id: club.id,
      is_free_agent: false,
      name_ar: quickPlayerName.trim(),
      position_ar: quickPlayerPos,
      pos_code: meta.code,
      pos_title: meta.title,
      shirt_number: Math.min(99, Math.max(1, Number(quickPlayerShirt) || suggestedQuickShirt)),
      match_rating: rating,
      ovr_rating: Math.min(99, Math.max(40, Math.round(rating * 10))),
      market_value: quickPlayerValue.trim() || '5,000 ج.م',
      city: club.city || 'القاهرة'
    });
    if (out?.player) {
      setPlayers?.((prev) => {
        const nextList = [out.player, ...prev];
        setQuickPlayerShirt(String(findNextAvailableShirt(nextList, club.id)));
        return nextList;
      });
      setQuickPlayerName('');
      notify(`تمت إضافة ${out.player.name_ar} إلى قائمة ${club.name_ar}`);
    }
  }

  async function transferPlayerToClub(targetPlayer: Player, destClub: Club) {
    const destCount = players.filter(
      (p) => p.club_id === destClub.id && !p.is_free_agent && p.id !== targetPlayer.id
    ).length;
    if (destCount >= MAX_CLUB_SQUAD_SIZE) {
      notify(`الحد الأقصى لقائمة ${destClub.name_ar} هو ${MAX_CLUB_SQUAD_SIZE} لاعباً فقط`);
      return;
    }

    const prevClub = clubs.find((c) => c.id === targetPlayer.club_id);
    const destUsed = new Set(
      players
        .filter((p) => p.club_id === destClub.id && p.id !== targetPlayer.id)
        .map((p) => p.shirt_number)
    );
    const nextShirt = destUsed.has(targetPlayer.shirt_number)
      ? findNextAvailableShirt(players, destClub.id, targetPlayer.id)
      : targetPlayer.shirt_number;

    const prevHistory = Array.isArray(targetPlayer.previous_clubs)
      ? [...targetPlayer.previous_clubs]
      : [];
    const nextHistory =
      prevClub && prevClub.id !== destClub.id
        ? [
            {
              period: '2025 - 2026',
              club: prevClub.name_ar,
              en: prevClub.name_en || '',
              crest: prevClub.crest_url || ''
            },
            ...prevHistory.filter((item) => item.club !== prevClub.name_ar)
          ]
        : prevHistory;

    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: targetPlayer.id,
      club_id: destClub.id,
      is_free_agent: false,
      shirt_number: nextShirt,
      previous_clubs: nextHistory
    });
    if (out?.player) {
      setPlayers?.((prev) => prev.map((p) => (p.id === targetPlayer.id ? { ...p, ...out.player } : p)));
      setTransferringId(null);
      setPullPlayerId('');
      setSignMarketId('');
      notify(`تم ضم ${out.player.name_ar} إلى ${destClub.name_ar} (قميص #${out.player.shirt_number})`);
    }
  }

  async function releasePlayerToMarket(targetPlayer: Player) {
    if (!club) return;
    const prevHistory = Array.isArray(targetPlayer.previous_clubs)
      ? [...targetPlayer.previous_clubs]
      : [];
    const nextHistory = [
      {
        period: '2025 - 2026',
        club: club.name_ar,
        en: club.name_en || '',
        crest: club.crest_url || ''
      },
      ...prevHistory.filter((item) => item.club !== club.name_ar)
    ];

    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: targetPlayer.id,
      club_id: null,
      is_free_agent: true,
      previous_clubs: nextHistory
    });
    if (out?.player) {
      setPlayers?.((prev) => prev.map((p) => (p.id === targetPlayer.id ? { ...p, ...out.player } : p)));
      setTransferringId(null);
      notify(`تم طرح ${out.player.name_ar} في سوق الانتقالات وإزالته من ${club.name_ar}`);
    }
  }

  async function toggleClubPlayerFeatured(targetPlayer: Player) {
    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: targetPlayer.id,
      is_featured: !targetPlayer.is_featured
    });
    if (out?.player) {
      setPlayers?.((prev) => prev.map((p) => (p.id === targetPlayer.id ? { ...p, ...out.player } : p)));
    }
  }

  async function adjustSquadPlayerStat(
    targetPlayer: Player,
    field: 'goals' | 'assists',
    delta: number
  ) {
    const nextVal = Math.max(0, targetPlayer[field] + delta);
    const out = await apiMutate<{ player: Player }>('/api/admin/players', 'PATCH', {
      id: targetPlayer.id,
      [field]: nextVal
    });
    if (out?.player) {
      setPlayers?.((prev) =>
        prev.map((p) => (p.id === targetPlayer.id ? { ...p, ...out.player } : p))
      );
      notify(
        field === 'goals'
          ? `تم تحديث أهداف ${targetPlayer.name_ar} إلى ${nextVal}`
          : `تم تحديث صناعة ${targetPlayer.name_ar} إلى ${nextVal}`
      );
    }
  }

  async function confirmDeleteClubPlayer() {
    if (!playerDeleteTarget) return;
    const target = playerDeleteTarget;
    const out = await apiMutate<{ deleted: boolean }>(
      `/api/admin/players?id=${target.id}`,
      'DELETE'
    );
    if (out?.deleted) {
      setPlayers?.((prev) => prev.filter((p) => p.id !== target.id));
      setPlayerDeleteTarget(null);
      notify(`تم حذف اللاعب ${target.name_ar}`);
    }
  }

  async function addExtraStaff() {
    if (!club || !newStaffName.trim()) return;
    const out = await apiMutate<{ item: ClubStaffItem }>('/api/admin/club-extras', 'POST', {
      kind: 'staff',
      club_id: club.id,
      name: newStaffName.trim(),
      role: newStaffRole.trim() || 'عضو إدارة',
      avatar_url: newStaffAvatarUrl
    });
    if (out?.item) {
      setStaff((prev) => [...prev, out.item]);
      setNewStaffName('');
      setNewStaffAvatarUrl(null);
      notify('تمت إضافة عضو الإدارة');
    }
  }

  async function addExtraAchievement() {
    if (!club || !newAchTitle.trim()) return;
    const out = await apiMutate<{ item: ClubAchievementItem }>('/api/admin/club-extras', 'POST', {
      kind: 'achievement',
      club_id: club.id,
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
    if (!club || !newMediaUrl) return;
    const out = await apiMutate<{ item: ClubMediaItem }>('/api/admin/club-extras', 'POST', {
      kind: 'media',
      club_id: club.id,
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
    if (!club) return;
    const out = await apiMutate<{ deleted: boolean }>(
      `/api/admin/club-extras?kind=${kind}&id=${id}&clubId=${club.id}`,
      'DELETE'
    );
    if (out?.deleted) {
      if (kind === 'staff') setStaff((prev) => prev.filter((x) => x.id !== id));
      if (kind === 'achievement') setAchievements((prev) => prev.filter((x) => x.id !== id));
      if (kind === 'media') setMedia((prev) => prev.filter((x) => x.id !== id));
      notify('تم الحذف وتحديث الكاش');
    }
  }

  const isWithdrawn = club?.is_active === false;

  return (
    <section className="space-y-3.5">
      {/* Top Page Bar */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-extrabold text-white transition cursor-pointer shrink-0"
          >
            <ArrowRight className="w-3.5 h-3.5 text-[#94CB25]" />
            <span>العودة للأندية</span>
          </button>

          {crestUrl ? (
            <img
              src={crestUrl}
              alt={nameAr || 'شعار النادي'}
              className="w-9 h-9 rounded-lg object-cover border border-white/10 bg-black shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-[#0f1310] border border-[#94CB25]/25 flex items-center justify-center text-[#94CB25] shrink-0">
              <Shield className="w-4 h-4" />
            </div>
          )}

          <div className="min-w-0">
            <h2 className="text-sm font-black text-white truncate">
              {isEdit ? `ملف النادي: ${club?.name_ar}` : 'إضافة نادٍ جديد'}
            </h2>
            <p className="text-[11px] text-[#6c737c] truncate">
              {isEdit
                ? `${city} • المركز #${club?.rank_order} • ${club?.points} نقطة • ${clubPlayers.length} / 20 لاعب`
                : 'إنشاء فريق جديد وربطه مباشرة بقائمة اللاعبين والجدول'}
            </p>
          </div>
        </div>

        {isEdit && club ? (
          <div className="flex flex-wrap items-center gap-2">
            {onToggleActive ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onToggleActive(club)}
                className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border text-xs font-extrabold transition cursor-pointer ${
                  isWithdrawn
                    ? 'bg-[#94CB25]/15 border-[#94CB25]/40 text-[#94CB25]'
                    : 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
                }`}
              >
                {isWithdrawn ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                <span>{isWithdrawn ? 'إعادة تنشيط' : 'أرشفة كمنسحب'}</span>
              </button>
            ) : null}

            {onRequestDeleteClub ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onRequestDeleteClub(club)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/25 text-red-400 hover:bg-red-500/20 transition cursor-pointer"
                title="حذف النادي"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Unified Club Telemetry Strip (Edit mode) */}
      {isEdit && club ? (
        <div className="rounded-lg bg-[#080b09] border border-white/[0.08] grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-white/[0.07] text-xs">
          <div className="px-3.5 py-2.5">
            <div className="text-[#6c737c] text-[10.5px] font-bold">قائمة اللاعبين</div>
            <div className="text-lg font-black text-white mt-0.5 tabular-nums">
              {clubPlayers.length} <span className="text-[11px] text-[#94CB25]">/ 20 لاعب</span>
            </div>
          </div>
          <div className="px-3.5 py-2.5">
            <div className="text-[#6c737c] text-[10.5px] font-bold">أهداف لاعبي النادي</div>
            <div className="text-lg font-black text-[#94CB25] mt-0.5 tabular-nums">
              {squadGoals}
            </div>
          </div>
          <div className="px-3.5 py-2.5">
            <div className="text-[#6c737c] text-[10.5px] font-bold">متوسط تقييم الفريق</div>
            <div className="text-lg font-black text-white mt-0.5 tabular-nums">
              {avgSquadRating ? `${avgSquadRating} / 10` : '—'}
            </div>
          </div>
          <div className="px-3.5 py-2.5">
            <div className="text-[#6c737c] text-[10.5px] font-bold">المركز والنقاط</div>
            <div className="text-lg font-black text-white mt-0.5 tabular-nums">
              #{club.rank_order}{' '}
              <span className="text-[11px] text-[#94CB25]">({club.points} ن)</span>
            </div>
          </div>
        </div>
      ) : null}

      {/* Section Tabs (Edit Mode) */}
      {isEdit ? (
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1 bg-[#080b09] p-1 rounded-lg border border-white/[0.08] text-xs">
          {[
            { k: 'info' as const, l: 'البيانات والترتيب' },
            { k: 'players' as const, l: `اللاعبون (${clubPlayers.length}/20)` },
            { k: 'album' as const, l: `الألبوم (${media.length})` },
            { k: 'mgmt' as const, l: `الإدارة (${staff.length + achievements.length})` }
          ].map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => setSection(t.k)}
              className={`sm:flex-1 sm:min-w-[120px] h-9 sm:h-8 px-2.5 rounded-md font-extrabold transition cursor-pointer truncate ${
                section === t.k
                  ? 'bg-[#94CB25] text-black'
                  : 'text-[#a1a8b0] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              {t.l}
            </button>
          ))}
        </div>
      ) : null}

      {/* Section: Info Form (Create Mode OR Edit 'info' Tab) */}
      {!isEdit || section === 'info' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitClubForm(false);
          }}
          className="rounded-lg bg-[#080b09] border border-white/[0.08] p-4 sm:p-5 space-y-5 text-xs"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <MediaUploadBox
              label="شعار النادي (اختياري)"
              bucket="club-crests"
              value={crestUrl}
              onChange={setCrestUrl}
              onError={notify}
            />
            <MediaUploadBox
              label="صورة النادي / الملعب (اختياري)"
              bucket="club-media"
              value={stadiumImageUrl}
              onChange={setStadiumImageUrl}
              onError={notify}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-[#a1a8b0] mb-1">اسم النادي (عربي) *</label>
              <input
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                placeholder="مثال: نسور العجمي"
                required
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">الاسم بالإنجليزية</label>
              <input
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="Agamy Eagles"
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">المحافظة *</label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                required
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">البلد</label>
              <input
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">سنة التأسيس</label>
              <input
                type="number"
                min={1900}
                max={2030}
                value={foundedYear}
                onChange={(e) => setFoundedYear(Number(e.target.value) || 2020)}
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">القيمة السوقية</label>
              <input
                value={marketValue}
                onChange={(e) => setMarketValue(e.target.value)}
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">اسم الملعب السباعي *</label>
              <input
                value={stadiumName}
                onChange={(e) => setStadiumName(e.target.value)}
                required
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">سعة الملعب</label>
              <input
                value={stadiumCapacity}
                onChange={(e) => setStadiumCapacity(e.target.value)}
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">أرضية الملعب</label>
              <input
                value={stadiumSurface}
                onChange={(e) => setStadiumSurface(e.target.value)}
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">رئيس / مدير الفريق *</label>
              <input
                value={presidentName}
                onChange={(e) => setPresidentName(e.target.value)}
                required
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">الصفة الإدارية</label>
              <input
                value={presidentRole}
                onChange={(e) => setPresidentRole(e.target.value)}
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>
            <div>
              <label className="block text-[#a1a8b0] mb-1">نطاق التأهل</label>
              <select
                value={rankZone}
                onChange={(e) => setRankZone(e.target.value as RankZone)}
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              >
                <option value="qualify">متأهل</option>
                <option value="playoff">ملحق</option>
                <option value="out">خارج المنافسة</option>
              </select>
            </div>
          </div>

          {isEdit ? (
            <div className="pt-3 border-t border-white/10 space-y-3">
              <div className="font-black text-white flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#94CB25]" />
                <span>بيانات جدول الترتيب</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[#a1a8b0] mb-1">النقاط</label>
                  <input
                    type="number"
                    min={0}
                    value={points}
                    onChange={(e) => setPoints(Number(e.target.value) || 0)}
                    className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 font-black text-[#94CB25]"
                  />
                </div>
                <div>
                  <label className="block text-[#a1a8b0] mb-1">لعب</label>
                  <input
                    type="number"
                    min={0}
                    value={played}
                    onChange={(e) => setPlayed(Number(e.target.value) || 0)}
                    className="w-full h-10 rounded-xl bg-black border border-white/10 px-3"
                  />
                </div>
                <div>
                  <label className="block text-[#a1a8b0] mb-1">فوز</label>
                  <input
                    type="number"
                    min={0}
                    value={won}
                    onChange={(e) => setWon(Number(e.target.value) || 0)}
                    className="w-full h-10 rounded-xl bg-black border border-white/10 px-3"
                  />
                </div>
                <div>
                  <label className="block text-[#a1a8b0] mb-1">الترتيب</label>
                  <input
                    type="number"
                    min={1}
                    value={rankOrder}
                    onChange={(e) => setRankOrder(Number(e.target.value) || 1)}
                    className="w-full h-10 rounded-xl bg-black border border-white/10 px-3"
                  />
                </div>
              </div>
            </div>
          ) : null}

          <div>
            <label className="block text-[#a1a8b0] mb-1">نبذة عن النادي</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="معلومات عن تأسيس النادي وأسلوب لعبه في الدوري..."
              className="w-full rounded-xl bg-black border border-white/10 p-3 resize-none outline-none focus:border-[#94CB25]"
            />
          </div>

          {!isEdit ? (
            <PlayerPhotosPanel
              photos={pendingAlbumUrls}
              onChange={setPendingAlbumUrls}
              busy={busy}
              notify={notify}
              title="صور ألبوم النادي (اختياري)"
              hint="يمكنك إضافة صور إضافية للنادي من البداية ليتم حفظها في ألبوم النادي فور الإنشاء."
            />
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={onBack}
              className="px-4 h-10 rounded-xl bg-white/10 hover:bg-white/15 font-bold cursor-pointer"
            >
              إلغاء
            </button>
            {!isEdit ? (
              <>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 h-10 rounded-xl bg-white/15 hover:bg-white/20 text-white font-black cursor-pointer"
                >
                  حفظ والعودة للجدول
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void submitClubForm(true)}
                  className="inline-flex items-center gap-1.5 px-5 h-10 rounded-xl bg-[#94CB25] text-black font-black hover:brightness-110 cursor-pointer"
                >
                  <span>حفظ النادي وإضافة لاعبيه</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-6 h-10 rounded-xl bg-[#94CB25] text-black font-black hover:brightness-110 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>حفظ تعديلات النادي</span>
              </button>
            )}
          </div>
        </form>
      ) : null}

      {/* Section: Club Squad & Player Transfers */}
      {isEdit && club && section === 'players' ? (
        <div className="space-y-3.5 text-xs">
          {/* Full Page Integration + Quick Add + Pull Player */}
          <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#94CB25]" />
                  <span>
                    قائمة لاعبي {club.name_ar} ({clubPlayers.length} / 20)
                  </span>
                </h3>
                <p className="text-[11px] text-[#a1a8b0]">
                  حد أقصى 20 لاعباً للفريق — لاعبو النادي يظهرون داخل ملف النادي فقط وليس في صفحة الانتقالات
                </p>
              </div>

              {onOpenPlayerEditor ? (
                <button
                  type="button"
                  disabled={busy || isSquadFull}
                  onClick={() => onOpenPlayerEditor({ mode: 'create', clubId: club.id })}
                  className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl bg-[#94CB25] text-black disabled:opacity-40 font-black hover:brightness-110 transition cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>فتح صفحة إضافة لاعب كامل</span>
                </button>
              ) : null}
            </div>

            {isSquadFull ? (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/35 px-3.5 py-2.5 text-amber-300 font-bold">
                وصل {club.name_ar} للحد الأقصى للقائمة (20 / 20 لاعب). انقل لاعباً أو حوّله إلى الانتقالات لإضافة لاعب جديد.
              </div>
            ) : null}

            {/* Quick Inline Add */}
            <form
              onSubmit={handleQuickAddPlayer}
              className="rounded-xl bg-black border border-white/10 p-3.5 space-y-2.5"
            >
              <div className="font-black text-[#94CB25]">إضافة لاعب سريع للفريق</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <input
                  value={quickPlayerName}
                  onChange={(e) => setQuickPlayerName(e.target.value)}
                  placeholder="اسم اللاعب *"
                  disabled={isSquadFull}
                  className="col-span-2 h-9 rounded-lg bg-[#0b0d0b] border border-white/10 px-3 disabled:opacity-45"
                  required
                />
                <select
                  value={quickPlayerPos}
                  disabled={isSquadFull}
                  onChange={(e) =>
                    setQuickPlayerPos(e.target.value as Player['position_ar'])
                  }
                  className="h-9 rounded-lg bg-[#0b0d0b] border border-white/10 px-2 disabled:opacity-45"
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
                  disabled={isSquadFull}
                  value={quickPlayerShirt}
                  onChange={(e) => setQuickPlayerShirt(e.target.value)}
                  placeholder="القميص"
                  className="h-9 rounded-lg bg-[#0b0d0b] border border-white/10 px-2 text-center disabled:opacity-45"
                />
                <input
                  value={quickPlayerValue}
                  disabled={isSquadFull}
                  onChange={(e) => setQuickPlayerValue(e.target.value)}
                  placeholder="القيمة (5,000 ج.م)"
                  className="h-9 rounded-lg bg-[#0b0d0b] border border-white/10 px-2.5 disabled:opacity-45"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  {dupShirt ? (
                    <span className="text-[11px] font-bold text-amber-300">
                      القميص #{quickNum} مستخدم —{' '}
                      <button
                        type="button"
                        onClick={() => setQuickPlayerShirt(String(suggestedQuickShirt))}
                        className="underline font-black"
                      >
                        استخدم #{suggestedQuickShirt}
                      </button>
                    </span>
                  ) : null}
                </div>
                <button
                  type="submit"
                  disabled={busy || isSquadFull}
                  className="inline-flex items-center gap-1 px-4 h-8 rounded-lg bg-[#94CB25] text-black disabled:opacity-40 font-black cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة سريعة</span>
                </button>
              </div>
            </form>

            {/* Sign Subscribed Free-Agent Player from Transfers Market */}
            {marketPlayers.length > 0 ? (
              <div className="rounded-lg bg-[#94CB25]/[0.06] border border-[#94CB25]/25 p-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
                <span className="font-bold text-[#94CB25] inline-flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>التعاقد مع لاعب من سوق الانتقالات ({marketPlayers.length}):</span>
                </span>
                <select
                  value={signMarketId}
                  disabled={isSquadFull}
                  onChange={(e) => setSignMarketId(e.target.value)}
                  className="w-full sm:flex-1 sm:min-w-48 h-9 rounded-lg bg-[#0b0d0b] border border-white/10 px-2.5 outline-none focus:border-[#94CB25] disabled:opacity-45"
                >
                  <option value="">اختر لاعباً مشتركاً متاحاً للتعاقد...</option>
                  {marketPlayers.map((mp) => (
                    <option key={mp.id} value={mp.id}>
                      {mp.name_ar} ({mp.pos_title} • {mp.city})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busy || isSquadFull || !signMarketId}
                  onClick={() => {
                    const target = marketPlayers.find((p) => p.id === signMarketId);
                    if (target) void transferPlayerToClub(target, club);
                  }}
                  className="w-full sm:w-auto px-4 h-9 rounded-lg bg-[#94CB25] text-black disabled:opacity-40 font-black transition cursor-pointer"
                >
                  تعاقد وانضمام للنادي
                </button>
              </div>
            ) : null}

            {/* Pull / Sign Player from Another Club */}
            {otherPlayers.length > 0 ? (
              <div className="rounded-lg bg-[#050706] border border-white/[0.08] p-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
                <span className="font-bold text-[#d1d5db] inline-flex items-center gap-1.5">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-[#94CB25] shrink-0" />
                  <span>استقطاب لاعب من نادٍ آخر إلى {club.name_ar}:</span>
                </span>
                <select
                  value={pullPlayerId}
                  disabled={isSquadFull}
                  onChange={(e) => setPullPlayerId(e.target.value)}
                  className="w-full sm:flex-1 sm:min-w-48 h-9 rounded-lg bg-[#0b0d0b] border border-white/10 px-2.5 outline-none focus:border-[#94CB25] disabled:opacity-45"
                >
                  <option value="">اختر لاعباً لنقله...</option>
                  {otherPlayers.map((op) => (
                    <option key={op.id} value={op.id}>
                      {op.name_ar} (#{op.shirt_number} •{' '}
                      {(op.club_id ? clubNameLookup.get(op.club_id) : null) || op.club_name || 'غير محدد'})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busy || isSquadFull || !pullPlayerId}
                  onClick={() => {
                    const target = otherPlayers.find((p) => p.id === pullPlayerId);
                    if (target) void transferPlayerToClub(target, club);
                  }}
                  className="w-full sm:w-auto px-4 h-9 rounded-lg bg-white/10 hover:bg-[#94CB25] hover:text-black disabled:opacity-40 font-black transition cursor-pointer"
                >
                  نقل لهذا النادي
                </button>
              </div>
            ) : null}
          </div>

          {/* Squad Grid using App-Matched Pro Player Cards */}
          {clubPlayers.length === 0 ? (
            <div className="rounded-2xl bg-[#0a0e0b] border border-white/[0.08] p-8 text-center text-[#a1a8b0]">
              لا يوجد لاعبون مسجلون في {club.name_ar} حتى الآن
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {clubPlayers.map((p) => {
                const isTransferring = transferringId === p.id;
                return (
                  <AppPlayerProCard
                    key={p.id}
                    player={p}
                    subtitle={`قميص #${p.shirt_number} • ${p.pos_title}`}
                    onCardClick={
                      onOpenPlayerEditor
                        ? () => onOpenPlayerEditor({ mode: 'edit', player: p, clubId: club.id })
                        : undefined
                    }
                    onToggleFeatured={() => void toggleClubPlayerFeatured(p)}
                    extraMeta={
                      <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                        <div className="rounded-lg bg-black/55 border border-white/[0.07] px-2 py-1 flex items-center justify-between gap-1">
                          <span className="font-bold text-[#a1a8b0]">أهداف</span>
                          <QuickStatStepper
                            size="sm"
                            valueLabel={p.goals}
                            onDecrement={() => void adjustSquadPlayerStat(p, 'goals', -1)}
                            onIncrement={() => void adjustSquadPlayerStat(p, 'goals', 1)}
                            disableDecrement={p.goals <= 0}
                            disabled={busy}
                            decTitle="خصم هدف"
                            incTitle="إضافة هدف"
                            highlight
                          />
                        </div>
                        <div className="rounded-lg bg-black/55 border border-white/[0.07] px-2 py-1 flex items-center justify-between gap-1">
                          <span className="font-bold text-[#a1a8b0]">أسيست</span>
                          <QuickStatStepper
                            size="sm"
                            valueLabel={p.assists}
                            onDecrement={() => void adjustSquadPlayerStat(p, 'assists', -1)}
                            onIncrement={() => void adjustSquadPlayerStat(p, 'assists', 1)}
                            disableDecrement={p.assists <= 0}
                            disabled={busy}
                            decTitle="خصم تمريرة"
                            incTitle="إضافة تمريرة"
                            highlight={false}
                          />
                        </div>
                      </div>
                    }
                    actions={
                      <>
                        {onOpenPlayerEditor ? (
                          <button
                            type="button"
                            onClick={() =>
                              onOpenPlayerEditor({ mode: 'edit', player: p, clubId: club.id })
                            }
                            className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-white/[0.07] hover:bg-[#94CB25] hover:text-black font-extrabold transition cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>
                        ) : null}

                        {otherClubs.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (isTransferring) {
                                setTransferringId(null);
                              } else {
                                setTransferringId(p.id);
                                setTransferTargetClubId(otherClubs[0]?.id ?? '');
                              }
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border font-bold transition cursor-pointer ${
                              isTransferring
                                ? 'bg-sky-500/20 border-sky-400/40 text-sky-300'
                                : 'bg-white/[0.05] border-white/10 text-[#d1d5db] hover:bg-white/10'
                            }`}
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                            <span>نقل</span>
                          </button>
                        ) : null}

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void releasePlayerToMarket(p)}
                          className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-amber-400/10 border border-amber-400/25 text-amber-300 hover:bg-amber-400/20 font-bold transition cursor-pointer"
                          title="إزالة من النادي وطرحه في سوق الانتقالات"
                        >
                          <span>إلى الانتقالات</span>
                        </button>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setPlayerDeleteTarget(p)}
                          className="mr-auto w-8 h-8 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 flex items-center justify-center cursor-pointer"
                          title="حذف اللاعب"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    }
                    expandedSlot={
                      isTransferring ? (
                        <div className="pt-2 border-t border-white/10 space-y-2 text-xs">
                          <span className="text-[11px] font-bold text-sky-300">نقل إلى نادي:</span>
                          <div className="flex items-center gap-1.5">
                            <select
                              value={transferTargetClubId}
                              onChange={(e) => setTransferTargetClubId(e.target.value)}
                              className="flex-1 min-w-0 h-8 rounded-lg bg-black border border-white/15 px-2 text-[11px] outline-none focus:border-[#94CB25]"
                            >
                              {otherClubs.map((dest) => (
                                <option key={dest.id} value={dest.id}>
                                  {dest.name_ar} — {dest.city}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={busy || !transferTargetClubId}
                              onClick={() => {
                                const dest = otherClubs.find((c) => c.id === transferTargetClubId);
                                if (dest) void transferPlayerToClub(p, dest);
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
        </div>
      ) : null}

      {/* Section: Photo Album */}
      {isEdit && club && section === 'album' ? (
        <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-4 space-y-4 text-xs">
          <div className="space-y-2">
            <MediaUploadBox
              label="رفع صورة جديدة لألبوم النادي"
              bucket="club-media"
              value={newMediaUrl}
              onChange={setNewMediaUrl}
              onError={notify}
            />
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={newMediaTitle}
                onChange={(e) => setNewMediaTitle(e.target.value)}
                placeholder="عنوان / تعليق للصورة (اختياري)"
                className="w-full sm:flex-1 h-9 rounded-lg bg-[#050706] border border-white/10 px-3"
              />
              <button
                type="button"
                disabled={busy || !newMediaUrl}
                onClick={() => void addExtraMedia()}
                className="w-full sm:w-auto px-4 h-9 rounded-lg bg-[#94CB25] text-black font-black disabled:opacity-40 cursor-pointer"
              >
                إضافة للألبوم
              </button>
            </div>
          </div>

          {media.length === 0 ? (
            <div className="rounded-lg bg-[#050706] border border-white/[0.08] p-6 text-center text-[#a1a8b0]">
              لا توجد صور في ألبوم النادي بعد
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {media.map((m) => (
                <div
                  key={m.id}
                  className="rounded-lg bg-[#050706] border border-white/10 overflow-hidden"
                >
                  <img src={m.media_url} alt={m.title ?? ''} className="w-full h-32 object-cover" />
                  <div className="p-2.5 flex items-center justify-between gap-2">
                    <span className="truncate font-bold flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-[#94CB25] shrink-0" />
                      {m.title || 'صورة النادي'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void deleteExtra('media', m.id)}
                      className="text-red-400 hover:text-red-300 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Section: Management & Achievements */}
      {isEdit && club && section === 'mgmt' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-xs">
          <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-4 space-y-3">
            <div className="font-black text-sm text-[#94CB25]">مجلس الإدارة والجهاز الفني</div>
            <div className="rounded-lg bg-[#050706] border border-white/[0.08] p-3 space-y-2.5">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="الاسم"
                  className="w-full sm:flex-1 h-9 rounded-lg bg-[#080b09] border border-white/10 px-3"
                />
                <input
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value)}
                  placeholder="المنصب"
                  className="w-full sm:w-32 h-9 rounded-lg bg-[#080b09] border border-white/10 px-3"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void addExtraStaff()}
                  className="w-full sm:w-auto px-3.5 h-9 rounded-lg bg-[#94CB25] text-black font-black cursor-pointer"
                >
                  إضافة
                </button>
              </div>
              <MediaUploadBox
                label="صورة عضو الإدارة (اختياري)"
                bucket="player-portraits"
                value={newStaffAvatarUrl}
                onChange={setNewStaffAvatarUrl}
                onError={notify}
              />
            </div>
            <div className="space-y-1.5">
              {staff.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2.5 rounded-lg bg-[#050706] px-3 py-2 border border-white/10"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {s.avatar_url ? (
                      <img
                        src={s.avatar_url}
                        alt={s.name}
                        className="w-9 h-9 rounded-full object-cover bg-black border border-white/15 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center font-black text-[#94CB25] shrink-0">
                        {s.name.slice(0, 1)}
                      </div>
                    )}
                    <div className="min-w-0 truncate">
                      <span className="font-bold text-white">{s.name}</span>{' '}
                      <span className="text-[#a1a8b0]">— {s.role}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteExtra('staff', s.id)}
                    className="text-red-400 hover:text-red-300 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-4 space-y-3">
            <div className="font-black text-sm text-[#94CB25]">بطولات وإنجازات النادي</div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={newAchTitle}
                onChange={(e) => setNewAchTitle(e.target.value)}
                placeholder="اسم البطولة / اللقب"
                className="w-full sm:flex-1 h-9 rounded-lg bg-[#050706] border border-white/10 px-3"
              />
              <input
                value={newAchYear}
                onChange={(e) => setNewAchYear(e.target.value)}
                placeholder="السنة"
                className="w-full sm:w-24 h-9 rounded-lg bg-[#050706] border border-white/10 px-3"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void addExtraAchievement()}
                className="w-full sm:w-auto px-3.5 h-9 rounded-lg bg-[#94CB25] text-black font-black cursor-pointer"
              >
                إضافة
              </button>
            </div>
            <div className="space-y-1.5">
              {achievements.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-xl bg-black px-3 py-2 border border-white/10"
                >
                  <div>
                    <span className="font-bold text-white">{a.title}</span>{' '}
                    <span className="text-[#94CB25]">({a.season_year})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteExtra('achievement', a.id)}
                    className="text-red-400 hover:text-red-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(playerDeleteTarget)}
        title="حذف اللاعب"
        message={`هل أنت متأكد من حذف اللاعب "${playerDeleteTarget?.name_ar ?? ''}"؟`}
        busy={busy}
        onCancel={() => setPlayerDeleteTarget(null)}
        onConfirm={confirmDeleteClubPlayer}
      />
    </section>
  );
}
