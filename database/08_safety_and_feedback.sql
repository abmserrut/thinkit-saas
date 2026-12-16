-- 08_safety_and_feedback.sql
-- P0 safety (block/mute relations, content reports) and Feedback & Contact inbox.
-- Purely additive: safe to execute in Supabase BEFORE deploying PR #5a on Render.
-- RLS is enabled without FORCE and without public policies (all access goes via FastAPI).

BEGIN;

CREATE TABLE IF NOT EXISTS public.user_relations (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  target_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  kind text CHECK (kind IN ('block', 'mute')) NOT NULL,
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
  CHECK (actor_id <> target_id),
  UNIQUE (actor_id, target_id, kind)
);

CREATE INDEX IF NOT EXISTS user_relations_actor_kind_idx
  ON public.user_relations (actor_id, kind);

CREATE INDEX IF NOT EXISTS user_relations_target_kind_idx
  ON public.user_relations (target_id, kind);

CREATE TABLE IF NOT EXISTS public.content_reports (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  reporter_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  target_type text CHECK (target_type IN ('thought', 'neuron', 'user')) NOT NULL,
  target_id uuid NOT NULL,
  reason text CHECK (reason IN ('harassment', 'spam', 'hate', 'self_harm', 'impersonation', 'other')) NOT NULL,
  details text DEFAULT '' NOT NULL,
  status text CHECK (status IN ('open', 'reviewed', 'dismissed')) DEFAULT 'open' NOT NULL,
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS content_reports_status_created_idx
  ON public.content_reports (status, created_at DESC);

CREATE INDEX IF NOT EXISTS content_reports_reporter_created_idx
  ON public.content_reports (reporter_id, created_at DESC);

CREATE INDEX IF NOT EXISTS content_reports_target_idx
  ON public.content_reports (target_type, target_id);

CREATE TABLE IF NOT EXISTS public.feedback_messages (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  category text CHECK (category IN ('bug', 'idea', 'ux', 'privacy', 'contact', 'other')) NOT NULL,
  subject text DEFAULT '' NOT NULL,
  message text NOT NULL,
  contact_email text DEFAULT '' NOT NULL,
  page_path text DEFAULT '' NOT NULL,
  lang text CHECK (lang IN ('es', 'en')) DEFAULT 'es' NOT NULL,
  status text CHECK (status IN ('new', 'read', 'resolved')) DEFAULT 'new' NOT NULL,
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS feedback_messages_status_created_idx
  ON public.feedback_messages (status, created_at DESC);

CREATE INDEX IF NOT EXISTS feedback_messages_user_idx
  ON public.feedback_messages (user_id)
  WHERE user_id IS NOT NULL;

ALTER TABLE public.user_relations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback_messages ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  role_name text;
  table_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      FOREACH table_name IN ARRAY ARRAY[
        'user_relations',
        'content_reports',
        'feedback_messages'
      ]
      LOOP
        EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', table_name, role_name);
      END LOOP;
    END IF;
  END LOOP;
END $$;

COMMIT;
