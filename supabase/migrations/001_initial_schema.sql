-- FOOT7 League — Initial PostgreSQL Schema for High-Scale Read-Heavy Architecture
-- Supports Supabase Supavisor Transaction Pooling (port 6543) & Read Replicas

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. League Groups
CREATE TABLE IF NOT EXISTS public.league_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  teams_count_label text NOT NULL DEFAULT '6 أندية',
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. League Aggregate Stats (Singleton / Overrideable by Admin)
CREATE TABLE IF NOT EXISTS public.league_stats (
  id text PRIMARY KEY DEFAULT 'default',
  total_goals int NOT NULL DEFAULT 0,
  avg_goals numeric(5,2) NOT NULL DEFAULT 0,
  clean_sheets int NOT NULL DEFAULT 0,
  yellow_cards int NOT NULL DEFAULT 0,
  red_cards int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Clubs
CREATE TABLE IF NOT EXISTS public.clubs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  group_id uuid NOT NULL REFERENCES public.league_groups(id) ON DELETE RESTRICT,
  name_ar text NOT NULL,
  name_en text NOT NULL,
  crest_key text NOT NULL DEFAULT 'agamy',
  crest_url text,
  city text NOT NULL,
  country text NOT NULL DEFAULT 'مصر',
  founded_year int NOT NULL DEFAULT 2020,
  stadium_name text NOT NULL,
  stadium_capacity text NOT NULL DEFAULT '2,000 متفرج',
  stadium_surface text NOT NULL DEFAULT 'نجيل صناعي',
  stadium_image_url text,
  president_name text NOT NULL,
  president_role text NOT NULL DEFAULT 'رئيس النادي',
  bio text NOT NULL DEFAULT '',
  played int NOT NULL DEFAULT 0,
  won int NOT NULL DEFAULT 0,
  goal_diff text NOT NULL DEFAULT '0',
  points int NOT NULL DEFAULT 0,
  rank_order int NOT NULL DEFAULT 1,
  rank_label text NOT NULL DEFAULT 'الأول',
  rank_zone text NOT NULL DEFAULT 'qualify' CHECK (rank_zone IN ('qualify', 'playoff', 'out')),
  market_value text NOT NULL DEFAULT '$15,000',
  value_growth text NOT NULL DEFAULT '+5.0%',
  is_featured boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Club Staff / Board Members
CREATE TABLE IF NOT EXISTS public.club_staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  name text NOT NULL,
  role text NOT NULL,
  avatar_url text,
  sort_order int NOT NULL DEFAULT 0
);

-- 5. Club Achievements
CREATE TABLE IF NOT EXISTS public.club_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  title text NOT NULL,
  season_year text NOT NULL,
  accent_color text NOT NULL DEFAULT 'rgba(148,203,37,0.16)',
  icon_color text NOT NULL DEFAULT '#94CB25',
  sort_order int NOT NULL DEFAULT 0
);

-- 6. Club Media (Photo Album & Video)
CREATE TABLE IF NOT EXISTS public.club_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  media_type text NOT NULL CHECK (media_type IN ('photo', 'video')),
  media_url text NOT NULL,
  title text,
  sort_order int NOT NULL DEFAULT 0
);

-- 7. Players
CREATE TABLE IF NOT EXISTS public.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  name_ar text NOT NULL,
  position_ar text NOT NULL CHECK (position_ar IN ('حارس', 'دفاع', 'وسط', 'هجوم')),
  pos_code text NOT NULL,
  pos_title text NOT NULL,
  shirt_number int NOT NULL CHECK (shirt_number BETWEEN 1 AND 99),
  ovr_rating int NOT NULL DEFAULT 80 CHECK (ovr_rating BETWEEN 40 AND 99),
  market_value text NOT NULL DEFAULT '$5,000',
  match_rating numeric(3,1) NOT NULL DEFAULT 7.5,
  goals int NOT NULL DEFAULT 0,
  assists int NOT NULL DEFAULT 0,
  matches_played int NOT NULL DEFAULT 0,
  age text NOT NULL DEFAULT '22 سنة',
  height text NOT NULL DEFAULT '178 سم',
  country text NOT NULL DEFAULT 'مصر',
  city text NOT NULL DEFAULT 'القاهرة',
  preferred_foot text NOT NULL DEFAULT 'اليمنى',
  portrait_key text NOT NULL DEFAULT 'playerP1',
  portrait_url text,
  video_title text,
  video_url text,
  bio text NOT NULL DEFAULT '',
  skills jsonb NOT NULL DEFAULT '{"speed":80,"shooting":80,"dribbling":80,"passing":80,"fitness":80}'::jsonb,
  previous_clubs jsonb NOT NULL DEFAULT '[]'::jsonb,
  gallery_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_featured boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Matches
