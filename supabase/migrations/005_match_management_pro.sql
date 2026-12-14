-- FOOT7 League — Pro 7v7 Match Management Migration
-- Adds postponed status, match date, referee, MVP tracking, 7v7 half duration (25 min default), and match notes.

ALTER TABLE public.matches
  DROP CONSTRAINT IF EXISTS matches_status_check;

ALTER TABLE public.matches
  ADD CONSTRAINT matches_status_check CHECK (status IN ('live', 'upcoming', 'finished', 'postponed'));

ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS match_date text,
  ADD COLUMN IF NOT EXISTS referee_name text,
  ADD COLUMN IF NOT EXISTS mvp_player_id uuid REFERENCES public.players(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS mvp_player_name text,
  ADD COLUMN IF NOT EXISTS half_duration int NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS match_notes text;

CREATE INDEX IF NOT EXISTS idx_matches_status_round
  ON public.matches(status, round_number, created_at);
