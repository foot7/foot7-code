-- 011_grant_api_roles.sql
-- Ensures PostgreSQL schema, table, sequence, and helper function grants
-- are present for Supabase API roles (`service_role`, `authenticated`, `anon`)
-- while relying on RLS policies (002/006/009/010) for authorization.

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL ROUTINES IN SCHEMA public TO service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL PRIVILEGES ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL PRIVILEGES ON SEQUENCES TO service_role;

GRANT SELECT ON
  public.league_groups,
  public.league_stats,
  public.clubs,
  public.club_staff,
  public.club_achievements,
  public.club_media,
  public.matches,
  public.news,
  public.app_settings
  TO anon, authenticated;

GRANT SELECT ON
  public.admin_users,
  public.fan_profiles,
  public.players
  TO authenticated;

GRANT INSERT, UPDATE, DELETE ON
  public.league_groups,
  public.league_stats,
  public.clubs,
  public.club_staff,
  public.club_achievements,
  public.club_media,
  public.players,
  public.matches,
  public.news,
  public.fan_profiles,
  public.app_settings
  TO authenticated;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

DO $$
BEGIN
  IF to_regprocedure('public.is_admin()') IS NOT NULL THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role';
  END IF;
  IF to_regprocedure('public.is_super_admin()') IS NOT NULL THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.is_super_admin() TO anon, authenticated, service_role';
  END IF;
END $$;
