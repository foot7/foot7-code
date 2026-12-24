-- 010_security_rls_hardening.sql
-- Hardens Row Level Security on players & storage buckets:
-- 1) Prevents anonymous/fan REST scraping of players (including contact_phone & phone markers).
--    Public Edge snapshots continue reading via service_role (`createSnapshotReadClient()`).
-- 2) Ensures `player-videos` bucket is provisioned with strict MIME types & 25MB cap and admin-only writes.

DROP POLICY IF EXISTS "public_read_players" ON public.players;
DROP POLICY IF EXISTS "admin_read_players" ON public.players;
CREATE POLICY "admin_read_players"
  ON public.players
  FOR SELECT
  USING (public.is_admin());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'player-videos',
    'player-videos',
    true,
    26214400,
    ARRAY['video/mp4', 'video/webm', 'video/quicktime']
  )
ON CONFLICT (id) DO UPDATE
SET
  file_size_limit = LEAST(COALESCE(storage.buckets.file_size_limit, 26214400), 26214400),
  allowed_mime_types = ARRAY['video/mp4', 'video/webm', 'video/quicktime'];

DROP POLICY IF EXISTS "public_read_player_videos_bucket" ON storage.objects;
CREATE POLICY "public_read_player_videos_bucket"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'player-videos');

DROP POLICY IF EXISTS "admin_write_player_videos_bucket" ON storage.objects;
CREATE POLICY "admin_write_player_videos_bucket"
  ON storage.objects
  FOR ALL
  USING (bucket_id = 'player-videos' AND public.is_admin())
  WITH CHECK (bucket_id = 'player-videos' AND public.is_admin());
