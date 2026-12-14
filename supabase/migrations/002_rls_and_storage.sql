-- FOOT7 League — Row Level Security (RLS), Admin Guard & Storage Buckets
-- Enforces Read-Only Public Access & Admin-Only Mutations

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users WHERE user_id = auth.uid()
  );
$$;

-- Enable RLS across all tables
ALTER TABLE public.league_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.league_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fan_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Public Read Policies for League Content
DO $$
DECLARE
  tbl text;
  public_tables text[] := ARRAY[
    'league_groups',
    'league_stats',
    'clubs',
    'club_staff',
    'club_achievements',
    'club_media',
    'players',
    'matches',
    'news'
  ];
BEGIN
  FOREACH tbl IN ARRAY public_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS "public_read_%s" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "public_read_%s" ON public.%I FOR SELECT USING (true);', tbl, tbl);

    EXECUTE format('DROP POLICY IF EXISTS "admin_write_%s" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "admin_write_%s" ON public.%I FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());', tbl, tbl);
  END LOOP;
END $$;

-- Fan Profiles: Never expose all phone numbers publicly; Admins manage/view, Server RPC/Service Role upserts
DROP POLICY IF EXISTS "admin_read_fans" ON public.fan_profiles;
CREATE POLICY "admin_read_fans" ON public.fan_profiles
  FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "admin_manage_fans" ON public.fan_profiles;
CREATE POLICY "admin_manage_fans" ON public.fan_profiles
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Admin Users: Only readable by admins themselves
DROP POLICY IF EXISTS "admin_read_self" ON public.admin_users;
CREATE POLICY "admin_read_self" ON public.admin_users
  FOR SELECT USING (auth.uid() = user_id);

-- Public Storage Buckets for Media Offloading via CDN (WebP + Immutable Cache)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('club-crests', 'club-crests', true, 2097152, ARRAY['image/webp', 'image/png', 'image/jpeg', 'image/svg+xml']),
  ('player-portraits', 'player-portraits', true, 3145728, ARRAY['image/webp', 'image/png', 'image/jpeg']),
  ('club-media', 'club-media', true, 10485760, ARRAY['image/webp', 'image/png', 'image/jpeg', 'video/mp4']),
  ('news-images', 'news-images', true, 5242880, ARRAY['image/webp', 'image/png', 'image/jpeg'])
ON CONFLICT (id) DO NOTHING;

-- Storage Policies (Public Read, Admin Write)
DROP POLICY IF EXISTS "public_read_media_buckets" ON storage.objects;
CREATE POLICY "public_read_media_buckets" ON storage.objects
  FOR SELECT USING (bucket_id IN ('club-crests', 'player-portraits', 'club-media', 'news-images'));

DROP POLICY IF EXISTS "admin_write_media_buckets" ON storage.objects;
CREATE POLICY "admin_write_media_buckets" ON storage.objects
  FOR ALL USING (
    bucket_id IN ('club-crests', 'player-portraits', 'club-media', 'news-images')
    AND public.is_admin()
  )
  WITH CHECK (
    bucket_id IN ('club-crests', 'player-portraits', 'club-media', 'news-images')
    AND public.is_admin()
  );
