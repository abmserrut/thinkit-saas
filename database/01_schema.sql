CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Perfiles y credenciales reales (Auth JWT + bcrypt)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  email text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  username text UNIQUE NOT NULL,
  full_name text NOT NULL,
  avatar_url text DEFAULT '',
  bio text DEFAULT 'Un thinker curioso explorando ideas.',
  role_tag text DEFAULT 'Thinker',
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Pensamientos, cruces, imagen adjunta opcional y vector 384d para RAG
CREATE TABLE IF NOT EXISTS public.thoughts (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  original_thought text NOT NULL,
  mood_tag text DEFAULT '💡 Eureka',
  cross_type text CHECK (cross_type IN ('none', 'dataset', 'thinker', 'my-past')) DEFAULT 'none',
  cross_source text,
  cross_quote text,
  transformed_output text,
  output_format text CHECK (output_format IN ('insight', 'action', 'quote', 'question')) DEFAULT 'insight',
  image_url text,
  is_zero_rollo boolean DEFAULT false,
  is_anonymous boolean DEFAULT false,
  is_private boolean DEFAULT false,
  embedding vector(384),
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS thoughts_vector_idx
ON public.thoughts USING hnsw (embedding vector_cosine_ops);

-- Diario privado (Daily Think)
CREATE TABLE IF NOT EXISTS public.daily_reflections (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  mood text NOT NULL,
  energy_level int CHECK (energy_level BETWEEN 1 AND 10) NOT NULL,
  thought_note text NOT NULL,
  closing_reflection text,
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Banco Think it (para mostrar en compositor y cruce semántico RAG)
CREATE TABLE IF NOT EXISTS public.idea_dataset (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL,
  source text NOT NULL,
  concept text NOT NULL,
  category text NOT NULL,
  embedding vector(384),
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idea_dataset_vector_idx
ON public.idea_dataset USING hnsw (embedding vector_cosine_ops);

-- Chispas (Likes), Rebotes (Bounces), Neuronas (Comentarios) y Follows
CREATE TABLE IF NOT EXISTS public.sparks (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  thought_id uuid REFERENCES public.thoughts(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(user_id, thought_id)
);

CREATE TABLE IF NOT EXISTS public.bounces (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  thought_id uuid REFERENCES public.thoughts(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(user_id, thought_id)
);

CREATE TABLE IF NOT EXISTS public.neurons (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  thought_id uuid REFERENCES public.thoughts(id) ON DELETE CASCADE NOT NULL,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  content text NOT NULL,
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.follows (
  follower_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  following_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
  PRIMARY KEY (follower_id, following_id)
);