import type { Lang } from '../i18n/I18nContext';

const ENGLISH_MONTHS: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const LEADING_AI_LENS_TITLE_RE =
  /^\s*(?:[*_#>-]+\s*)*(?:(?:[\p{Extended_Pictographic}\u2600-\u27BF]|\uFE0F|\u200D)+\s*)*(?:[*_]+\s*)?(?:chispa de perspectiva|perspective spark|frase s[ií]ntesis|synthesis quote|pregunta abierta|pregunta colectiva|open question|contraste cr[ií]tico|critical contrast|paso realista|plan de acci[oó]n ia|realistic move|grounded step|ai action plan)\s*(?:[*_]+)?\s*[:：—-]\s*(?:[*_]+\s*)?/iu;

export function getLocale(lang: Lang): string {
  return lang === 'en' ? 'en-US' : 'es-PA';
}

export function pluralize(count: number, singular: string, plural: string): string {
  return Math.abs(count) === 1 ? singular : plural;
}

export interface RelativeDateLabels {
  justNow: string;
  minAgoPrefix: string;
  minAgoSuffix: string;
  hourAgoPrefix: string;
  hourAgoSuffix: string;
}

export function formatRelativeOrLocalDate(
  iso: string,
  lang: Lang,
  labels: RelativeDateLabels,
  nowMs = Date.now(),
  timeZone?: string,
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffMin = Math.floor((nowMs - date.getTime()) / 60000);
  if (diffMin < 1) return labels.justNow;
  if (diffMin < 60) return `${labels.minAgoPrefix}${diffMin}${labels.minAgoSuffix}`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${labels.hourAgoPrefix}${diffH}${labels.hourAgoSuffix}`;
  const sameYear = date.getUTCFullYear() === new Date(nowMs).getUTCFullYear();
  return new Intl.DateTimeFormat(getLocale(lang), {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

export function formatLocalDate(value: string, lang: Lang, timeZone?: string): string {
  const trimmed = value.trim();
  if (!trimmed) return value;
  let date: Date;
  const legacy = /^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})$/.exec(trimmed);
  if (legacy) {
    const monthIdx = ENGLISH_MONTHS[legacy[2].toLowerCase()];
    if (monthIdx === undefined) return value;
    date = new Date(Date.UTC(Number(legacy[3]), monthIdx, Number(legacy[1]), 12, 0, 0));
  } else {
    date = new Date(trimmed);
  }
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(getLocale(lang), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

export function formatJoinedDate(value: string | undefined, lang: Lang, timeZone?: string): string {
  const trimmed = (value || '').trim();
  if (!trimmed || /^\d{4}$/.test(trimmed)) return trimmed || '2026';
  let date: Date;
  const legacy = /^([A-Za-z]+)\s+(\d{4})$/.exec(trimmed);
  if (legacy) {
    const monthIdx = ENGLISH_MONTHS[legacy[1].toLowerCase()];
    if (monthIdx === undefined) return trimmed;
    date = new Date(Date.UTC(Number(legacy[2]), monthIdx, 15, 12, 0, 0));
  } else {
    date = new Date(trimmed);
  }
  if (Number.isNaN(date.getTime())) return trimmed;
  return new Intl.DateTimeFormat(getLocale(lang), {
    month: 'long',
    year: 'numeric',
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

export function stripLeadingAiLensTitle(text: string): string {
  const cleaned = text.trim();
  if (!cleaned) return '';
  const stripped = cleaned.replace(LEADING_AI_LENS_TITLE_RE, '').trimStart();
  return stripped || cleaned;
}
