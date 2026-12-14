import {
  createAdminSsrClient,
  createServiceSupabaseClient,
  hasServiceSupabaseEnv,
  hasSupabaseEnv
} from './supabase';

export interface AdminSession {
  userId: string;
  email: string;
}

export async function getAdminSession(): Promise<AdminSession | null> {
  if (!hasSupabaseEnv() || !hasServiceSupabaseEnv()) return null;
  const ssr = await createAdminSsrClient();
  const { data: userData, error } = await ssr.auth.getUser();
  if (error || !userData.user) return null;

  const service = createServiceSupabaseClient();
  const { data: adminRow } = await service
    .from('admin_users')
    .select('user_id, email')
    .eq('user_id', userData.user.id)
    .maybeSingle();

  if (!adminRow) return null;
  return { userId: adminRow.user_id, email: adminRow.email };
}
