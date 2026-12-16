import type { SupabaseClient } from '@supabase/supabase-js';
import { invalidateAllLeagueCaches } from './cache';
import { resolveDefaultLeagueGroupId } from './supabase';
import type { Player, PlayerVideoItem } from './types';

export const FREE_AGENT_CLUB_SLUG = '__free_agent_market__';
export const FREE_AGENT_LABEL_AR = 'لاعب حر • سوق الانتقالات';
export const MAX_CLUB_SQUAD_SIZE = 20;
export const PLAYER_SELECT = '*, club:clubs(name_ar,slug)';

const VIDEO_GALLERY_PREFIX = 'video::';
const PHONE_GALLERY_PREFIX = 'phone::';

export function isFreeAgentClub(club: { slug?: string | null }): boolean {
  return club.slug === FREE_AGENT_CLUB_SLUG;
}

export function isFreeAgentPlayerRow(row: Record<string, unknown>): boolean {
  const clubObj = row.club as { name_ar?: string; slug?: string } | null | undefined;
  return (
    !row.club_id ||
    row.is_free_agent === true ||
    clubObj?.slug === FREE_AGENT_CLUB_SLUG
  );
}

/**
 * Extracts all highlight videos for a player from `videos` column, fallback encoded
 * `gallery_urls` markers, and legacy `video_url` / `video_title` fields without duplicates.
 */
export function extractPlayerVideos(row: Record<string, unknown>): {
  videos: PlayerVideoItem[];
  contactPhoneFromGallery: string | null;
  cleanGalleryUrls: string[];
} {
  const videos: PlayerVideoItem[] = [];
  const seenUrls = new Set<string>();
  const cleanGalleryUrls: string[] = [];
  let contactPhoneFromGallery: string | null = null;

  const pushVideo = (id: string, title: string, url: string) => {
    const cleanUrl = url.trim();
    if (!cleanUrl || seenUrls.has(cleanUrl)) return;
    seenUrls.add(cleanUrl);
    videos.push({
      id: id || `v-${videos.length + 1}`,
      title: title.trim() || 'فيديو مهارات وأهداف',
      url: cleanUrl
    });
  };

  if (Array.isArray(row.videos)) {
    for (const item of row.videos) {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        if (typeof rec.url === 'string') {
          pushVideo(
            typeof rec.id === 'string' ? rec.id : `v-${videos.length + 1}`,
            typeof rec.title === 'string' ? rec.title : 'فيديو مهارات',
            rec.url
          );
        }
      }
    }
  }

  if (Array.isArray(row.gallery_urls)) {
    for (const item of row.gallery_urls) {
      if (typeof item === 'string' && item.startsWith(VIDEO_GALLERY_PREFIX)) {
        const rest = item.slice(VIDEO_GALLERY_PREFIX.length);
        const sepIdx = rest.indexOf('::');
        if (sepIdx !== -1) {
          const rawTitle = rest.slice(0, sepIdx);
          const rawUrl = rest.slice(sepIdx + 2);
          let decodedTitle = rawTitle;
          try {
            decodedTitle = decodeURIComponent(rawTitle);
          } catch {
            // Keep raw title if URI decode fails
          }
          pushVideo(`vg-${videos.length + 1}`, decodedTitle, rawUrl);
        }
      } else if (typeof item === 'string' && item.startsWith(PHONE_GALLERY_PREFIX)) {
        const rawPhone = item.slice(PHONE_GALLERY_PREFIX.length);
        try {
          contactPhoneFromGallery = decodeURIComponent(rawPhone).trim() || null;
        } catch {
          contactPhoneFromGallery = rawPhone.trim() || null;
        }
      } else if (typeof item === 'string' && item.trim()) {
        cleanGalleryUrls.push(item);
      }
    }
  }

  if (typeof row.video_url === 'string' && row.video_url.trim()) {
    pushVideo(
      'v-primary',
      typeof row.video_title === 'string' ? row.video_title : 'فيديو مهارات وأهداف',
      row.video_url
    );
  }

  return { videos, contactPhoneFromGallery, cleanGalleryUrls };
}

/**
 * Merges clean player gallery image URLs alongside encoded `video::` and `phone::`
 * metadata markers inside `gallery_urls` so updating any subset never clobbers the others.
 */
