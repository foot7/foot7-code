import type { User } from '@supabase/supabase-js';
import type { createServiceSupabaseClient } from './supabase';
import type { FanProfile } from './types';

type FanDbRow = {
  id: string;
  user_id?: string | null;
  email?: string | null;
  full_name: string;
  phone?: string | null;
  fav_club_id: string | null;
  created_at: string;
};

/**
 * Checks whether a fan's Supabase Auth account has been suspended or banned by an administrator.
 */
export function isFanUserSuspended(user: {
  banned_until?: string | null;
  user_metadata?: Record<string, unknown>;
}): boolean {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  if (meta.fan_active === false) return true;
  if (user.banned_until) {
    const bannedMs = Date.parse(user.banned_until);
    if (Number.isFinite(bannedMs) && bannedMs > Date.now()) return true;
  }
  return false;
}

async function fetchFanProfileRows(
  db: ReturnType<typeof createServiceSupabaseClient>
): Promise<FanDbRow[]> {
  const fullRes = await db
    .from('fan_profiles')
    .select('id, user_id, email, full_name, phone, fav_club_id, created_at')
    .order('created_at', { ascending: false })
    .limit(1000);

  if (!fullRes.error && fullRes.data) {
    return fullRes.data as FanDbRow[];
  }

  // Fallback before 003_fan_email_auth.sql migration (no user_id / email columns)
  const baseRes = await db
    .from('fan_profiles')
    .select('id, full_name, phone, fav_club_id, created_at')
    .order('created_at', { ascending: false })
    .limit(1000);

  return (baseRes.data ?? []) as FanDbRow[];
}

async function listAllAuthUsers(
  db: ReturnType<typeof createServiceSupabaseClient>
): Promise<User[]> {
  const users: User[] = [];
  for (let page = 1; page <= 5; page++) {
    const res = await db.auth.admin.listUsers({ page, perPage: 1000 }).catch(() => null);
    const batch = res?.data?.users ?? [];
    users.push(...batch);
    if (batch.length < 1000) break;
  }
  return users;
}

/**
 * Merges `fan_profiles` rows with Supabase Auth metadata (status, last login)
 * and any fan auth accounts whose profile row hasn't been materialized yet.
 */
export async function listMergedFans(
  db: ReturnType<typeof createServiceSupabaseClient>
): Promise<FanProfile[]> {
  const [profileRows, authUsers, adminRows] = await Promise.all([
    fetchFanProfileRows(db),
    listAllAuthUsers(db),
    db
      .from('admin_users')
      .select('user_id')
      .then(
        (res) => res.data ?? [],
        () => [] as Array<{ user_id: string }>
      )
  ]);

  const adminUserIds = new Set(adminRows.map((a) => a.user_id));
  const authById = new Map<string, User>();
  const authByEmail = new Map<string, User>();

  for (const user of authUsers) {
    authById.set(user.id, user);
    if (user.email) {
      authByEmail.set(user.email.toLowerCase(), user);
    }
  }

  const seenAuthIds = new Set<string>();
  const seenEmails = new Set<string>();
  const merged: FanProfile[] = [];

  for (const row of profileRows) {
    const candidateEmail = (
      row.email?.trim() ||
      (row.phone?.includes('@') ? row.phone.trim() : '') ||
      ''
    ).toLowerCase();

    const authUser =
      (row.user_id ? authById.get(row.user_id) : undefined) ??
      (candidateEmail ? authByEmail.get(candidateEmail) : undefined);

    const resolvedEmail =
      row.email?.trim() ||
      authUser?.email ||
      (row.phone?.includes('@') ? row.phone.trim() : null) ||
      null;

    const resolvedUserId = row.user_id ?? authUser?.id ?? null;
    if (resolvedUserId) seenAuthIds.add(resolvedUserId);
    if (resolvedEmail) seenEmails.add(resolvedEmail.toLowerCase());

    merged.push({
      id: row.id,
      user_id: resolvedUserId,
      email: resolvedEmail,
      full_name: row.full_name,
      phone: row.phone ?? null,
      fav_club_id: row.fav_club_id ?? null,
      is_active: authUser ? !isFanUserSuspended(authUser) : true,
      last_sign_in_at: authUser?.last_sign_in_at ?? null,
      created_at: row.created_at
    });
  }

  // Include confirmed fan auth accounts that have not yet created a fan_profiles row
  for (const user of authUsers) {
    if (adminUserIds.has(user.id) || seenAuthIds.has(user.id)) continue;
    const emailLower = (user.email ?? '').toLowerCase();
    if (emailLower && seenEmails.has(emailLower)) continue;

    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    if (meta.role !== 'fan') continue;

    merged.push({
      id: user.id,
      user_id: user.id,
      email: user.email ?? null,
      full_name:
        (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
        (user.email ? user.email.split('@')[0] : 'مشجع FOOT7'),
      phone: null,
      fav_club_id: typeof meta.fav_club_id === 'string' ? meta.fav_club_id : null,
      is_active: !isFanUserSuspended(user),
      last_sign_in_at: user.last_sign_in_at ?? null,
      created_at: user.created_at
    });
  }

  return merged.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}
