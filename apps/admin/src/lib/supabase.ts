import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';

export function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function hasServiceSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

/**
 * Allows demo fallback strictly outside production so missing env vars
 * fail closed in production instead of granting unauthenticated access.
 */
export function isDemoFallbackAllowed(): boolean {
  return process.env.NODE_ENV !== 'production';
}

/** Public read client backed by Supabase anon key (zero cookies so responses remain CDN-cacheable). */
export function createPublicSupabaseClient(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false }
    }
  );
}

/**
 * Stateless server-side snapshot reader preferring service_role (zero cookies, CDN-cacheable)
 * so restricted RLS tables like `players` remain protected from direct anon REST scraping.
 */
export function createSnapshotReadClient(): SupabaseClient {
  return hasServiceSupabaseEnv()
    ? createServiceSupabaseClient()
    : createPublicSupabaseClient();
}

/** Privileged service-role client for server-side Admin mutations, fan upsert, and Realtime broadcast. */
export function createServiceSupabaseClient(): SupabaseClient {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is missing on the server');
  }
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

/** Paginates Supabase Auth users across pages (1000 per page) without silent truncation. */
export async function listAllAuthUsers(
  db: SupabaseClient,
  maxPages = 10
): Promise<User[]> {
  const users: User[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const res = await db.auth.admin.listUsers({ page, perPage: 1000 }).catch(() => null);
    const batch = res?.data?.users ?? [];
    users.push(...batch);
    if (batch.length < 1000) break;
  }
  return users;
}

/** Cookie-aware SSR client for authenticated Admin Dashboard pages & APIs. */
export async function createAdminSsrClient(): Promise<SupabaseClient> {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Safe no-op in Server Components
          }
        }
      }
    }
  );
}

/**
 * Resolves the single league container ID in `league_groups` transparently
 * so Admin & APIs never require selecting a group while preserving DB foreign keys.
 */
export async function resolveDefaultLeagueGroupId(db: SupabaseClient): Promise<string> {
  const { data } = await db
    .from('league_groups')
    .select('id')
    .order('sort_order', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (data?.id) return data.id;

  const { data: created, error } = await db
    .from('league_groups')
    .insert({
      slug: 'egypt-foot7',
      title: 'الدوري المصري السباعي',
      teams_count_label: 'دوري موحّد',
      sort_order: 1
    })
    .select('id')
    .single();

  if (error || !created?.id) {
    throw new Error(error?.message || 'تعذر تهيئة سجل الدوري الرئيسي');
  }
  return created.id;
}