export function mergePlayerGalleryUrls(opts: {
  photos?: string[];
  videos?: PlayerVideoItem[];
  contactPhone?: string | null;
  existingGallery?: unknown;
}): string[] {
  const rawExisting = Array.isArray(opts.existingGallery)
    ? opts.existingGallery.filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
    : [];

  const existingPhotos = rawExisting.filter(
    (u) => !u.startsWith(VIDEO_GALLERY_PREFIX) && !u.startsWith(PHONE_GALLERY_PREFIX)
  );
  const existingVideoEntries = rawExisting.filter((u) => u.startsWith(VIDEO_GALLERY_PREFIX));
  const existingPhoneEntries = rawExisting.filter((u) => u.startsWith(PHONE_GALLERY_PREFIX));

  const photoSource = opts.photos !== undefined ? opts.photos : existingPhotos;
  const seenPhotos = new Set<string>();
  const finalPhotos: string[] = [];
  for (const raw of photoSource) {
    const clean = raw.trim();
    if (
      !clean ||
      clean.startsWith(VIDEO_GALLERY_PREFIX) ||
      clean.startsWith(PHONE_GALLERY_PREFIX) ||
      seenPhotos.has(clean)
    ) {
      continue;
    }
    seenPhotos.add(clean);
    finalPhotos.push(clean);
  }

  const finalVideoEntries =
    opts.videos !== undefined
      ? opts.videos.map(
          (v) =>
            `${VIDEO_GALLERY_PREFIX}${encodeURIComponent(v.title.trim() || 'فيديو مهارات')}::${v.url.trim()}`
        )
      : existingVideoEntries;

  const finalPhoneEntries =
    opts.contactPhone !== undefined
      ? opts.contactPhone?.trim()
        ? [`${PHONE_GALLERY_PREFIX}${encodeURIComponent(opts.contactPhone.trim())}`]
        : []
      : existingPhoneEntries;

  return [...finalPhotos, ...finalVideoEntries, ...finalPhoneEntries];
}

export function serializeVideosIntoGallery(
  videos: PlayerVideoItem[],
  existingGallery: unknown
): string[] {
  return mergePlayerGalleryUrls({ videos, existingGallery });
}

export function upsertContactPhoneInGallery(
  existingGallery: unknown,
  contactPhone: string | null | undefined
): string[] {
  return mergePlayerGalleryUrls({ contactPhone, existingGallery });
}

/** Calculates an objective 1.0 - 10.0 match rating from goals, assists, matches played, and role. */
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

  const goalWeight = pos === 'حارس' ? 2.4 : pos === 'دفاع' ? 2.1 : pos === 'وسط' ? 1.7 : 1.4;
  const assistWeight = pos === 'حارس' ? 2.0 : pos === 'دفاع' ? 1.5 : pos === 'وسط' ? 1.4 : 1.3;
  const posBase = pos === 'حارس' ? 0.6 : pos === 'دفاع' ? 0.35 : pos === 'وسط' ? 0.1 : 0;

  const attendanceBonus = Math.min(0.6, matches * 0.08);
  const goalsScore = Math.min(2.5, gPerMatch * goalWeight);
  const assistsScore = Math.min(1.6, aPerMatch * assistWeight);

  const raw = 6.0 + attendanceBonus + posBase + goalsScore + assistsScore;
  return Math.min(10, Math.max(1, Number(raw.toFixed(1))));
}

export function formatPlayerRow(row: Record<string, unknown>): Player {
  const { club, ...rest } = row;
  const clubObj = club as { name_ar?: string; slug?: string } | null | undefined;
  const isFreeAgent = isFreeAgentPlayerRow(row);
  const { videos, contactPhoneFromGallery, cleanGalleryUrls } = extractPlayerVideos(row);
  const colPhone =
    typeof rest.contact_phone === 'string' && rest.contact_phone.trim()
      ? rest.contact_phone.trim()
      : null;

  return {
    ...(rest as unknown as Player),
    club_id: isFreeAgent ? null : ((rest.club_id as string | null | undefined) ?? null),
    is_free_agent: isFreeAgent,
    club_name: isFreeAgent ? FREE_AGENT_LABEL_AR : clubObj?.name_ar ?? '',
    contact_phone: colPhone ?? contactPhoneFromGallery,
    video_title: videos[0]?.title ?? ((rest.video_title as string | null | undefined) ?? null),
    video_url: videos[0]?.url ?? ((rest.video_url as string | null | undefined) ?? null),
    videos,
    gallery_urls: cleanGalleryUrls
  };
}

