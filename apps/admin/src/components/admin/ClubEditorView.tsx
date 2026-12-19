'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArrowRight,
  Check,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  Shield,
  Trash2,
  Trophy
} from 'lucide-react';
import type {
  Club,
  ClubAchievementItem,
  ClubMediaItem,
  PlayerVideoItem
} from '@/lib/types';
import { PlayerPhotosPanel } from './PlayerPhotosPanel';
import { PlayerVideosPanel } from './PlayerVideosPanel';
import { ConfirmModal, MediaUploadBox } from './UiHelpers';
import type { MutateFn } from './shared';

export type ClubEditorSection = 'info' | 'album' | 'videos' | 'achievements';

interface ClubEditorViewProps {
  club: Club | null;
  initialSection?: ClubEditorSection;
  clubs: Club[];
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  onBack: () => void;
  onSaved: (saved: Club, isEdit: boolean, allClubs?: Club[]) => void;
  onToggleActive?: (club: Club) => void;
  onRequestDeleteClub?: (club: Club) => void;
}

/**
 * Focused Club Create / Edit View used by Icon #3 ("إضافة نادي"):
 * Manages club details, crest, cover photo, club album, and club achievements ONLY.
 * Squad players and club staff live in their own dedicated icons.
 */
export function ClubEditorView({
  club,
  initialSection = 'info',
  clubs,
  busy,
  apiMutate,
  notify,
  onBack,
  onSaved,
  onToggleActive,
  onRequestDeleteClub
}: ClubEditorViewProps) {
  const isEdit = Boolean(club);
  const [section, setSection] = useState<ClubEditorSection>(initialSection);

  // Club Form Fields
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
  const [crestUrl, setCrestUrl] = useState<string | null>(club?.crest_url ?? null);
  const [stadiumImageUrl, setStadiumImageUrl] = useState<string | null>(
    club?.stadium_image_url ?? null
  );
  const [pendingAlbumUrls, setPendingAlbumUrls] = useState<string[]>([]);
  const [pendingVideos, setPendingVideos] = useState<PlayerVideoItem[]>([]);
  const [bio, setBio] = useState(club?.bio ?? '');

  // Club Media Album & Achievements State (Edit mode)
  const [media, setMedia] = useState<ClubMediaItem[]>([]);
  const [achievements, setAchievements] = useState<ClubAchievementItem[]>([]);
  const [newMediaUrl, setNewMediaUrl] = useState<string | null>(null);
  const [newMediaTitle, setNewMediaTitle] = useState('');
  const [newAchTitle, setNewAchTitle] = useState('');
  const [newAchYear, setNewAchYear] = useState('2026');
  const [deleteAchTarget, setDeleteAchTarget] = useState<ClubAchievementItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const createdClubIdRef = useRef<string | null>(null);
  const draftSlugRef = useRef(`club-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection, club?.id]);

  useEffect(() => {
    createdClubIdRef.current = null;
    draftSlugRef.current = `club-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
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
    setCrestUrl(club?.crest_url ?? null);
    setStadiumImageUrl(club?.stadium_image_url ?? null);
    setPendingAlbumUrls([]);
    setPendingVideos([]);
    setBio(club?.bio ?? '');
  }, [club?.id]);

  useEffect(() => {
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
        setAchievements(json.achievements ?? []);
        setMedia(json.media ?? []);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [club?.id]);

  async function submitClubForm(e: React.FormEvent) {
    e.preventDefault();
    if (submittingRef.current) return;
    if (nameAr.trim().length < 2) {
      notify('يرجى إدخال اسم النادي بالعربية');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const targetEditId = isEdit && club ? club.id : createdClubIdRef.current;
      if (targetEditId) {
        const out = await apiMutate<{ club: Club; clubs?: Club[] }>('/api/admin/clubs', 'PATCH', {
          id: targetEditId,
          name_ar: nameAr.trim(),
          name_en: nameEn.trim() || nameAr.trim(),
          city: city.trim() || 'القاهرة',
          country: country.trim() || 'مصر',
          founded_year: Number(foundedYear) || 2020,
          played: Math.max(0, Number(played) || 0),
          won: Math.max(0, Number(won) || 0),
          goal_diff: goalDiff.trim() || '0',
          points: Math.max(0, Number(points) || 0),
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
          onSaved(out.club, true, out.clubs);
          notify(`تم حفظ تعديلات ${out.club.name_ar} وتحديث الترتيب والكاش`);
        }
        return;
      }

      const activeCount = clubs.filter((c) => c.is_active !== false).length;
      const out = await apiMutate<{ club: Club; clubs?: Club[] }>('/api/admin/clubs', 'POST', {
        slug: draftSlugRef.current,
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
        crest_url: crestUrl,
        stadium_image_url: stadiumImageUrl,
        bio: bio.trim(),
        rank_order: activeCount + 1
      });
      if (out?.club) {
        createdClubIdRef.current = out.club.id;
        if (pendingAlbumUrls.length > 0 || pendingVideos.length > 0) {
          await Promise.all([
            ...pendingAlbumUrls.map((mediaUrl) =>
              apiMutate<{ item: ClubMediaItem }>('/api/admin/club-extras', 'POST', {
                kind: 'media',
                club_id: out.club.id,
                media_type: 'photo',
                media_url: mediaUrl,
                title: null
              })
            ),
            ...pendingVideos.map((vid) =>
              apiMutate<{ item: ClubMediaItem }>('/api/admin/club-extras', 'POST', {
                kind: 'media',
                club_id: out.club.id,
                media_type: 'video',
                media_url: vid.url,
                title: vid.title.trim() || null
              })
            )
          ]);
          setPendingAlbumUrls([]);
          setPendingVideos([]);
        }
        onSaved(out.club, false, out.clubs);
        notify(`تمت إضافة نادي ${out.club.name_ar} بنجاح`);
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const photoMedia = media.filter((m) => m.media_type === 'photo');
  const videoMedia = media.filter((m) => m.media_type === 'video');
  const clubVideos: PlayerVideoItem[] = videoMedia.map((m, idx) => ({
    id: m.id,
    title: m.title?.trim() || `فيديو النادي #${idx + 1}`,
    url: m.media_url
  }));

  async function handleClubVideosChange(nextVideos: PlayerVideoItem[]) {
    if (!club || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const currentById = new Map(videoMedia.map((m) => [m.id, m]));
      const nextById = new Map(nextVideos.map((v) => [v.id, v]));

      const added = nextVideos.filter((v) => !currentById.has(v.id));
      const removed = videoMedia.filter((m) => !nextById.has(m.id));

      for (const item of added) {
        const out = await apiMutate<{ item: ClubMediaItem }>('/api/admin/club-extras', 'POST', {
          kind: 'media',
          club_id: club.id,
          media_type: 'video',
          media_url: item.url,
          title: item.title.trim() || null
        });
        if (out?.item) {
          setMedia((prev) =>
            prev.some((m) => m.id === out.item.id) ? prev : [...prev, out.item]
          );
          notify('تمت إضافة الفيديو لألبوم النادي');
        }
      }

      for (const item of removed) {
        await deleteExtra('media', item.id);
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  async function addExtraMedia() {
    if (!club || !newMediaUrl || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const out = await apiMutate<{ item: ClubMediaItem }>('/api/admin/club-extras', 'POST', {
        kind: 'media',
        club_id: club.id,
        media_type: 'photo',
        media_url: newMediaUrl,
        title: newMediaTitle.trim() || null
      });
      if (out?.item) {
        setMedia((prev) =>
          prev.some((m) => m.id === out.item.id) ? prev : [...prev, out.item]
        );
        setNewMediaUrl(null);
        setNewMediaTitle('');
        notify('تمت إضافة الصورة لألبوم النادي');
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  async function addExtraAchievement() {
    if (!club || !newAchTitle.trim() || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const out = await apiMutate<{ item: ClubAchievementItem }>('/api/admin/club-extras', 'POST', {
        kind: 'achievement',
        club_id: club.id,
        title: newAchTitle.trim(),
        season_year: newAchYear.trim() || '2026'
      });
      if (out?.item) {
        setAchievements((prev) =>
          prev.some((a) => a.id === out.item.id) ? prev : [...prev, out.item]
        );
        setNewAchTitle('');
        notify('تمت إضافة البطولة');
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  async function deleteExtra(kind: 'achievement' | 'media', id: string) {
    if (!club) return;
    const out = await apiMutate<{ deleted: boolean }>(
      `/api/admin/club-extras?kind=${kind}&id=${id}&clubId=${club.id}`,
      'DELETE'
    );
    if (out?.deleted) {
      if (kind === 'achievement') {
        setAchievements((prev) => prev.filter((x) => x.id !== id));
        setDeleteAchTarget(null);
      }
      if (kind === 'media') setMedia((prev) => prev.filter((x) => x.id !== id));
      notify('تم الحذف وتحديث الكاش');
    }
  }

  const isWithdrawn = club?.is_active === false;

  return (
    <section className="space-y-4">
      {/* Top Club Header Bar */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-extrabold text-white transition cursor-pointer shrink-0"
          >
            <ArrowRight className="w-4 h-4 text-[#94CB25]" />
            <span>قائمة الأندية</span>
          </button>

          {isEdit && club?.crest_url ? (
            <img
              src={club.crest_url}
              alt={club.name_ar}
              className="w-10 h-10 rounded-xl object-cover bg-black border border-white/15 shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-[#94CB25]/15 border border-[#94CB25]/35 flex items-center justify-center text-[#94CB25] shrink-0">
              <Shield className="w-5 h-5" />
            </div>
          )}

          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-black text-white truncate">
              {isEdit ? club?.name_ar : 'إضافة نادٍ جديد للدوري'}
            </h2>
            <p className="text-[11px] text-[#a1a8b0] truncate">
              {isEdit
                ? `${city} • المركز #${club?.rank_order} • ${club?.points} نقطة`
                : 'أدخل بيانات النادي والشعار وصورة النادي ليظهر في التطبيق'}
            </p>
          </div>
        </div>

        {isEdit && club ? (
          <div className="flex items-center gap-2">
            {onToggleActive ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onToggleActive(club)}
                className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border text-xs font-bold transition cursor-pointer ${
                  isWithdrawn
                    ? 'bg-[#94CB25]/15 border-[#94CB25]/40 text-[#94CB25]'
                    : 'bg-amber-400/10 border-amber-400/30 text-amber-300'
                }`}
              >
                {isWithdrawn ? (
                  <RotateCcw className="w-3.5 h-3.5" />
                ) : (
                  <Archive className="w-3.5 h-3.5" />
                )}
                <span>{isWithdrawn ? 'استعادة للدوري' : 'أرشفة كمنسحب'}</span>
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

      {/* Edit Sub-Tabs: Club Info | Club Photos | Club Videos | Club Achievements */}
      {isEdit ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 bg-[#080b09] p-1 rounded-lg border border-white/[0.08] text-xs">
          {[
            { k: 'info' as const, l: 'بيانات النادي' },
            { k: 'album' as const, l: `ألبوم الصور (${photoMedia.length})` },
            { k: 'videos' as const, l: `ألبوم الفيديوهات (${videoMedia.length})` },
            { k: 'achievements' as const, l: `البطولات (${achievements.length})` }
          ].map((t) => (
            <button
              key={t.k}
              type="button"
              onClick={() => setSection(t.k)}
              className={`h-9 sm:h-8 px-2.5 rounded-md font-extrabold transition cursor-pointer truncate ${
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

      {/* Section 1: Club Form (Create OR Edit) */}
      {!isEdit || section === 'info' ? (
        <form
          onSubmit={submitClubForm}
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
              <label className="block text-[#a1a8b0] mb-1">نمو القيمة السوقية</label>
              <input
                dir="ltr"
                value={valueGrowth}
                onChange={(e) => setValueGrowth(e.target.value)}
                placeholder="+5.0%"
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
                  <div className="w-full h-10 rounded-xl bg-black/60 border border-white/10 px-3 flex items-center justify-between text-[11px]">
                    <span className="font-black text-[#94CB25]">#{rankOrder}</span>
                    <span className="text-[#6c737c]">تلقائي بالنقاط</span>
                  </div>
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
            <div className="space-y-4">
              <PlayerPhotosPanel
                photos={pendingAlbumUrls}
                onChange={setPendingAlbumUrls}
                busy={busy}
                notify={notify}
                title="صور ألبوم النادي (اختياري)"
                hint="يمكنك إضافة صور إضافية للنادي من البداية ليتم حفظها في ألبوم النادي فور الإنشاء."
              />
              <PlayerVideosPanel
                videos={pendingVideos}
                onChange={setPendingVideos}
                busy={busy}
                notify={notify}
                title="ألبوم فيديوهات النادي (اختياري)"
                hint="أضف روابط يوتيوب أو ارفع مقاطع فيديو MP4/WEBM/MOV للنادي لتظهر في صفحة النادي بالتطبيق."
                emptyMessage="لا توجد فيديوهات مضافة لهذا النادي بعد."
                defaultItemPrefix="فيديو النادي"
              />
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={onBack}
              className="px-4 h-10 rounded-xl bg-white/10 hover:bg-white/15 font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={busy || submitting}
              className="inline-flex items-center gap-1.5 px-6 h-10 rounded-xl bg-[#94CB25] text-black font-black hover:brightness-110 disabled:opacity-50 cursor-pointer"
            >
              {submitting || busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>
                {submitting || busy
                  ? 'جاري الحفظ...'
                  : isEdit
                  ? 'حفظ تعديلات النادي'
                  : 'حفظ وإضافة النادي'}
              </span>
            </button>
          </div>
        </form>
      ) : null}

      {/* Section 2: Club Photo Album (Edit Mode) */}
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
                disabled={busy || submitting || !newMediaUrl}
                onClick={() => void addExtraMedia()}
                className="w-full sm:w-auto px-4 h-9 rounded-lg bg-[#94CB25] text-black font-black disabled:opacity-40 cursor-pointer"
              >
                {submitting || busy ? 'جاري الإضافة...' : 'إضافة للألبوم'}
              </button>
            </div>
          </div>

          {photoMedia.length === 0 ? (
            <div className="rounded-lg bg-[#050706] border border-white/[0.08] p-6 text-center text-[#a1a8b0]">
              لا توجد صور في ألبوم النادي بعد
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {photoMedia.map((m) => (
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
                      className="text-red-400 hover:text-red-300 shrink-0 cursor-pointer"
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

      {/* Section 2b: Club Video Album (Edit Mode) */}
      {isEdit && club && section === 'videos' ? (
        <PlayerVideosPanel
          videos={clubVideos}
          onChange={handleClubVideosChange}
          busy={busy}
          notify={notify}
          title="ألبوم فيديوهات النادي"
          hint="أضف روابط يوتيوب أو ارفع مقاطع فيديو MP4/WEBM/MOV للنادي لتظهر في صفحة النادي بالتطبيق."
          emptyMessage="لا توجد فيديوهات مضافة لهذا النادي بعد."
          defaultItemPrefix="فيديو النادي"
        />
      ) : null}

      {/* Section 3: Club Achievements (Edit Mode) */}
      {isEdit && club && section === 'achievements' ? (
        <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-4 space-y-3 text-xs">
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
              disabled={busy || submitting}
              onClick={() => void addExtraAchievement()}
              className="w-full sm:w-auto px-4 h-9 rounded-lg bg-[#94CB25] text-black font-black cursor-pointer disabled:opacity-50"
            >
              {submitting || busy ? 'جاري الإضافة...' : 'إضافة'}
            </button>
          </div>

          {achievements.length === 0 ? (
            <div className="rounded-lg bg-[#050706] border border-white/[0.08] p-6 text-center text-[#a1a8b0]">
              لا توجد بطولات مسجلة لهذا النادي بعد
            </div>
          ) : (
            <div className="space-y-1.5">
              {achievements.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-lg bg-[#050706] px-3 py-2.5 border border-white/10"
                >
                  <div>
                    <span className="font-bold text-white">{a.title}</span>{' '}
                    <span className="text-[#94CB25]">({a.season_year})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteAchTarget(a)}
                    className="text-red-400 hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(deleteAchTarget)}
        title="حذف البطولة"
        message={`هل أنت متأكد من حذف "${deleteAchTarget?.title ?? ''}"؟`}
        busy={busy}
        onCancel={() => setDeleteAchTarget(null)}
        onConfirm={() => {
          if (deleteAchTarget) void deleteExtra('achievement', deleteAchTarget.id);
        }}
      />
    </section>
  );
}
