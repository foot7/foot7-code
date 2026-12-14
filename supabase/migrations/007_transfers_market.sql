-- 007_transfers_market.sql
-- Support two distinct player categories:
--   1. Club roster players (club_id IS NOT NULL, is_free_agent = false) -> shown inside Club pages
--   2. Free-agent / subscribed marketing players (club_id IS NULL, is_free_agent = true) -> shown in Transfers Market ("الانتقالات")

ALTER TABLE public.players
  ALTER COLUMN club_id DROP NOT NULL;

ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS is_free_agent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS contact_phone text;

CREATE INDEX IF NOT EXISTS idx_players_free_agent_rating
  ON public.players (is_free_agent, match_rating DESC, goals DESC)
  WHERE is_free_agent = true;

-- Migrate any fallback system pool players into true NULL club_id free agents
UPDATE public.players p
SET
  club_id = NULL,
  is_free_agent = true
FROM public.clubs c
WHERE p.club_id = c.id
  AND c.slug = '__free_agent_market__';

-- Ensure any existing rows with club_id IS NULL are flagged as free agents
UPDATE public.players
SET is_free_agent = true
WHERE club_id IS NULL
  AND is_free_agent = false;
