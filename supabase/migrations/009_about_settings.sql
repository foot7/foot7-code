-- FOOT7 League — Configurable About Us / What We Do / Management WhatsApp Settings
CREATE TABLE IF NOT EXISTS public.app_settings (
  id text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read about settings" ON public.app_settings;
CREATE POLICY "Public read about settings"
  ON public.app_settings
  FOR SELECT
  TO anon, authenticated
  USING (id = 'about');
