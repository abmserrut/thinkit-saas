export const ROLE_TAG_PRESETS = [
  { value: 'Thinker', es: 'Thinker', en: 'Thinker' },
  { value: 'Mente Curiosa', es: 'Mente Curiosa', en: 'Curious Mind' },
  { value: 'Mirada Serena', es: 'Mirada Serena', en: 'Calm Observer' },
  { value: 'Chispa Creativa', es: 'Chispa Creativa', en: 'Creative Spark' },
  { value: 'Chispa Filosófica', es: 'Chispa Filosófica', en: 'Philosophical Spark' },
  { value: 'Mente & Emociones', es: 'Mente & Emociones', en: 'Mind & Emotions' },
  { value: 'Pacificador Cotidiano', es: 'Pacificador Cotidiano', en: 'Everyday Peacemaker' },
  { value: 'Experimentador', es: 'Experimentador', en: 'Experimenter' },
];

const EXTRA: Record<string, { es: string; en: string }> = {
  'Observadora Cotidiana': { es: 'Observadora Cotidiana', en: 'Everyday Observer' },
  'Anónimo': { es: 'Anónimo', en: 'Anonymous' },
};

export function getRoleTagLabel(roleTag: string | undefined, lang: 'es' | 'en'): string {
  const key = (roleTag || 'Thinker').trim();
  const preset = ROLE_TAG_PRESETS.find((r) => r.value === key);
  if (preset) return lang === 'en' ? preset.en : preset.es;
  if (EXTRA[key]) return lang === 'en' ? EXTRA[key].en : EXTRA[key].es;
  return key || 'Thinker';
}
