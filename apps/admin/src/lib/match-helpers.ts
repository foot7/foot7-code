import { invalidateAllLeagueCaches } from './cache';

export const MATCH_SELECT =
  '*, home_club:clubs!home_club_id(id,slug,name_ar,crest_key,crest_url), away_club:clubs!away_club_id(id,slug,name_ar,crest_key,crest_url)';

const LEGACY_MATCH_DAYS = new Set(['اليوم', 'غدا', 'الخميس', 'الجمعة']);
export const LEGACY_DAY_SLOTS = ['اليوم', 'غدا', 'الخميس', 'الجمعة'] as const;

export function isLegacyMatchSchemaError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const msg = err.message ?? '';
  return (
    err.code === '42703' ||
    err.code === '23514' ||
    msg.includes('round_number') ||
    msg.includes('match_day') ||
    msg.includes('match_date') ||
    msg.includes('referee_name') ||
    msg.includes('mvp_player') ||
    msg.includes('half_duration') ||
    msg.includes('match_notes') ||
    msg.includes('matches_status_check')
  );
}

/** Strips 004/005 optional columns cleanly so Admin keeps working even before SQL migrations run. */
export function stripLegacyMatchFields<T extends Record<string, unknown>>(payload: T): Record<string, unknown> {
  const {
    round_number: _r,
    match_date: _d,
    referee_name: _ref,
    mvp_player_id: _mi,
    mvp_player_name: _mn,
    half_duration: _hd,
    match_notes: _notes,
    ...rest
  } = payload;

  const clean: Record<string, unknown> = { ...rest };
  if (typeof clean.match_day === 'string' && !LEGACY_MATCH_DAYS.has(clean.match_day)) {
    clean.match_day = 'اليوم';
  }
  if (clean.status === 'postponed') {
    clean.status = 'upcoming';
  }
  return clean;
}

export async function purgeMatchCaches(
  extraDays: string[] = [],
  includeClubs = false,
  options?: { broadcast?: boolean }
) {
  const keys = Array.from(
    new Set([
      'snap:matches:الكل',
      'snap:matches:all',
      'snap:matches:اليوم',
      'snap:matches:غدا',
      'snap:matches:الخميس',
      'snap:matches:الجمعة',
      ...extraDays.filter(Boolean).map((d) => `snap:matches:${d}`)
    ])
  );
  const tags = includeClubs ? ['matches', 'home', 'league', 'clubs'] : ['matches', 'home', 'league'];
  await invalidateAllLeagueCaches(keys, tags, options);
}

/** Adds minutes to an HH:MM string safely (wraps at 24h) for staggered 7v7 match kickoffs. */
export function addMinutesToTime(baseTime: string, addMinutes: number): string {
  const normalized = baseTime
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .trim();
  const match = normalized.match(/^(\d{1,2}):(\d{2})$/);
  if (!match || addMinutes <= 0) return baseTime;
  const h = Number.parseInt(match[1], 10);
  const m = Number.parseInt(match[2], 10);
  const total = (h * 60 + m + addMinutes) % (24 * 60);
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}
