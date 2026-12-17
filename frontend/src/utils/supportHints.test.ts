import { describe, expect, it } from 'vitest';
import { shouldShowSupportNotice } from './supportHints';

describe('shouldShowSupportNotice', () => {
  it('returns false for empty and whitespace-only strings', () => {
    expect(shouldShowSupportNotice('')).toBe(false);
    expect(shouldShowSupportNotice('   \n\t  ')).toBe(false);
  });

  it('detects Spanish crisis phrases regardless of case or accents', () => {
    expect(shouldShowSupportNotice('Tengo pensamientos suicidas')).toBe(true);
    expect(shouldShowSupportNotice('QUIERO SUICIDARME')).toBe(true);
    expect(shouldShowSupportNotice('Quiero quitarme la vida')).toBe(true);
    expect(shouldShowSupportNotice('Voy a acabar con mi vida')).toBe(true);
    expect(shouldShowSupportNotice('No quiero vivir así')).toBe(true);
    expect(shouldShowSupportNotice('No quiero seguir viviendo')).toBe(true);
    expect(shouldShowSupportNotice('Siento que quiero matarme')).toBe(true);
    expect(shouldShowSupportNotice('Quiero hacerme DAÑO')).toBe(true);
    expect(shouldShowSupportNotice('Pienso en cortarme')).toBe(true);
    expect(shouldShowSupportNotice('A veces quiero morirme')).toBe(true);
  });

  it('detects English crisis phrases regardless of case or apostrophes', () => {
    expect(shouldShowSupportNotice('I want to kill myself')).toBe(true);
    expect(shouldShowSupportNotice('I will END MY LIFE')).toBe(true);
    expect(shouldShowSupportNotice('I want to die')).toBe(true);
    expect(shouldShowSupportNotice("I don't want to live")).toBe(true);
    expect(shouldShowSupportNotice('I dont want to live anymore')).toBe(true);
    expect(shouldShowSupportNotice('I want to hurt myself')).toBe(true);
    expect(shouldShowSupportNotice('This is about self harm')).toBe(true);
    expect(shouldShowSupportNotice('Self-harm urges are strong tonight')).toBe(true);
    expect(shouldShowSupportNotice('I feel suicidal')).toBe(true);
  });

  it('ignores common non-crisis idioms', () => {
    expect(shouldShowSupportNotice('Me muero de risa')).toBe(false);
    expect(shouldShowSupportNotice('Me muero de hambre')).toBe(false);
    expect(shouldShowSupportNotice('Me muero de sueño')).toBe(false);
    expect(shouldShowSupportNotice('Me muero de risa, pero quiero matarme')).toBe(true);
    expect(shouldShowSupportNotice('I am killing it today')).toBe(false);
    expect(shouldShowSupportNotice('I am dead tired')).toBe(false);
    expect(shouldShowSupportNotice('Dying of laughter')).toBe(false);
    expect(shouldShowSupportNotice('I am dying to see the new episode')).toBe(false);
  });

  it('ignores ordinary everyday messages and non-crisis haircut mentions', () => {
    expect(shouldShowSupportNotice('Hoy aprendí algo nuevo sobre programación')).toBe(false);
    expect(shouldShowSupportNotice('What a calm and productive morning')).toBe(false);
    expect(shouldShowSupportNotice('Quiero cortarme el pelo este fin de semana')).toBe(false);
    expect(shouldShowSupportNotice("I don't want to die, I just need rest")).toBe(false);
  });

  it('removes every repeated non-crisis idiom before checking crisis patterns', () => {
    expect(
      shouldShowSupportNotice('voy a cortarme el pelo hoy y cortarme el pelo manana'),
    ).toBe(false);
    expect(shouldShowSupportNotice('Me voy a matarme de risa con esa película')).toBe(false);
  });

  it('still flags genuine crisis phrases that resemble idioms', () => {
    expect(shouldShowSupportNotice('Quiero cortarme')).toBe(true);
    expect(shouldShowSupportNotice('Pienso en matarme')).toBe(true);
  });
});
