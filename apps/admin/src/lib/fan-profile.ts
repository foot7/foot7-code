import type { User } from '@supabase/supabase-js';
import { createServiceSupabaseClient } from './supabase';

interface FanIdentity {
  id: string;
  email: string;
  full_name: string;
  fav_club_id: string | null;
}

/**
 * Persists fan profile row cleanly with automatic compatibility before/after 003_fan_email_auth.sql.
 */
export async function upsertFanProfile(
  userId: string,
  email: string,
  fullName: string,
  favClubId: string | null
): Promise<FanIdentity> {
  const service = createServiceSupabaseClient();
  const now = new Date().toISOString();

  const existingByUser = await service
    .from('fan_profiles')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle();

  if (existingByUser.data?.id) {
    const updated = await service
      .from('fan_profiles')
      .update({ email, full_name: fullName, fav_club_id: favClubId, updated_at: now })
      .eq('id', existingByUser.data.id)
      .select('id, email, full_name, fav_club_id')
      .single();
    if (!updated.error && updated.data) {
      return {
        id: updated.data.id,
        email: updated.data.email ?? email,
        full_name: updated.data.full_name,
        fav_club_id: updated.data.fav_club_id
      };
    }
  }

  const inserted = await service
    .from('fan_profiles')
    .insert({
      user_id: userId,
      email,
      full_name: fullName,
      fav_club_id: favClubId,
      updated_at: now
    })
    .select('id, email, full_name, fav_club_id')
    .single();

  if (!inserted.error && inserted.data) {
    return {
      id: inserted.data.id,
      email: inserted.data.email ?? email,
      full_name: inserted.data.full_name,
      fav_club_id: inserted.data.fav_club_id
    };
  }

  // Fallback before 003_fan_email_auth.sql runs (`phone` column holds email identifier)
  const fallback = await service
    .from('fan_profiles')
    .upsert(
      {
        full_name: fullName,
        phone: email,
        fav_club_id: favClubId,
        updated_at: now
      },
      { onConflict: 'phone' }
    )
    .select('id, full_name, fav_club_id')
    .single();

  if (!fallback.error && fallback.data) {
    return {
      id: fallback.data.id,
      email,
      full_name: fallback.data.full_name,
      fav_club_id: fallback.data.fav_club_id
    };
  }

  console.warn('[fan-profile] upsert failed:', inserted.error?.message || fallback.error?.message);
  return { id: userId, email, full_name: fullName, fav_club_id: favClubId };
}

/**
 * Resolves a Fan's profile from `fan_profiles` with fallback to Supabase Auth `user_metadata`.
 */
export async function resolveFanProfileFromUser(user: User): Promise<FanIdentity> {
  const service = createServiceSupabaseClient();
  const email = user.email ?? '';
  const meta = (user.user_metadata ?? {}) as {
    full_name?: string;
    fav_club_id?: string | null;
  };

  const byUser = await service
    .from('fan_profiles')
    .select('id, full_name, email, fav_club_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!byUser.error && byUser.data) {
    return {
      id: byUser.data.id,
      email: byUser.data.email ?? email,
      full_name: byUser.data.full_name,
      fav_club_id: byUser.data.fav_club_id
    };
  }

  if (email) {
    const byEmail = await service
      .from('fan_profiles')
      .select('id, full_name, fav_club_id')
      .eq('phone', email)
      .maybeSingle();
    if (!byEmail.error && byEmail.data) {
      return {
        id: byEmail.data.id,
        email,
        full_name: byEmail.data.full_name,
        fav_club_id: byEmail.data.fav_club_id
      };
    }
  }

  return {
    id: user.id,
    email,
    full_name: meta.full_name ?? (email ? email.split('@')[0] : 'مشجع FOOT7'),
    fav_club_id: meta.fav_club_id ?? null
  };
}
