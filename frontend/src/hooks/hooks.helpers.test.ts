import { describe, expect, it } from 'vitest';
import { resolveInitialTheme } from './useTheme';
import { detectAppleInstallMode } from './useInstallPrompt';
import { appendTranscription } from './useVoiceRecorder';

describe('resolveInitialTheme', () => {
  it('prefers a saved theme value over the system preference', () => {
    expect(resolveInitialTheme('dark', false)).toBe(true);
    expect(resolveInitialTheme('dark', true)).toBe(true);
    expect(resolveInitialTheme('light', true)).toBe(false);
    expect(resolveInitialTheme('light', false)).toBe(false);
  });

  it('falls back to the system preference when nothing is saved', () => {
    expect(resolveInitialTheme(null, true)).toBe(true);
    expect(resolveInitialTheme(null, false)).toBe(false);
    expect(resolveInitialTheme('', true)).toBe(true);
  });
});

describe('detectAppleInstallMode', () => {
  const IPHONE_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
  const IPADOS_DESKTOP_UA =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
  const MAC_SAFARI_UA =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';
  const MAC_CHROME_UA =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
  const LINUX_CHROME_UA =
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

  it('returns null in standalone mode', () => {
    expect(detectAppleInstallMode(IPHONE_UA, 5, true)).toBeNull();
    expect(detectAppleInstallMode(MAC_SAFARI_UA, 0, true)).toBeNull();
  });

  it('detects iPhone and iPadOS desktop-mode Safari as iOS', () => {
    expect(detectAppleInstallMode(IPHONE_UA, 5, false)).toBe('ios');
    expect(detectAppleInstallMode(IPADOS_DESKTOP_UA, 5, false)).toBe('ios');
  });

  it('detects Mac Safari without false positives on Chromium browsers', () => {
    expect(detectAppleInstallMode(MAC_SAFARI_UA, 0, false)).toBe('mac-safari');
    expect(detectAppleInstallMode(MAC_CHROME_UA, 0, false)).toBeNull();
    expect(detectAppleInstallMode(LINUX_CHROME_UA, 0, false)).toBeNull();
  });
});

describe('appendTranscription', () => {
  it('appends trimmed previous text with a separating space', () => {
    expect(appendTranscription('', 'hello')).toBe('hello');
    expect(appendTranscription('  hello  ', 'world')).toBe('hello world');
    expect(appendTranscription('hello', 'world')).toBe('hello world');
  });

  it('ignores empty or whitespace-only incoming text', () => {
    expect(appendTranscription('hello', '')).toBe('hello');
    expect(appendTranscription('hello', '   ')).toBe('hello');
    expect(appendTranscription('', '   ')).toBe('');
  });
});
