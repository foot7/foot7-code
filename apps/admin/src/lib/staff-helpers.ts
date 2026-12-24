import { normalizeAdminRole } from './roles';
import { listAllAuthUsers, type createServiceSupabaseClient } from './supabase';
import type { StaffMember } from './types';

type AdminDbRow = {
  user_id: string;
  email: string;
  role: string;
  created_at: string;
  full_name?: string | null;
  job_title?: string | null;
  is_active?: boolean | null;
};

async function fetchAllAdminRows(
  db: ReturnType<typeof createServiceSupabaseClient>
): Promise<AdminDbRow[]> {
  const fullRes = await db
    .from('admin_users')
    .select('user_id, email, role, full_name, job_title, is_active, created_at')
    .order('created_at', { ascending: true });

  if (!fullRes.error && fullRes.data) {
    return fullRes.data as AdminDbRow[];
  }

  const baseRes = await db
    .from('admin_users')
    .select('user_id, email, role, created_at')
    .order('created_at', { ascending: true });

  return (baseRes.data ?? []) as AdminDbRow[];
}

export async function listMergedStaffMembers(
  db: ReturnType<typeof createServiceSupabaseClient>
): Promise<StaffMember[]> {
  const [rows, authUsers] = await Promise.all([
    fetchAllAdminRows(db),
    listAllAuthUsers(db)
  ]);

  const authById = new Map(authUsers.map((u) => [u.id, u]));

  return rows.map((r) => {
    const authUser = authById.get(r.user_id);
    const meta = (authUser?.user_metadata ?? {}) as Record<string, unknown>;
    const bannedUntil = (authUser as { banned_until?: string | null } | undefined)?.banned_until;
    const isBanned = Boolean(bannedUntil && Date.parse(bannedUntil) > Date.now());
    const metaActive = meta.staff_active !== false;
    const isActive = (r.is_active ?? true) && metaActive && !isBanned;

    return {
      user_id: r.user_id,
      email: r.email,
      role: normalizeAdminRole(r.role),
      full_name:
        (r.full_name && r.full_name.trim()) ||
        (typeof meta.full_name === 'string' ? meta.full_name.trim() : '') ||
        r.email.split('@')[0],
      job_title:
        (r.job_title && r.job_title.trim()) ||
        (typeof meta.job_title === 'string' ? meta.job_title.trim() : '') ||
        '',
      is_active: isActive,
      created_at: r.created_at,
      last_sign_in_at: authUser?.last_sign_in_at ?? null
    };
  });
}
