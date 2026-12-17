import { describe, expect, it } from 'vitest';
import {
  formatJoinedDate,
  formatLocalDate,
  formatRelativeOrLocalDate,
  getLocale,
  pluralize,
  stripLeadingAiLensTitle,
} from './formatters';

const ES_LABELS = {
  justNow: 'Ahora mismo',
  minAgoPrefix: 'Hace ',
  minAgoSuffix: ' min',
  hourAgoPrefix: 'Hace ',
  hourAgoSuffix: ' h',
};

describe('formatters', () => {
  it('maps app language to expected locale', () => {
    expect(getLocale('es')).toBe('es-PA');
    expect(getLocale('en')).toBe('en-US');
  });

  it('pluralizes singular only for count 1', () => {
    expect(pluralize(0, 'Chispa', 'Chispas')).toBe('Chispas');
    expect(pluralize(1, 'Chispa', 'Chispas')).toBe('Chispa');
    expect(pluralize(2, 'Chispa', 'Chispas')).toBe('Chispas');
    expect(pluralize(1, 'Spark', 'Sparks')).toBe('Spark');
  });

  it('converts ISO timestamps to local timezone (Panama UTC-5)', () => {
    expect(formatLocalDate('2026-12-16T02:15:00+00:00', 'es', 'America/Panama')).toMatch(/15.*dic.*2026/i);
    expect(formatLocalDate('2026-12-16T02:15:00+00:00', 'en', 'America/Panama')).toMatch(/Dec\s+15,\s+2026/i);
  });

  it('preserves legacy English daily date strings without shifting day', () => {
    expect(formatLocalDate('16 Dec 2026', 'es', 'America/Panama')).toMatch(/16.*dic.*2026/i);
    expect(formatLocalDate('invalid-date', 'en')).toBe('invalid-date');
  });

  it('formats joinedAt for ISO timestamps, legacy Month YYYY, and fallback year', () => {
    expect(formatJoinedDate('2026-11-01T02:00:00+00:00', 'es', 'America/Panama')).toMatch(/octubre.*2026/i);
    expect(formatJoinedDate('November 2026', 'es', 'America/Panama')).toMatch(/noviembre.*2026/i);
    expect(formatJoinedDate('November 2026', 'en', 'America/Panama')).toBe('November 2026');
    expect(formatJoinedDate(undefined, 'es')).toBe('2026');
  });

  it('formats relative times and includes year for prior-year dates', () => {
    const now = Date.parse('2026-12-16T18:00:00Z');
    expect(formatRelativeOrLocalDate('2026-12-16T17:59:40Z', 'es', ES_LABELS, now)).toBe('Ahora mismo');
    expect(formatRelativeOrLocalDate('2026-12-16T17:48:00Z', 'es', ES_LABELS, now)).toBe('Hace 12 min');
    expect(formatRelativeOrLocalDate('2026-12-16T13:00:00Z', 'es', ES_LABELS, now)).toBe('Hace 5 h');
    expect(formatRelativeOrLocalDate('2025-11-10T12:00:00Z', 'en', ES_LABELS, now, 'America/Panama')).toContain('2025');
    expect(formatRelativeOrLocalDate('bad', 'es', ES_LABELS, now)).toBe('bad');
  });

  it('strips duplicated ES/EN AI lens titles with emojis or markdown without emptying output', () => {
    expect(stripLeadingAiLensTitle('⚡ Perspective Spark:\nQuiet focus matters.')).toBe('Quiet focus matters.');
    expect(stripLeadingAiLensTitle('⚖️ Critical Contrast: Look at the blind spot.')).toBe('Look at the blind spot.');
    expect(stripLeadingAiLensTitle('**🛡️ Paso Realista:** Haz una pausa.')).toBe('Haz una pausa.');
    expect(stripLeadingAiLensTitle('🎨 Frase Síntesis: Despierta bailando.')).toBe('Despierta bailando.');
    expect(stripLeadingAiLensTitle('🛡️ Grounded Step: Take one small step.')).toBe('Take one small step.');
    expect(stripLeadingAiLensTitle('Plain text without heading.')).toBe('Plain text without heading.');
    expect(stripLeadingAiLensTitle('⚡ Chispa de Perspectiva:')).toBe('⚡ Chispa de Perspectiva:');
  });

  it('handles empty AI text cleanly', () => {
    expect(stripLeadingAiLensTitle('   ')).toBe('');
  });

  it('keeps same-year old dates concise without year', () => {
    const now = Date.parse('2026-12-16T18:00:00Z');
    const out = formatRelativeOrLocalDate('2026-12-09T18:44:13Z', 'en', ES_LABELS, now, 'America/Panama');
    expect(out).toMatch(/Dec\s+9/i);
    expect(out).not.toContain('2026');
  });
});
