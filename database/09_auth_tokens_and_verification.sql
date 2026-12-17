-- 09_auth_tokens_and_verification.sql
-- P0 account recovery and email verification (one-time SHA-256 hashed tokens).
-- Purely additive: safe to execute in Supabase BEFORE deploying PR #6a on Render.
-- Existing profiles default to email_verified = true so no current user is locked out.
-- RLS is enabled without FORCE and without public policies (all access goes via FastAPI).

BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.auth_tokens (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  purpose text CHECK (purpose IN ('verify_email', 'password_reset')) NOT NULL,
  token_hash text UNIQUE NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS auth_tokens_user_purpose_idx
  ON public.auth_tokens (user_id, purpose)
  WHERE used_at IS NULL;

CREATE INDEX IF NOT EXISTS auth_tokens_expires_at_idx
  ON public.auth_tokens (expires_at);

ALTER TABLE public.auth_tokens ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.auth_tokens FROM %I', role_name);
    END IF;
  END LOOP;
END $$;

COMMIT;
