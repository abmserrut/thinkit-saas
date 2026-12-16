-- 07_rls_and_indexes.sql
-- P0 hardening: Row Level Security and query indexes.
--
-- FastAPI connects through DATABASE_URL using the `postgres` role, which has
-- BYPASSRLS in Supabase. Enabling RLS without policies therefore blocks all
-- direct access through PostgREST (`anon` / `authenticated`) while keeping the
-- backend fully operational.
--
-- We intentionally do NOT use FORCE ROW LEVEL SECURITY: that would also block
-- the table owner on a plain PostgreSQL instance without BYPASSRLS.
--
-- No CREATE POLICY statements are defined: public PostgREST access stays
-- denied by default.
--
-- Safe to re-run on both Supabase and plain PostgreSQL installations (the role
-- revokes are guarded by pg_roles checks).

BEGIN;

-- Enable Row Level Security on all application tables (no FORCE).
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.thoughts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_reflections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.idea_dataset ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sparks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bounces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.neurons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.neuron_sparks ENABLE ROW LEVEL SECURITY;

-- Revoke direct table privileges from Supabase API roles when those roles exist.
DO $$
DECLARE
  role_name text;
  table_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      FOREACH table_name IN ARRAY ARRAY[
        'profiles',
        'thoughts',
        'daily_reflections',
        'idea_dataset',
        'sparks',
        'bounces',
        'neurons',
        'follows',
        'direct_messages',
        'neuron_sparks'
      ]
      LOOP
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', table_name, role_name);
      END LOOP;
    END IF;
  END LOOP;
END $$;

-- Indexes for backend query patterns.
CREATE INDEX IF NOT EXISTS profiles_is_demo_created_idx
  ON public.profiles (is_demo, created_at DESC);

CREATE INDEX IF NOT EXISTS thoughts_user_created_idx
  ON public.thoughts (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS thoughts_feed_idx
  ON public.thoughts (is_private, is_archived, is_zero_rollo, created_at DESC);

CREATE INDEX IF NOT EXISTS daily_reflections_user_created_idx
  ON public.daily_reflections (user_id, created_at DESC);

-- Intentionally non-unique: existing Supabase data may contain duplicate titles.
CREATE INDEX IF NOT EXISTS idea_dataset_title_idx
  ON public.idea_dataset (title);

CREATE INDEX IF NOT EXISTS sparks_thought_created_idx
  ON public.sparks (thought_id, created_at DESC);

CREATE INDEX IF NOT EXISTS bounces_thought_idx
  ON public.bounces (thought_id);

CREATE INDEX IF NOT EXISTS bounces_user_created_idx
  ON public.bounces (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS neurons_thought_created_idx
  ON public.neurons (thought_id, created_at ASC);

CREATE INDEX IF NOT EXISTS neurons_user_idx
  ON public.neurons (user_id);

CREATE INDEX IF NOT EXISTS follows_following_idx
  ON public.follows (following_id);

CREATE INDEX IF NOT EXISTS dm_receiver_created_idx
  ON public.direct_messages (receiver_id, created_at DESC);

CREATE INDEX IF NOT EXISTS dm_receiver_unread_idx
  ON public.direct_messages (receiver_id, is_read)
  WHERE is_read = false;

CREATE INDEX IF NOT EXISTS dm_shared_thought_idx
  ON public.direct_messages (shared_thought_id)
  WHERE shared_thought_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS neuron_sparks_neuron_idx
  ON public.neuron_sparks (neuron_id);

COMMIT;