CREATE TABLE IF NOT EXISTS public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  group_id uuid NOT NULL REFERENCES public.league_groups(id) ON DELETE RESTRICT,
  home_club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  away_club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  match_day text NOT NULL DEFAULT 'اليوم' CHECK (match_day IN ('اليوم', 'غدا', 'الخميس', 'الجمعة')),
  status text NOT NULL DEFAULT 'upcoming' CHECK (status IN ('live', 'upcoming', 'finished')),
  kickoff_time text NOT NULL DEFAULT '20:00',
  home_score int NOT NULL DEFAULT 0,
  away_score int NOT NULL DEFAULT 0,
  current_minute text,
  stadium_name text NOT NULL,
  scorers jsonb NOT NULL DEFAULT '[]'::jsonb,
  team_stats jsonb NOT NULL DEFAULT '[]'::jsonb,
  show_on_home boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 9. News Articles
CREATE TABLE IF NOT EXISTS public.news (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  club_id uuid REFERENCES public.clubs(id) ON DELETE SET NULL,
  badge text NOT NULL DEFAULT 'أخبار الدوري',
  category text NOT NULL DEFAULT 'الدوري',
  title text NOT NULL,
  excerpt text NOT NULL,
  full_body text NOT NULL,
  tag text NOT NULL DEFAULT '#FOOT7_League',
  image_key text NOT NULL DEFAULT 'newsPitch',
  image_url text,
  views_label text NOT NULL DEFAULT '1.0 ألف',
  time_label text NOT NULL DEFAULT 'الآن',
  is_urgent boolean NOT NULL DEFAULT false,
  published_at timestamptz NOT NULL DEFAULT now()
);

-- 10. Simple Fan Profiles (No OTP required; Phone + Name + Favorite Club)
CREATE TABLE IF NOT EXISTS public.fan_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  phone text UNIQUE NOT NULL,
  fav_club_id uuid REFERENCES public.clubs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 11. Admin Users Registry
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE NOT NULL,
  role text NOT NULL DEFAULT 'admin',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Performance Indexes for Fast Cache-Refill Queries (< 10ms)
CREATE INDEX IF NOT EXISTS idx_clubs_group_rank ON public.clubs (group_id, rank_order);
CREATE INDEX IF NOT EXISTS idx_clubs_slug ON public.clubs (slug);
CREATE INDEX IF NOT EXISTS idx_club_staff_club ON public.club_staff (club_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_club_media_club ON public.club_media (club_id, media_type, sort_order);
CREATE INDEX IF NOT EXISTS idx_players_club ON public.players (club_id, is_featured DESC, ovr_rating DESC);
CREATE INDEX IF NOT EXISTS idx_players_position ON public.players (position_ar, ovr_rating DESC);
CREATE INDEX IF NOT EXISTS idx_players_leaders ON public.players (goals DESC, assists DESC);
CREATE INDEX IF NOT EXISTS idx_matches_day_status ON public.matches (match_day, status, created_at);
CREATE INDEX IF NOT EXISTS idx_matches_home_strip ON public.matches (show_on_home, status);
CREATE INDEX IF NOT EXISTS idx_news_published ON public.news (published_at DESC);
CREATE INDEX IF NOT EXISTS idx_fans_club ON public.fan_profiles (fav_club_id);
