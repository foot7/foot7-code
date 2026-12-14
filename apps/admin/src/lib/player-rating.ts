/**
 * Computes a transparent 1.0 -> 10.0 performance rating based solely on
 * goals, assists, matches played, and position (no synthetic FIFA skills).
 */
export function computePlayerRating10(input: {
  goals?: number | null;
  assists?: number | null;
  matches_played?: number | null;
  position_ar?: string | null;
}): number {
  const goals = Math.max(0, Number(input.goals ?? 0));
  const assists = Math.max(0, Number(input.assists ?? 0));
  const matches = Math.max(0, Number(input.matches_played ?? 0));
  const pos = input.position_ar ?? 'وسط';

  if (matches === 0 && goals === 0 && assists === 0) {
    return 6.0;
  }

  const effectiveMatches = Math.max(1, matches);
  const gPerMatch = goals / effectiveMatches;
  const aPerMatch = assists / effectiveMatches;

  const goalWeight =
    pos === 'حارس' ? 2.4 : pos === 'دفاع' ? 2.1 : pos === 'وسط' ? 1.7 : 1.4;
  const assistWeight =
    pos === 'حارس' ? 2.0 : pos === 'دفاع' ? 1.5 : pos === 'وسط' ? 1.4 : 1.3;
  const posBase =
    pos === 'حارس' ? 0.6 : pos === 'دفاع' ? 0.35 : pos === 'وسط' ? 0.1 : 0;

  const attendanceBonus = Math.min(0.6, matches * 0.08);
  const goalsScore = Math.min(2.5, gPerMatch * goalWeight);
  const assistsScore = Math.min(1.6, aPerMatch * assistWeight);

  const raw = 6.0 + attendanceBonus + posBase + goalsScore + assistsScore;
  return Math.min(10, Math.max(1, Number(raw.toFixed(1))));
}

export function getRatingBadgeMeta(rating: number): { label: string; cls: string } {
  if (rating >= 8.5) {
    return {
      label: 'استثنائي',
      cls: 'bg-[#94CB25]/20 border-[#94CB25]/55 text-[#94CB25]'
    };
  }
  if (rating >= 7.5) {
    return {
      label: 'ممتاز',
      cls: 'bg-emerald-400/15 border-emerald-400/45 text-emerald-300'
    };
  }
  if (rating >= 6.5) {
    return {
      label: 'جيد جداً',
      cls: 'bg-sky-400/15 border-sky-400/40 text-sky-300'
    };
  }
  return {
    label: 'أساسي',
    cls: 'bg-white/10 border-white/15 text-[#d1d5db]'
  };
}
