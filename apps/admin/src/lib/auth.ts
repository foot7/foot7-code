import {
  normalizeAdminRole,
  type AdminRole
} from './roles';
import {
  createAdminSsrClient,
  createServiceSupabaseClient,
  hasServiceSupabaseEnv,
  hasSupabaseEnv
} from './supabase';

export type { AdminRole };

export interface AdminSession {
  userId: string;
  email: string;
  role: AdminRole;
  fullName: string;
  jobTitle: string;
}

function isUserSuspended(user: {
  banned_until?: string | null;
  user_metadata?: Record<string, unknown>;
}, dbActive?: boolean | null): boolean {
  if (dbActive === false) return true;
  if (user.user_metadata?.staff_active === false) return true;
  if (user.banned_until) {
    const bannedMs = Date.parse(user.banned_until);
    if (Number.isFinite(bannedMs) && bannedMs > Date.now()) return true;
  }
  return false;
}

export async function fetchAdminRecordByUserId(
  service: ReturnType<typeof createServiceSupabaseClient>,
  userId: string
): Promise<{
  user_id: string;
  email: string;
  role: string;
  full_name?: string;
  job_title?: string;
  is_active?: boolean;
} | null> {
  const fullRes = await service
    .from('admin_users')
    .select('user_id, email, role, full_name, job_title, is_active')
    .eq('user_id', userId)
    .maybeSingle();

  if (!fullRes.error) {
    return fullRes.data;
  }

  const fallbackRes = await service
    .from('admin_users')
    .select('user_id, email, role')
    .eq('user_id', userId)
    .maybeSingle();

  return fallbackRes.data ?? null;
}

export async function getAdminSession(): Promise<AdminSession | null> {
  if (!hasSupabaseEnv() || !hasServiceSupabaseEnv()) return null;
  const ssr = await createAdminSsrClient();
  const { data: userData, error } = await ssr.auth.getUser();
  if (error || !userData.user) return null;

  const service = createServiceSupabaseClient();
  const adminRow = await fetchAdminRecordByUserId(service, userData.user.id);
  if (!adminRow) return null;

  const meta = (userData.user.user_metadata ?? {}) as Record<string, unknown>;
  if (isUserSuspended({ banned_until: (userData.user as { banned_until?: string }).banned_until, user_metadata: meta }, adminRow.is_active)) {
    return null;
  }

  const fullName =
    (adminRow.full_name && adminRow.full_name.trim()) ||
    (typeof meta.full_name === 'string' ? meta.full_name.trim() : '') ||
    adminRow.email.split('@')[0];
  const jobTitle =
    (adminRow.job_title && adminRow.job_title.trim()) ||
    (typeof meta.job_title === 'string' ? meta.job_title.trim() : '') ||
    '';

  return {
    userId: adminRow.user_id,
    email: adminRow.email,
    role: normalizeAdminRole(adminRow.role),
    fullName,
    jobTitle
  };
}