export function isLegacyPlayerSchemaError(message?: string | null): boolean {
  if (!message) return false;
  return (
    message.includes('is_free_agent') ||
    message.includes('contact_phone') ||
    message.includes('videos') ||
    message.includes('null value in column "club_id"') ||
    message.includes('violates not-null constraint')
  );
}

/**
 * Fallback pool club used ONLY if SQL migration 007_transfers_market.sql has not
 * yet dropped NOT NULL on players.club_id on the live database.
 */
export async function ensureFreeAgentPoolClubId(db: SupabaseClient): Promise<string> {
  const { data: existing } = await db
    .from('clubs')
    .select('id')
    .eq('slug', FREE_AGENT_CLUB_SLUG)
    .maybeSingle();

  if (existing?.id) return String(existing.id);

  const groupId = await resolveDefaultLeagueGroupId(db);
  const { data: created, error } = await db
    .from('clubs')
    .insert({
      slug: FREE_AGENT_CLUB_SLUG,
      group_id: groupId,
      name_ar: 'سوق الانتقالات (لاعب حر)',
      name_en: 'FOOT7 Free Agent Market',
      crest_key: 'agamy',
      city: 'مصر',
      country: 'مصر',
      founded_year: 2026,
      stadium_name: 'سوق الانتقالات',
      president_name: 'FOOT7',
      bio: 'تصنيف نظامي داخلي للاعبين المشتركين المتاحين للتعاقد',
      is_featured: false,
      is_active: false,
      rank_order: 999,
      rank_label: 'سوق',
      rank_zone: 'out',
      points: 0,
      played: 0,
      won: 0,
      goal_diff: '0'
    })
    .select('id')
    .single();

  if (created?.id) return String(created.id);

  const { data: retry } = await db
    .from('clubs')
    .select('id')
    .eq('slug', FREE_AGENT_CLUB_SLUG)
    .maybeSingle();

  if (retry?.id) return String(retry.id);
  throw new Error(error?.message || 'تعذر تجهيز سجل سوق الانتقالات');
}

export async function ensureClubSquadCapacity(
  db: SupabaseClient,
  clubId: string,
  incomingIds: string[] = [],
  addingCount = 1
): Promise<{ ok: true; currentCount: number } | { ok: false; currentCount: number; message: string }> {
  const { data: rows, error } = await db
    .from('players')
    .select('id')
    .eq('club_id', clubId);

  if (error) {
    return { ok: true, currentCount: 0 };
  }

  const excluded = new Set(incomingIds);
  const existingRows = (rows ?? []) as { id: string }[];
  const currentCount = existingRows.length;
  const newAdditions =
    incomingIds.length > 0
      ? incomingIds.filter((pid) => !existingRows.some((r) => r.id === pid)).length
      : addingCount;

  const afterCount = existingRows.filter((r) => !excluded.has(r.id)).length +
    (incomingIds.length > 0 ? existingRows.filter((r) => excluded.has(r.id)).length : 0) +
    newAdditions;

  if (newAdditions > 0 && afterCount > MAX_CLUB_SQUAD_SIZE) {
    return {
      ok: false,
      currentCount,
      message: `الحد الأقصى لقائمة الفريق هو ${MAX_CLUB_SQUAD_SIZE} لاعباً فقط (حالياً ${currentCount} / ${MAX_CLUB_SQUAD_SIZE})`
    };
  }

  return { ok: true, currentCount };
}

export async function purgePlayerCaches(
  slugs: (string | null | undefined)[] = [],
  ids: (string | null | undefined)[] = [],
  clubIds: (string | null | undefined)[] = []
) {
  const keys: string[] = [];
  for (const s of slugs) {
    if (s) keys.push(`snap:player:${s}`);
  }
  for (const id of ids) {
    if (id) keys.push(`snap:player:${id}`);
  }
  for (const cid of clubIds) {
    if (cid) keys.push(`snap:club:${cid}`);
  }
  await invalidateAllLeagueCaches(keys, ['players', 'clubs', 'league']);
}
