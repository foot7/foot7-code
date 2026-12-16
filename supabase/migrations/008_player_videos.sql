-- 008_player_videos.sql
-- Adds multi-video highlights array on players while preserving legacy video_url / video_title columns.

ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS videos jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Backfill existing single video_url entries into the structured videos array
UPDATE public.players
SET videos = jsonb_build_array(
  jsonb_build_object(
    'id', 'v-' || replace(id::text, '-', ''),
    'title', COALESCE(NULLIF(trim(video_title), ''), 'فيديو مهارات وأهداف'),
    'url', trim(video_url)
  )
)
WHERE video_url IS NOT NULL
  AND trim(video_url) <> ''
  AND (videos IS NULL OR jsonb_array_length(videos) = 0);
