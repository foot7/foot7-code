'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  Calculator,
  Check,
  Loader2,
  Plus,
  Shield,
  Users,
  X
} from 'lucide-react';
import { computePlayerRating10 } from '@/lib/player-rating';
import type { Club, Player, PlayerVideoItem, PreviousClubItem } from '@/lib/types';
import {
  findNextAvailableShirt,
  POSITION_DEFAULTS,
  POS_CODE_PRESETS
} from './PlayerShared';
import { PlayerPhotosPanel } from './PlayerPhotosPanel';
import { PlayerVideosPanel } from './PlayerVideosPanel';
import { MediaUploadBox } from './UiHelpers';
import type { MutateFn } from './shared';

interface PlayerEditorViewProps {
  player: Player | null;
  defaultClubId: string;
  modeContext?: 'free_agent' | 'club';
  players: Player[];
  clubs: Club[];
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  backLabel?: string;
  onBack: () => void;
  onSaved: (saved: Player, isEdit: boolean) => void;
  onClubCreated?: (club: Club) => void;
  onOpenClub?: (clubId: string) => void;
}

export function PlayerEditorView({
  player,
  defaultClubId,
  modeContext = 'club',
  players,
  clubs,
  busy,
  apiMutate,
  notify,
  backLabel = 'العودة لقائمة اللاعبين',
  onBack,
  onSaved,
  onClubCreated,
  onOpenClub
}: PlayerEditorViewProps) {
  const isEdit = Boolean(player);
  const activeClubs = useMemo(
    () => clubs.filter((c) => c.is_active !== false && c.slug !== '__free_agent_market__'),
    [clubs]
  );
  const initialFreeAgent = player
    ? Boolean(player.is_free_agent || !player.club_id)
    : modeContext === 'free_agent';

  const fallbackClubId = clubs.some((c) => c.id === defaultClubId)
    ? defaultClubId
    : activeClubs[0]?.id ?? clubs[0]?.id ?? '';
  const initialClubId = initialFreeAgent ? '' : (player?.club_id ?? fallbackClubId);
  const initialClub = clubs.find((c) => c.id === initialClubId) ?? null;

  const [isFreeAgent, setIsFreeAgent] = useState(initialFreeAgent);
  const [nameAr, setNameAr] = useState(player?.name_ar ?? '');
  const [clubId, setClubId] = useState(initialClubId);
  const [contactPhone, setContactPhone] = useState(player?.contact_phone ?? '');
  const [positionAr, setPositionAr] = useState<Player['position_ar']>(player?.position_ar ?? 'هجوم');
  const [posCode, setPosCode] = useState(player?.pos_code ?? 'ST');
  const [posTitle, setPosTitle] = useState(player?.pos_title ?? 'مهاجم صريح');
  const [shirtNumber, setShirtNumber] = useState<number>(
    player?.shirt_number ?? findNextAvailableShirt(players, initialClubId)
  );
  const [marketValue, setMarketValue] = useState(player?.market_value ?? '5,000 ج.م');
  const [age, setAge] = useState(player?.age ?? '٢٣ سنة');
  const [height, setHeight] = useState(player?.height ?? '178 سم');
  const [country, setCountry] = useState(player?.country ?? 'مصر');
  const [city, setCity] = useState(player?.city ?? initialClub?.city ?? 'القاهرة');
  const [cityTouched, setCityTouched] = useState(Boolean(player));
  const [preferredFoot, setPreferredFoot] = useState(player?.preferred_foot ?? 'اليمنى');
  const [portraitUrl, setPortraitUrl] = useState<string | null>(player?.portrait_url ?? null);
  const [bio, setBio] = useState(player?.bio ?? '');
  const [isFeatured, setIsFeatured] = useState(player?.is_featured ?? true);

  const [goals, setGoals] = useState(player?.goals ?? 0);
  const [assists, setAssists] = useState(player?.assists ?? 0);
  const [matchesPlayed, setMatchesPlayed] = useState(player?.matches_played ?? 0);
  const [matchRating, setMatchRating] = useState<number>(
    Number(
      player?.match_rating ??
        computePlayerRating10({ goals: 0, assists: 0, matches_played: 0, position_ar: 'هجوم' })
    )
  );
  const [previousClubs, setPreviousClubs] = useState<PreviousClubItem[]>(
    player?.previous_clubs ? [...player.previous_clubs] : []
  );
  const [galleryUrls, setGalleryUrls] = useState<string[]>(
    Array.isArray(player?.gallery_urls) ? [...player.gallery_urls] : []
  );
  const [videos, setVideos] = useState<PlayerVideoItem[]>(() => {
    if (Array.isArray(player?.videos) && player.videos.length > 0) {
      return [...player.videos];
    }
    if (player?.video_url?.trim()) {
      return [
        {
          id: 'v-main',
          title: player.video_title?.trim() || 'فيديو مهارات وأهداف',
          url: player.video_url.trim()
        }
      ];
    }
    return [];
  });
  const [prevClubName, setPrevClubName] = useState('');
  const [prevPeriod, setPrevPeriod] = useState('2024 - 2025');

  // Transfer Integration when changing club on an existing player
  const [recordTransferHistory, setRecordTransferHistory] = useState(true);
  const [transferPeriod, setTransferPeriod] = useState('2025 - 2026');

  // Inline Quick Club Creation Integration
  const [showQuickClub, setShowQuickClub] = useState(clubs.length === 0);
  const [newClubName, setNewClubName] = useState('');
  const [newClubCity, setNewClubCity] = useState('القاهرة');
  const [newClubStadium, setNewClubStadium] = useState('ملعب FOOT7');
  const [newClubPresident, setNewClubPresident] = useState('مدير الفريق');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const createdPlayerIdRef = useRef<string | null>(null);
  const draftSlugRef = useRef(`player-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const quickClubDraftSlugRef = useRef(`club-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);

  useEffect(() => {
    createdPlayerIdRef.current = null;
    draftSlugRef.current = `player-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }, [player?.id]);

  const selectedClub = useMemo(
    () => (isFreeAgent ? null : clubs.find((c) => c.id === clubId) ?? null),
    [clubs, clubId, isFreeAgent]
  );
  const originalClub = useMemo(
    () => (player?.club_id ? clubs.find((c) => c.id === player.club_id) ?? null : null),
    [clubs, player]
  );
  const isClubTransfer = Boolean(
    isEdit && player && !isFreeAgent && clubId && player.club_id && clubId !== player.club_id
  );

  const selectedClubRoster = useMemo(
    () =>
      !isFreeAgent && clubId
        ? players
            .filter((p) => p.club_id === clubId && !p.is_free_agent && p.id !== player?.id)
            .sort((a, b) => a.shirt_number - b.shirt_number)
        : [],
    [players, clubId, player?.id, isFreeAgent]
  );

  const takenShirts = useMemo(
    () => selectedClubRoster.map((p) => p.shirt_number),
    [selectedClubRoster]
  );
  const duplicateShirt = !isFreeAgent && Boolean(clubId) && takenShirts.includes(shirtNumber);
  const suggestedShirt = clubId ? findNextAvailableShirt(players, clubId, player?.id) : 10;

  function handleClubChange(nextClubId: string) {
    setClubId(nextClubId);
    const target = clubs.find((c) => c.id === nextClubId);
    if (!isEdit) {
      setShirtNumber(findNextAvailableShirt(players, nextClubId));
      if (!cityTouched && target?.city) {
        setCity(target.city);
      }
    } else {
      const collides = players.some(
        (p) => p.id !== player?.id && p.club_id === nextClubId && p.shirt_number === shirtNumber
      );
      if (collides) {
        setShirtNumber(findNextAvailableShirt(players, nextClubId, player?.id));
      }
    }
  }

  function updateStat(
    field: 'goals' | 'assists' | 'matches' | 'position',
    val: number | Player['position_ar']
  ) {
    const nextGoals = field === 'goals' ? Math.max(0, Number(val) || 0) : goals;
    const nextAssists = field === 'assists' ? Math.max(0, Number(val) || 0) : assists;
    const nextMatches = field === 'matches' ? Math.max(0, Number(val) || 0) : matchesPlayed;
    const nextPos = field === 'position' ? (val as Player['position_ar']) : positionAr;

    if (field === 'goals') setGoals(nextGoals);
    if (field === 'assists') setAssists(nextAssists);
    if (field === 'matches') setMatchesPlayed(nextMatches);
    if (field === 'position') {
      setPositionAr(nextPos);
      if (!isEdit) {
        setPosCode(POSITION_DEFAULTS[nextPos].code);
        setPosTitle(POSITION_DEFAULTS[nextPos].title);
      }
    }

    setMatchRating(
      computePlayerRating10({
        goals: nextGoals,
        assists: nextAssists,
        matches_played: nextMatches,
        position_ar: nextPos
      })
    );
  }

  function addPreviousClub() {
    const cleanName = prevClubName.trim();
    if (!cleanName) return;
    setPreviousClubs((prev) => [
      ...prev,
      {
        period: prevPeriod.trim() || '2024 - 2025',
        club: cleanName,
        en: '',
        crest: ''
      }
    ]);
    setPrevClubName('');
  }

  async function handleQuickCreateClub() {
    if (submittingRef.current) return;
    const cleanName = newClubName.trim();
    if (cleanName.length < 2) {
      notify('أدخل اسم النادي الجديد (حرفين على الأقل)');
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const out = await apiMutate<{ club: Club }>('/api/admin/clubs', 'POST', {
        slug: quickClubDraftSlugRef.current,
        name_ar: cleanName,
        name_en: cleanName,
        city: newClubCity.trim() || 'القاهرة',
        stadium_name: newClubStadium.trim() || 'ملعب FOOT7',
        president_name: newClubPresident.trim() || 'رئيس النادي',
        rank_order: activeClubs.length + 1
      });
      if (out?.club) {
        quickClubDraftSlugRef.current = `club-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        onClubCreated?.(out.club);
        setClubId(out.club.id);
        if (!cityTouched) setCity(out.club.city);
        if (!isEdit) setShirtNumber(10);
        setNewClubName('');
        setShowQuickClub(false);
        notify(`تم إنشاء "${out.club.name_ar}" وربطه باللاعب`);
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submittingRef.current) return;
    if (!isFreeAgent && !clubId) {
      notify('اختر نادياً أو أضف اللاعب ضمن سوق الانتقالات');
      return;
    }
    if (nameAr.trim().length < 2) {
      notify('يرجى كتابة اسم اللاعب (حرفين على الأقل)');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const clampedRating = Math.min(10, Math.max(1, Number(matchRating) || 6.0));
      const safeShirt = Math.min(99, Math.max(1, Number(shirtNumber) || 10));

      let finalPreviousClubs = [...previousClubs];
      if (isClubTransfer && recordTransferHistory && originalClub) {
        const alreadyRecorded = finalPreviousClubs.some(
          (item) =>
            item.club.trim() === originalClub.name_ar.trim() &&
            item.period.trim() === (transferPeriod.trim() || '2025 - 2026')
        );
        if (!alreadyRecorded) {
          finalPreviousClubs = [
            {
              period: transferPeriod.trim() || '2025 - 2026',
              club: originalClub.name_ar,
              en: originalClub.name_en || '',
              crest: originalClub.crest_url || ''
            },
            ...finalPreviousClubs
          ];
        }
      }

      const targetEditId = isEdit && player ? player.id : createdPlayerIdRef.current;
      const shouldPatch = Boolean(targetEditId);

      const payload = {
        ...(targetEditId ? { id: targetEditId } : { slug: draftSlugRef.current }),
        club_id: isFreeAgent ? null : clubId,
        is_free_agent: isFreeAgent,
        contact_phone: contactPhone.trim() || null,
        name_ar: nameAr.trim(),
        position_ar: positionAr,
        pos_code: posCode.trim().toUpperCase() || POSITION_DEFAULTS[positionAr].code,
        pos_title: posTitle.trim() || POSITION_DEFAULTS[positionAr].title,
        shirt_number: safeShirt,
        match_rating: clampedRating,
        ovr_rating: Math.min(99, Math.max(40, Math.round(clampedRating * 10))),
        market_value: marketValue.trim() || '5,000 ج.م',
        goals: Math.max(0, Number(goals) || 0),
        assists: Math.max(0, Number(assists) || 0),
        matches_played: Math.max(0, Number(matchesPlayed) || 0),
        age: age.trim() || '٢٢ سنة',
        height: height.trim() || '178 سم',
        country: country.trim() || 'مصر',
        city: city.trim() || 'القاهرة',
        preferred_foot: preferredFoot,
        portrait_url: portraitUrl,
        video_title: videos[0]?.title ?? null,
        video_url: videos[0]?.url ?? null,
        videos,
        gallery_urls: galleryUrls,
        bio: bio.trim(),
        previous_clubs: finalPreviousClubs,
        is_featured: isFeatured
      };

      const out = await apiMutate<{ player: Player }>(
        '/api/admin/players',
        shouldPatch ? 'PATCH' : 'POST',
        payload
      );
      if (out?.player) {
        if (!shouldPatch) {
          createdPlayerIdRef.current = out.player.id;
        }
        onSaved(out.player, shouldPatch);
        notify(
          isFreeAgent
            ? `تم حفظ ${out.player.name_ar} في سوق الانتقالات (متاح للتعاقد)`
            : isClubTransfer && selectedClub
            ? `تم نقل ${out.player.name_ar} إلى ${selectedClub.name_ar} وحفظ التعديلات`
            : isEdit
            ? `تم حفظ تعديلات ${out.player.name_ar}`
            : `تمت إضافة اللاعب ${out.player.name_ar}`
        );
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      {/* Top Page Bar */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-extrabold text-white transition cursor-pointer shrink-0"
          >
            <ArrowRight className="w-3.5 h-3.5 text-[#94CB25]" />
            <span>{backLabel}</span>
          </button>

          <div className="min-w-0">
            <h2 className="text-sm font-black text-white truncate">
              {isEdit
                ? `تعديل اللاعب: ${player?.name_ar}`
                : isFreeAgent
                ? 'إضافة لاعب مشترك — سوق الانتقالات'
                : 'إضافة لاعب جديد للنادي'}
            </h2>
            <p className="text-[11px] text-[#6c737c] truncate">
              التقييم المباشر: <span className="text-[#94CB25] font-black">{matchRating.toFixed(1)} / 10</span>
              {isFreeAgent
                ? ' • سوق الانتقالات (لاعب حر للتسويق)'
                : selectedClub
                ? ` • ${selectedClub.name_ar}`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedClub && onOpenClub ? (
            <button
              type="button"
              onClick={() => onOpenClub(selectedClub.id)}
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-white/[0.05] hover:bg-white/10 border border-white/[0.08] text-xs font-extrabold text-[#d1d5db] transition cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 text-[#94CB25]" />
              <span>صفحة النادي</span>
              <ArrowLeft className="w-3 h-3" />
            </button>
          ) : null}

          <button
            type="submit"
            disabled={busy || submitting || (!isFreeAgent && !clubId)}
            className="inline-flex items-center gap-1.5 px-4 h-8 rounded-lg bg-[#94CB25] text-black text-xs font-black hover:brightness-110 disabled:opacity-50 transition cursor-pointer"
          >
            {submitting || busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            <span>
              {submitting || busy
                ? 'جاري الحفظ...'
                : isEdit
                ? 'حفظ التعديلات'
                : 'إضافة اللاعب'}
            </span>
          </button>
        </div>
      </div>

      {/* Classification: Transfers Market vs Club Roster */}
      <div className="rounded-lg bg-[#080b09] border border-white/[0.08] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#94CB25]" />
            <h3 className="text-sm font-black text-white">وضع اللاعب (سوق الانتقالات أم نادٍ)</h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setIsFreeAgent(true)}
              className={`px-3 h-8 rounded-xl border font-extrabold transition cursor-pointer ${
                isFreeAgent
                  ? 'bg-[#94CB25] text-black border-[#94CB25]'
                  : 'bg-black border-white/10 text-[#a1a8b0] hover:text-white'
              }`}
            >
              سوق الانتقالات (لاعب مشترك بدون نادٍ)
            </button>
            <button
              type="button"
              onClick={() => {
                setIsFreeAgent(false);
                if (!clubId) {
                  const targetId = fallbackClubId;
                  if (targetId) handleClubChange(targetId);
                }
              }}
              className={`px-3 h-8 rounded-xl border font-extrabold transition cursor-pointer ${
                !isFreeAgent
                  ? 'bg-[#94CB25] text-black border-[#94CB25]'
                  : 'bg-black border-white/10 text-[#a1a8b0] hover:text-white'
              }`}
            >
              مقيّد في نادٍ بالدوري
            </button>
            {!isFreeAgent ? (
              <button
                type="button"
                onClick={() => setShowQuickClub((v) => !v)}
                className="inline-flex items-center gap-1 px-3 h-8 rounded-xl bg-white/[0.06] hover:bg-[#94CB25]/20 hover:text-[#94CB25] border border-white/10 font-extrabold transition cursor-pointer"
              >
                {showQuickClub ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5 text-[#94CB25]" />}
                <span>{showQuickClub ? 'إغلاق إضافة النادي' : 'نادٍ جديد سريع'}</span>
              </button>
            ) : null}
          </div>
        </div>

        {isFreeAgent ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-center">
            <div className="lg:col-span-7 rounded-xl bg-[#94CB25]/[0.06] border border-[#94CB25]/25 p-3.5 text-xs space-y-1">
              <div className="font-black text-[#94CB25]">بطاقة تسويق — سوق الانتقالات</div>
              <p className="text-[#d1d5db] leading-5">
                يظهر هذا اللاعب حصرياً في تبويب &quot;الانتقالات&quot; داخل التطبيق لتسويقه وعرض مستواه وفيديوهاته مع زر تواصل مباشر عبر واتساب. يمكنك لاحقاً توقيعه لأي نادٍ بضغطة زر.
              </p>
            </div>
            <div className="lg:col-span-5 text-xs">
              <label className="block text-[#a1a8b0] font-bold mb-1">
                رقم الواتساب للتواصل والتعاقد
              </label>
              <input
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="مثال: 01012345678 أو +201012345678"
                dir="ltr"
                className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 text-xs outline-none focus:border-[#94CB25]"
              />
            </div>
          </div>
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
          <div className="lg:col-span-5 space-y-2 text-xs">
            <label className="block text-[#a1a8b0] font-bold">اختر النادي المرتبط باللاعب</label>
            <select
              value={clubId}
              onChange={(e) => handleClubChange(e.target.value)}
              className="w-full h-10 rounded-xl bg-black border border-white/15 px-3 text-xs font-bold outline-none focus:border-[#94CB25]"
            >
              {clubs.length === 0 ? <option value="">لا توجد أندية مضافة بعد</option> : null}
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name_ar} {c.is_active === false ? '(منسحب)' : ''} — {c.city}
                </option>
              ))}
            </select>

            <div className="flex items-center justify-between gap-2 text-[11px] text-[#a1a8b0]">
              <span>الرقم المقترح المتاح:</span>
              <button
                type="button"
                onClick={() => setShirtNumber(suggestedShirt)}
                className="px-2.5 py-0.5 rounded-lg bg-[#94CB25]/15 text-[#94CB25] font-black hover:bg-[#94CB25]/25 transition"
              >
                اختيار #{suggestedShirt}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            {selectedClub ? (
              <div className="rounded-xl bg-black/70 border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {selectedClub.crest_url ? (
                    <img
                      src={selectedClub.crest_url}
                      alt={selectedClub.name_ar}
                      className="w-11 h-11 rounded-xl object-cover border border-white/15 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-xl bg-[#121612] border border-[#94CB25]/25 flex items-center justify-center text-[#94CB25] shrink-0">
                      <Shield className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-black text-sm text-white truncate">{selectedClub.name_ar}</div>
                    <div className="text-[11px] text-[#a1a8b0] flex flex-wrap items-center gap-2 mt-0.5">
                      <span>{selectedClub.city}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1 text-[#94CB25] font-bold">
                        <Users className="w-3 h-3" />
                        {selectedClubRoster.length} لاعبين مسجلين
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-left">
                  <div className="text-[10px] text-[#6c737c] font-bold">
                    الأرقام المحجوزة ({takenShirts.length})
                  </div>
                  <div className="text-[11px] text-[#d1d5db] font-bold mt-0.5 max-w-[220px] truncate" dir="ltr">
                    {takenShirts.length > 0
                      ? takenShirts.slice(0, 10).map((n) => `#${n}`).join(' ') +
                        (takenShirts.length > 10 ? ` +${takenShirts.length - 10}` : '')
                      : 'كل الأرقام متاحة'}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
        )}

        {/* Inline Transfer History Prompt */}
        {isClubTransfer && originalClub && selectedClub ? (
          <div className="rounded-xl bg-sky-500/10 border border-sky-400/35 p-3.5 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-black text-sky-300">
                <ArrowLeftRight className="w-4 h-4" />
                <span>
                  نقل اللاعب: {originalClub.name_ar} ← {selectedClub.name_ar}
                </span>
              </div>
              <span className="text-[11px] text-[#d1d5db]">
                يتم تحديث كاش الناديين تلقائياً فور الحفظ
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={recordTransferHistory}
                  onChange={(e) => setRecordTransferHistory(e.target.checked)}
                  className="accent-[#94CB25] w-4 h-4"
                />
                <span className="font-bold text-white">
                  تسجيل &quot;{originalClub.name_ar}&quot; تلقائياً في سجل الأندية السابقة
                </span>
              </label>

              {recordTransferHistory ? (
                <input
                  value={transferPeriod}
                  onChange={(e) => setTransferPeriod(e.target.value)}
                  placeholder="الفترة (مثال: 2025 - 2026)"
                  className="w-40 h-8 rounded-lg bg-black border border-white/15 px-2.5 text-xs outline-none focus:border-[#94CB25]"
                />
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Inline Quick Club Creation */}
        {!isFreeAgent && showQuickClub ? (
          <div className="rounded-xl bg-black/80 border border-white/15 p-3.5 space-y-3 text-xs">
            <div className="font-black text-[#94CB25]">
              إنشاء نادٍ جديد مباشرة وربطه بهذا اللاعب
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                value={newClubName}
                onChange={(e) => setNewClubName(e.target.value)}
                placeholder="اسم النادي *"
                className="h-9 rounded-xl bg-[#0b0d0b] border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
              <input
                value={newClubCity}
                onChange={(e) => setNewClubCity(e.target.value)}
                placeholder="المحافظة"
                className="h-9 rounded-xl bg-[#0b0d0b] border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
              <input
                value={newClubStadium}
                onChange={(e) => setNewClubStadium(e.target.value)}
                placeholder="الملعب"
                className="h-9 rounded-xl bg-[#0b0d0b] border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
              <div className="flex gap-2">
                <input
                  value={newClubPresident}
                  onChange={(e) => setNewClubPresident(e.target.value)}
                  placeholder="رئيس الفريق"
                  className="flex-1 min-w-0 h-9 rounded-xl bg-[#0b0d0b] border border-white/10 px-3 outline-none focus:border-[#94CB25]"
                />
                <button
                  type="button"
                  disabled={busy || submitting}
                  onClick={() => void handleQuickCreateClub()}
                  className="px-4 h-9 rounded-xl bg-[#94CB25] text-black font-black shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {submitting || busy ? 'جاري الحفظ...' : 'حفظ النادي'}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Main Responsive Two-Column Editor Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left/Main Column: Player Identity & Details */}
        <div className="lg:col-span-7 rounded-lg bg-[#080b09] border border-white/[0.08] p-4 sm:p-5 space-y-4 text-xs">
          <h3 className="text-sm font-black text-white">الهوية والبيانات الأساسية</h3>

          <MediaUploadBox
            label="صورة اللاعب (اختياري)"
            bucket="player-portraits"
            value={portraitUrl}
            onChange={setPortraitUrl}
            onError={notify}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[#a1a8b0] mb-1">اسم اللاعب *</label>
              <input
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                placeholder="مثال: أحمد مصطفى"
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
                required
              />
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">رقم القميص</label>
              <input
                type="number"
                min={1}
                max={99}
                value={shirtNumber}
                onChange={(e) => setShirtNumber(Number(e.target.value) || 1)}
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 text-center font-black outline-none focus:border-[#94CB25]"
              />
              {duplicateShirt ? (
                <div className="flex items-center justify-between gap-1 mt-1 text-[10px] text-amber-300">
                  <span>مستخدم في النادي!</span>
                  <button
                    type="button"
                    onClick={() => setShirtNumber(suggestedShirt)}
                    className="underline font-black"
                  >
                    استخدم #{suggestedShirt}
                  </button>
                </div>
              ) : null}
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">المركز</label>
              <select
                value={positionAr}
                onChange={(e) =>
                  updateStat('position', e.target.value as Player['position_ar'])
                }
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              >
                <option value="هجوم">هجوم</option>
                <option value="وسط">وسط</option>
                <option value="دفاع">دفاع</option>
                <option value="حارس">حارس</option>
              </select>
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">رمز المركز</label>
              <input
                value={posCode}
                onChange={(e) => setPosCode(e.target.value.toUpperCase())}
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 font-black outline-none focus:border-[#94CB25]"
              />
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">مسمى المركز</label>
              <input
                value={posTitle}
                onChange={(e) => setPosTitle(e.target.value)}
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">القيمة السوقية</label>
              <input
                value={marketValue}
                onChange={(e) => setMarketValue(e.target.value)}
                placeholder="مثال: 5,000 ج.م"
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">العمر</label>
              <input
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">الطول</label>
              <input
                value={height}
                onChange={(e) => setHeight(e.target.value)}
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
              <label className="block text-[#a1a8b0] mb-1">المحافظة</label>
              <input
                value={city}
                onChange={(e) => {
                  setCityTouched(true);
                  setCity(e.target.value);
                }}
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
            </div>

            <div>
              <label className="block text-[#a1a8b0] mb-1">القدم المفضلة</label>
              <select
                value={preferredFoot}
                onChange={(e) => setPreferredFoot(e.target.value)}
                className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              >
                <option value="اليمنى">اليمنى</option>
                <option value="اليسرى">اليسرى</option>
                <option value="كلتاهما">كلتاهما</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[#a1a8b0] font-bold ml-1">اختصار سريع:</span>
            {POS_CODE_PRESETS.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setPosCode(code)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-black border cursor-pointer ${
                  posCode === code
                    ? 'bg-[#94CB25] text-black border-[#94CB25]'
                    : 'bg-black border-white/10 text-[#a1a8b0]'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="accent-[#94CB25] w-4 h-4"
            />
            <span className="font-bold text-white">عرض كلاعب مميز في التطبيق</span>
          </label>

          <div>
            <label className="block text-[#a1a8b0] mb-1">نبذة عن اللاعب (اختياري)</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="وصف مختصر لأسلوب اللعب أو أبرز الإنجازات..."
              className="w-full rounded-xl bg-black border border-white/10 p-3 text-xs resize-none outline-none focus:border-[#94CB25]"
            />
          </div>
        </div>

        {/* Right Column: Stats, Rating & Previous Clubs */}
        <div className="lg:col-span-5 space-y-4 text-xs">
          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 sm:p-5 space-y-4">
            <h3 className="text-sm font-black text-white">الإحصائيات والتقييم من 10</h3>

            <div className="rounded-xl bg-black/70 border border-[#94CB25]/35 p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-[#a1a8b0]">التقييم المحسوب من المساهمات</div>
                <div className="text-2xl font-black text-[#94CB25] tabular-nums">
                  {matchRating.toFixed(1)} <span className="text-xs text-[#a1a8b0]">/ 10</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setMatchRating(
                    computePlayerRating10({
                      goals,
                      assists,
                      matches_played: matchesPlayed,
                      position_ar: positionAr
                    })
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-white/10 hover:bg-[#94CB25] hover:text-black font-black transition cursor-pointer"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>إعادة الاحتساب</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[#a1a8b0] mb-1">المباريات</label>
                <input
                  type="number"
                  min={0}
                  value={matchesPlayed}
                  onChange={(e) => updateStat('matches', Number(e.target.value))}
                  className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 font-bold outline-none focus:border-[#94CB25]"
                />
              </div>
              <div>
                <label className="block text-[#a1a8b0] mb-1">الأهداف</label>
                <input
                  type="number"
                  min={0}
                  value={goals}
                  onChange={(e) => updateStat('goals', Number(e.target.value))}
                  className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 text-[#94CB25] font-black outline-none focus:border-[#94CB25]"
                />
              </div>
              <div>
                <label className="block text-[#a1a8b0] mb-1">الأسيست</label>
                <input
                  type="number"
                  min={0}
                  value={assists}
                  onChange={(e) => updateStat('assists', Number(e.target.value))}
                  className="w-full h-10 rounded-xl bg-black border border-white/10 px-3 font-bold outline-none focus:border-[#94CB25]"
                />
              </div>
              <div>
                <label className="block text-[#a1a8b0] mb-1">التقييم (/10)</label>
                <input
                  type="number"
                  step="0.1"
                  min={1}
                  max={10}
                  value={matchRating}
                  onChange={(e) => setMatchRating(Number(e.target.value))}
                  className="w-full h-10 rounded-xl bg-black border border-[#94CB25]/40 px-3 text-[#94CB25] font-black outline-none focus:border-[#94CB25]"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-4 sm:p-5 space-y-3">
            <div className="font-black text-sm text-white">
              سجل الأندية السابقة ({previousClubs.length})
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                value={prevPeriod}
                onChange={(e) => setPrevPeriod(e.target.value)}
                placeholder="2023 - 2024"
                className="w-28 h-9 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
              <input
                value={prevClubName}
                onChange={(e) => setPrevClubName(e.target.value)}
                placeholder="اسم النادي السابق..."
                className="flex-1 min-w-32 h-9 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
              />
              <button
                type="button"
                onClick={addPreviousClub}
                className="px-3.5 h-9 rounded-xl bg-white/10 hover:bg-[#94CB25] hover:text-black font-black transition cursor-pointer"
              >
                + إضافة
              </button>
            </div>

            {previousClubs.length === 0 ? (
              <div className="rounded-xl bg-black/50 border border-white/[0.08] p-4 text-center text-[#a1a8b0]">
                لا توجد أندية سابقة مسجلة
              </div>
            ) : (
              <div className="space-y-1.5">
                {previousClubs.map((item, idx) => (
                  <div
                    key={`${item.club}-${idx}`}
                    className="flex items-center justify-between rounded-xl bg-black/70 border border-white/10 px-3 py-2"
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-black text-white">{item.club}</span>
                      <span className="text-[#a1a8b0] mr-2">({item.period})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPreviousClubs((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-red-400 hover:text-red-300 shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Player Highlight Photos Gallery Section */}
      <PlayerPhotosPanel
        photos={galleryUrls}
        onChange={(next) => setGalleryUrls(next)}
        busy={busy}
        notify={notify}
      />

      {/* Player Highlight Videos Section */}
      <PlayerVideosPanel
        videos={videos}
        onChange={(next) => setVideos(next)}
        busy={busy}
        notify={notify}
      />

      {/* Bottom Sticky Action Bar */}
      <div className="rounded-2xl bg-[#0b0d0b] border border-white/10 p-3.5 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="px-4 h-10 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold cursor-pointer"
        >
          إلغاء والعودة
        </button>
        <button
          type="submit"
          disabled={busy || submitting || (!isFreeAgent && !clubId)}
          className="px-6 h-10 rounded-xl bg-[#94CB25] text-black text-xs font-black hover:brightness-110 disabled:opacity-50 transition cursor-pointer inline-flex items-center gap-1.5"
        >
          {submitting || busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
          <span>
            {submitting || busy
              ? 'جاري الحفظ...'
              : isEdit
              ? 'حفظ التعديلات'
              : 'حفظ وإضافة اللاعب'}
          </span>
        </button>
      </div>
    </form>
  );
}
