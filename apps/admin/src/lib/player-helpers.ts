import type { SupabaseClient } from '@supabase/supabase-js';
import { invalidateAllLeagueCaches } from './cache';
import { resolveDefaultLeagueGroupId } from './supabase';
import type { Player } from './types';

export const FREE_AGENT_CLUB_SLUG = '__free_agent_market__';
export const FREE_AGENT_LABEL_AR = 'لاعب حر • سوق الانتقالات';
export const PLAYER_SELECT = '*, club:clubs(name_ar,slug)';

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

  const goalWeight = pos === 'حارس' ? 1.2 : pos === 'دفاع' ? 0.9 : pos === 'وسط' ? 0.7 : 0.55;
  const assistWeight = pos === 'وسط' ? 0.65 : 0.5;
  const contributions = goals * goalWeight + assists * assistWeight;
  const perMatch = matches > 0 ? contributions / Math.max(1, matches * 0.55) : contributions * 0.35;
  const experienceBoost = Math.min(0.9, matches * 0.06);

  const raw = 6.2 + perMatch + experienceBoost;
  const clamped = Math.min(9.9, Math.max(4.5, raw));
  return Math.round(clamped * 10) / 10;
}

export function formatPlayerRow(row: Record<string, unknown>): Player {
  const { club, ...rest } = row;
  const clubObj = club as { name_ar?: string; slug?: string } | null | undefined;
  const isFreeAgent = isFreeAgentPlayerRow(row);
  return {
    ...(rest as unknown as Player),
    club_id: isFreeAgent ? null : ((rest.club_id as string | null | undefined) ?? null),
    is_free_agent: isFreeAgent,
    club_name: isFreeAgent ? FREE_AGENT_LABEL_AR : clubObj?.name_ar ?? ''
  };
}

export function isLegacyPlayerSchemaError(message?: string | null): boolean {
  if (!message) return false;
  return (
    message.includes('is_free_agent') ||
    message.includes('contact_phone') ||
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

  // Race-condition safety: re-fetch if another request just created it
  const { data: retry } = await db
    .from('clubs')
    .select('id')
    .eq('slug', FREE_AGENT_CLUB_SLUG)
    .maybeSingle();

  if (retry?.id) return String(retry.id);
  throw new Error(error?.message || 'تعذر تجهيز سجل سوق الانتقالات');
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
