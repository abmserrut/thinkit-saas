const NON_CRISIS_PATTERNS: RegExp[] = [
  /\b(?:me )?muero de (?:la )?risa\b/,
  /\bme muero de hambre\b/,
  /\bme muero de sueno\b/,
  /\bcortarme (?:el pelo|el cabello|las unas|el flequillo)\b/,
  /\bkilling it\b/,
  /\bdead tired\b/,
  /\bdying of laughter\b/,
  /\bdying to see\b/,
  /\b(?:dont|do not|not) want to die\b/,
];

const CRISIS_PATTERNS: RegExp[] = [
  // Spanish self-harm and suicide crisis phrases
  /\bsuicid\w*/,
  /\bquitarme la vida\b/,
  /\bacabar con mi vida\b/,
  /\bno quiero vivir\b/,
  /\bno quiero seguir viviendo\b/,
  /\bmatarme\b/,
  /\bhacerme dano\b/,
  /\bcortarme\b/,
  /\bquiero morir(?:me)?\b/,
  // English self-harm and suicide crisis phrases
  /\bkill(?:ing)? myself\b/,
  /\bend(?:ing)? my life\b/,
  /\bwant to die\b/,
  /\b(?:dont|do not) want to live\b/,
  /\bhurt(?:ing)? myself\b/,
  /\bself[-\s]?harm\w*/,
];

function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’‘`´]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function shouldShowSupportNotice(text: string): boolean {
  if (!text || !text.trim()) return false;

  const normalized = normalizeText(text);
  const withoutIdioms = NON_CRISIS_PATTERNS.reduce(
    (current, pattern) => current.replace(pattern, ' '),
    normalized,
  );

  return CRISIS_PATTERNS.some((pattern) => pattern.test(withoutIdioms));
}
