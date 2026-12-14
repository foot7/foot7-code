-- FOOT7 League — Fan Email + Password Auth Migration (No OTP)
-- Run in Supabase SQL Editor to enable email-based fan accounts alongside auth.users.

ALTER TABLE public.fan_profiles
  ADD COLUMN IF NOT EXISTS user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS email text UNIQUE;

ALTER TABLE public.fan_profiles
  ALTER COLUMN phone DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_fan_profiles_email ON public.fan_profiles (email);
CREATE INDEX IF NOT EXISTS idx_fan_profiles_user_id ON public.fan_profiles (user_id);
