-- 1. Portada en perfiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS cover_url text DEFAULT '';

-- 2. Archivo de publicaciones
ALTER TABLE public.thoughts
  ADD COLUMN IF NOT EXISTS is_archived boolean DEFAULT false;

-- 3. Mensajes privados / Inbox entre thinkers
CREATE TABLE IF NOT EXISTS public.direct_messages (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  sender_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  receiver_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  content text DEFAULT '',
  shared_thought_id uuid REFERENCES public.thoughts(id) ON DELETE SET NULL,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS dm_participants_idx
  ON public.direct_messages (sender_id, receiver_id, created_at DESC);

-- 4. Ampliar Banco Think it (+18 ideas ES + EN para rotación dinámica)
INSERT INTO public.idea_dataset (title, source, concept, category)
SELECT v.title, v.source, v.concept, v.category
FROM (VALUES
  ('El mito de la bandeja de entrada en cero', 'Banco Think it • Productividad Suave', 'Responder todo al instante no te hace más profesional; solo convierte tu día en la agenda de los demás.', 'Productividad Suave'),
  ('Micro-pasos contra el perfeccionismo', 'Banco Think it • Creatividad', 'La primera versión no existe para ganar un premio, existe para sacarte del bloqueo mental.', 'Creatividad'),
  ('Compararte con el capítulo 20 de otro', 'Banco Think it • Bienestar Real', 'Estás comparando tu primer borrador detrás de cámaras con la versión editada de alguien que lleva años.', 'Vida Cotidiana'),
  ('Escuchar sin preparar tu respuesta', 'Banco Think it • Relaciones Humanas', 'Cuando escuchas solo para contestar, te pierdes lo que la otra persona realmente está pidiendo.', 'Relaciones'),
  ('Decidir con el 70% de información', 'Banco Think it • Toma de Decisiones', 'Esperar el 100% de certeza suele ser miedo disfrazado de análisis responsable.', 'Decisiones'),
  ('Tu atención es tu recurso más caro', 'Banco Think it • Vida Cotidiana', 'Lo que ocupa tu mente al despertar termina diseñando el tono de toda tu semana.', 'Vida Cotidiana'),
  ('La incomodidad como señal de avance', 'Banco Think it • Creatividad', 'Sentirte torpe al empezar algo nuevo es el precio normal de entrada antes de ganar fluidez.', 'Creatividad'),
  ('Límites amables sin dar discursos', 'Banco Think it • Relaciones Humanas', 'Un "hoy no puedo ayudarte con eso, pero mañana lo vemos" amable vale más que diez excusas.', 'Relaciones'),
  ('El valor del aburrimiento creativo', 'Banco Think it • Bienestar Real', 'Sin minutos de silencio sin pantallas, tu cerebro nunca tiene espacio para unir ideas sueltas.', 'Bienestar'),
  ('Iterar en público sin miedo', 'Banco Think it • Creatividad', 'Nadie recuerda tus primeros tropiezos tanto como tú; la gente solo nota que seguiste construyendo.', 'Creatividad'),
  ('Rest is fuel, not a reward', 'Think it Bank • Wellbeing', 'Resting is not a prize for finishing every task; it is the fuel that keeps your mind clear.', 'Bienestar'),
  ('Done beats perfect in real life', 'Think it Bank • Creativity', 'An imperfect draft shipped today teaches you ten times more than a flawless idea kept in your head.', 'Creatividad'),
  ('Too many choices create paralysis', 'Think it Bank • Decisions', 'Having twenty open options feels like freedom, yet picking one good-enough path creates real momentum.', 'Decisiones'),
  ('Protect your focus blocks', 'Think it Bank • Gentle Productivity', 'Not every urgent ping deserves immediate access to your deepest thinking hours.', 'Productividad Suave'),
  ('Boundaries build healthier teams', 'Think it Bank • Relationships', 'Saying no kindly protects both your energy and the honesty of your commitments.', 'Relaciones'),
  ('Imposter feeling means growth', 'Think it Bank • Creativity', 'Feeling out of place often just means you entered a room where you have something new to learn.', 'Creatividad'),
  ('Separate facts from assumptions', 'Think it Bank • Clarity', 'Write down what actually happened versus the story your anxious mind invented around it.', 'Vida Cotidiana'),
  ('Ask better questions first', 'Think it Bank • Decisions', 'Two minutes asking what problem actually matters saves hours of solving the wrong thing.', 'Decisiones')
) AS v(title, source, concept, category)
WHERE NOT EXISTS (
  SELECT 1 FROM public.idea_dataset e WHERE e.title = v.title
);