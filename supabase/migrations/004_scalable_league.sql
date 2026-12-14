-- FOOT7 League — Scalable Single/Multi-Group Migration
-- Unlocks unlimited round labels (الجولة 1..N) and club active/withdrawn archival without losing match history.

ALTER TABLE public.matches
  DROP CONSTRAINT IF EXISTS matches_match_day_check;

ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS round_number int NOT NULL DEFAULT 1;

ALTER TABLE public.clubs
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS idx_matches_round_number
  ON public.matches(round_number, created_at);

CREATE INDEX IF NOT EXISTS idx_clubs_group_active
  ON public.clubs(group_id, is_active, rank_order);
