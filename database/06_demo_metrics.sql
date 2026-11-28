ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS demo_followers_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS demo_following_count integer NOT NULL DEFAULT 0;
ALTER TABLE public.thoughts
  ADD COLUMN IF NOT EXISTS demo_sparks_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS demo_bounces_count integer NOT NULL DEFAULT 0;
