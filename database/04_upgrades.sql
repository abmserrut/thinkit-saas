-- 1. Chispas (likes) dentro de Neuronas / Comentarios
CREATE TABLE IF NOT EXISTS public.neuron_sparks (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  neuron_id uuid REFERENCES public.neurons(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(user_id, neuron_id)
);

-- 2. Ampliar output_format para incluir 'contrast' (Contraste Crítico / Abogado del Diablo)
DO $$
DECLARE
  c_name text;
BEGIN
  SELECT conname INTO c_name
  FROM pg_constraint
  WHERE conrelid = 'public.thoughts'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) LIKE '%output_format%';
  IF c_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.thoughts DROP CONSTRAINT %I', c_name);
  END IF;
END $$;

ALTER TABLE public.thoughts
  ADD CONSTRAINT thoughts_output_format_check
  CHECK (output_format IN ('insight', 'action', 'quote', 'question', 'contrast'));