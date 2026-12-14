import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

const hasValidRealtimeEnv =
  Boolean(SUPABASE_URL && /^https:\/\/.+/.test(SUPABASE_URL) && !SUPABASE_URL.includes('YOUR_PROJECT_REF')) &&
  Boolean(SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.includes('YOUR_'));

/**
 * Used exclusively by Mobile to subscribe to lightweight Realtime Broadcast channels
 * (`foot7:live-matches`) without hitting PostgreSQL WAL/RLS per subscriber at 100K+ RPM.
 */
export const mobileRealtimeClient = hasValidRealtimeEnv
  ? createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false }
    })
  : null;
