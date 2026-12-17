-- 10_video_media_assets.sql
-- P1 native short-video uploads backed by Supabase Storage.
-- Purely additive: safe to execute in Supabase BEFORE deploying PR #13a on Render.
-- Video thoughts are public-only; private thoughts cannot carry a video.
-- RLS is enabled without FORCE and without public policies (all access goes via FastAPI).
-- This migration intentionally does NOT touch storage.buckets so plain pgvector CI stays clean.

BEGIN;

ALTER TABLE public.thoughts
  ADD COLUMN IF NOT EXISTS video_url text,
  ADD COLUMN IF NOT EXISTS video_poster_url text,
  ADD COLUMN IF NOT EXISTS video_duration_sec integer
    CHECK (video_duration_sec IS NULL OR (video_duration_sec >= 0 AND video_duration_sec <= 600));

CREATE TABLE IF NOT EXISTS public.media_assets (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  thought_id uuid REFERENCES public.thoughts(id) ON DELETE SET NULL,
  kind text CHECK (kind IN ('video')) NOT NULL DEFAULT 'video',
  provider text CHECK (provider IN ('supabase', 'r2')) NOT NULL,
  bucket text NOT NULL,
  object_key text UNIQUE NOT NULL,
  poster_key text,
  mime_type text CHECK (mime_type IN ('video/mp4', 'video/webm')) NOT NULL,
  size_bytes bigint CHECK (size_bytes > 0) NOT NULL,
  duration_sec integer CHECK (duration_sec IS NULL OR duration_sec >= 0),
  public_url text NOT NULL,
  poster_url text,
  status text CHECK (status IN ('pending', 'ready', 'attached', 'deleted')) NOT NULL DEFAULT 'pending',
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS media_assets_user_status_idx
  ON public.media_assets (user_id, status);

CREATE INDEX IF NOT EXISTS media_assets_thought_id_idx
  ON public.media_assets (thought_id)
  WHERE thought_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS media_assets_cleanup_idx
  ON public.media_assets (status, created_at)
  WHERE status IN ('pending', 'ready');

ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.media_assets FROM %I', role_name);
    END IF;
  END LOOP;
END $$;

COMMIT;
