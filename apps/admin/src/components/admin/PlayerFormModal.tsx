'use client';

import { useState } from 'react';
import { Calculator, X } from 'lucide-react';
import { computePlayerRating10 } from '@/lib/player-rating';
import type { Club, Player, PreviousClubItem } from '@/lib/types';
import { MediaUploadBox } from './UiHelpers';
import {
  findNextAvailableShirt,
  POSITION_DEFAULTS,
  POS_CODE_PRESETS
} from './PlayerShared';
import type { MutateFn } from './shared';

interface PlayerFormModalProps {
  player: Player | null;
  defaultClubId: string;
  players: Player[];
  clubs: Club[];
  busy: boolean;
  apiMutate: MutateFn;
  notify: (msg: string) => void;
  onClose: () => void;
  onSaved: (saved: Player, isEdit: boolean) => void;
}

type ModalSection = 'basic' | 'stats';

export function PlayerFormModal({
  player,
  defaultClubId,
  players,
  clubs,
  busy,
  apiMutate,
  notify,
  onClose,
  onSaved
}: PlayerFormModalProps) {
  const isEdit = Boolean(player);
  const initialClubId =
    player?.club_id ??
    (clubs.some((c) => c.id === defaultClubId) ? defaultClubId : clubs[0]?.id ?? '');

  const [section, setSection] = useState<ModalSection>('basic');
  const [nameAr, setNameAr] = useState(player?.name_ar ?? '');
  const [clubId, setClubId] = useState(initialClubId);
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
  const [city, setCity] = useState(player?.city ?? 'القاهرة');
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
  const [prevClubName, setPrevClubName] = useState('');
  const [prevPeriod, setPrevPeriod] = useState('2024 - 2025');

  const duplicateShirt = players.some(
    (p) => p.id !== player?.id && p.club_id === clubId && p.shirt_number === shirtNumber
  );
  const suggestedShirt = findNextAvailableShirt(players, clubId, player?.id);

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
    if (!prevClubName.trim()) return;
    setPreviousClubs((prev) => [
      ...prev,
      { period: prevPeriod.trim() || '2024', club: prevClubName.trim(), en: '', crest: '' }
    ]);
    setPrevClubName('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nameAr.trim() || !clubId) return;

    const clampedRating = Math.min(10, Math.max(1, Number(matchRating) || 6.0));
    const payload = {
      ...(player ? { id: player.id } : { slug: `player-${Date.now()}` }),
      club_id: clubId,
      name_ar: nameAr.trim(),
      position_ar: positionAr,
      pos_code: posCode.trim() || POSITION_DEFAULTS[positionAr].code,
      pos_title: posTitle.trim() || POSITION_DEFAULTS[positionAr].title,
      shirt_number: Math.min(99, Math.max(1, Number(shirtNumber) || 1)),
      match_rating: Number(clampedRating.toFixed(1)),
      goals: Math.max(0, goals),
      assists: Math.max(0, assists),
      matches_played: Math.max(0, matchesPlayed),
      market_value: marketValue.trim() || '5,000 ج.م',
      age: age.trim() || '٢٣ سنة',
      height: height.trim() || '178 سم',
      country: country.trim() || 'مصر',
      city: city.trim() || 'القاهرة',
      preferred_foot: preferredFoot,
      portrait_url: portraitUrl,
      bio: bio.trim(),
      is_featured: isFeatured,
      previous_clubs: previousClubs
    };

    const out = await apiMutate<{ player: Player }>(
      '/api/admin/players',
      isEdit ? 'PATCH' : 'POST',
      payload
    );
    if (out?.player) {
      onSaved(out.player, isEdit);
      notify(
        isEdit
          ? `تم حفظ تعديلات ${out.player.name_ar}`
          : `تمت إضافة اللاعب ${out.player.name_ar}`
      );
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0b0d0b] border border-white/15 p-5 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-black text-sm text-white">
              {isEdit ? `تعديل بيانات: ${player?.name_ar}` : 'إضافة لاعب جديد'}
            </h3>
            <p className="text-[11px] text-[#a1a8b0]">
              التقييم الحالي: {matchRating.toFixed(1)} / 10
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-[#a1a8b0] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-1.5 border-b border-white/10 pb-3">
          {[
            { key: 'basic' as const, label: 'البيانات الأساسية' },
            { key: 'stats' as const, label: 'الإحصائيات والأندية السابقة' }
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setSection(t.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition ${
                section === t.key
                  ? 'bg-[#94CB25] text-black'
                  : 'bg-white/5 text-[#a1a8b0] hover:bg-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {clubs.length === 0 ? (
          <div className="rounded-xl bg-amber-400/10 border border-amber-400/30 p-3 text-xs text-amber-300 font-bold">
            أضف نادياً واحداً على الأقل من تبويب الأندية قبل إضافة لاعبين.
          </div>
        ) : null}

        {section === 'basic' ? (
          <div className="space-y-4 text-xs">
            <MediaUploadBox
              label="صورة اللاعب (اختياري)"
              bucket="player-portraits"
              value={portraitUrl}
              onChange={setPortraitUrl}
              onError={notify}
            />

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[#a1a8b0] mb-1">اسم اللاعب</label>
                <input
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  placeholder="مثال: أحمد مصطفى"
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
                  required
                />
              </div>

              <div>
                <label className="block text-[#a1a8b0] mb-1">النادي</label>
                <select
                  value={clubId}
                  onChange={(e) => {
                    const nextClub = e.target.value;
                    setClubId(nextClub);
                    if (!isEdit) setShirtNumber(findNextAvailableShirt(players, nextClub));
                  }}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
                >
                  {clubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_ar}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#a1a8b0] mb-1">المركز</label>
                <select
                  value={positionAr}
                  onChange={(e) =>
                    updateStat('position', e.target.value as Player['position_ar'])
                  }
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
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
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
                />
              </div>

              <div>
                <label className="block text-[#a1a8b0] mb-1">مسمى المركز</label>
                <input
                  value={posTitle}
                  onChange={(e) => setPosTitle(e.target.value)}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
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
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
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
                <label className="block text-[#a1a8b0] mb-1">القيمة السوقية</label>
                <input
                  value={marketValue}
                  onChange={(e) => setMarketValue(e.target.value)}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
                />
              </div>

              <div>
                <label className="block text-[#a1a8b0] mb-1">العمر</label>
                <input
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
                />
              </div>

              <div>
                <label className="block text-[#a1a8b0] mb-1">الطول</label>
                <input
                  value={height}
                  onChange={(e) => setHeight(e.target.value)}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
                />
              </div>

              <div>
                <label className="block text-[#a1a8b0] mb-1">البلد</label>
                <input
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
                />
              </div>

              <div>
                <label className="block text-[#a1a8b0] mb-1">المحافظة</label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
                />
              </div>

              <div>
                <label className="block text-[#a1a8b0] mb-1">القدم المفضلة</label>
                <select
                  value={preferredFoot}
                  onChange={(e) => setPreferredFoot(e.target.value)}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 outline-none focus:border-[#94CB25]"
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
                  className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${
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
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="وصف مختصر لأسلوب اللعب أو أبرز الإنجازات..."
                className="w-full rounded-xl bg-black border border-white/10 p-3 text-xs resize-none outline-none focus:border-[#94CB25]"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl bg-black/70 border border-[#94CB25]/35 p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-[#a1a8b0]">التقييم المحسوب من الإحصائيات</div>
                <div className="text-xl font-black text-[#94CB25] tabular-nums">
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
                className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-white/10 hover:bg-[#94CB25] hover:text-black font-black transition"
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>إعادة الاحتساب</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[#a1a8b0] mb-1">المباريات</label>
                <input
                  type="number"
                  min={0}
                  value={matchesPlayed}
                  onChange={(e) => updateStat('matches', Number(e.target.value))}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
                />
              </div>
              <div>
                <label className="block text-[#a1a8b0] mb-1">الأهداف</label>
                <input
                  type="number"
                  min={0}
                  value={goals}
                  onChange={(e) => updateStat('goals', Number(e.target.value))}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3 text-[#94CB25] font-black"
                />
              </div>
              <div>
                <label className="block text-[#a1a8b0] mb-1">الأسيست</label>
                <input
                  type="number"
                  min={0}
                  value={assists}
                  onChange={(e) => updateStat('assists', Number(e.target.value))}
                  className="w-full h-9 rounded-xl bg-black border border-white/10 px-3"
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
                  className="w-full h-9 rounded-xl bg-black border border-[#94CB25]/40 px-3 text-[#94CB25] font-black"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div className="font-bold text-white">الأندية السابقة ({previousClubs.length})</div>
              <div className="flex flex-wrap gap-2">
                <input
                  value={prevPeriod}
                  onChange={(e) => setPrevPeriod(e.target.value)}
                  placeholder="2023 - 2024"
                  className="w-32 h-9 rounded-xl bg-black border border-white/10 px-3"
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
                  className="px-4 h-9 rounded-xl bg-white/10 hover:bg-[#94CB25] hover:text-black font-black transition"
                >
                  + إضافة
                </button>
              </div>

              {previousClubs.length > 0 ? (
                <div className="space-y-1.5">
                  {previousClubs.map((item, idx) => (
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
                          setPreviousClubs((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-red-400 hover:text-red-300"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-9 rounded-xl bg-white/10 text-xs font-bold"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={busy || !clubId}
            className="px-5 h-9 rounded-xl bg-[#94CB25] text-black text-xs font-black disabled:opacity-50"
          >
            {isEdit ? 'حفظ التعديلات' : 'إضافة اللاعب'}
          </button>
        </div>
      </form>
    </div>
  );
}
