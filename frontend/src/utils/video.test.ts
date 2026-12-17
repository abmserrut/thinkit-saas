import { describe, expect, it } from 'vitest';
import {
  DEFAULT_MEDIA_CAPABILITIES,
  formatBytes,
  formatVideoDuration,
  resolveLandingDemoVideoUrl,
  validateVideoDuration,
  validateVideoSelection,
} from './video';

describe('formatBytes', () => {
  it('formats zero, kilobytes, and megabytes', () => {
    expect(formatBytes(0)).toBe('0 KB');
    expect(formatBytes(-10)).toBe('0 KB');
    expect(formatBytes(850 * 1024)).toBe('850 KB');
    expect(formatBytes(14.2 * 1024 * 1024)).toBe('14.2 MB');
    expect(formatBytes(15 * 1024 * 1024)).toBe('15 MB');
  });
});

describe('formatVideoDuration', () => {
  it('formats short and minute durations as m:ss', () => {
    expect(formatVideoDuration(18)).toBe('0:18');
    expect(formatVideoDuration(45)).toBe('0:45');
    expect(formatVideoDuration(60)).toBe('1:00');
  });

  it('returns null for missing or invalid durations', () => {
    expect(formatVideoDuration(null)).toBeNull();
    expect(formatVideoDuration(undefined)).toBeNull();
    expect(formatVideoDuration(Number.NaN)).toBeNull();
    expect(formatVideoDuration(Number.POSITIVE_INFINITY)).toBeNull();
    expect(formatVideoDuration(0)).toBeNull();
    expect(formatVideoDuration(-5)).toBeNull();
  });
});

describe('validateVideoSelection', () => {
  it('accepts MP4 and WebM with or without codec parameters', () => {
    expect(validateVideoSelection({ type: 'video/mp4', size: 1024 }, DEFAULT_MEDIA_CAPABILITIES)).toEqual({
      ok: true,
      mimeType: 'video/mp4',
    });
    expect(
      validateVideoSelection(
        { type: 'video/mp4; codecs="avc1.42E01E"', size: 1024 },
        DEFAULT_MEDIA_CAPABILITIES,
      ),
    ).toEqual({ ok: true, mimeType: 'video/mp4' });
    expect(validateVideoSelection({ type: 'video/webm', size: 1024 }, DEFAULT_MEDIA_CAPABILITIES)).toEqual({
      ok: true,
      mimeType: 'video/webm',
    });
    expect(
      validateVideoSelection(
        { type: 'video/webm; codecs="vp9"', size: 1024 },
        DEFAULT_MEDIA_CAPABILITIES,
      ),
    ).toEqual({ ok: true, mimeType: 'video/webm' });
  });

  it('rejects unsupported formats such as .mov and empty files', () => {
    expect(
      validateVideoSelection({ type: 'video/quicktime', size: 1024 }, DEFAULT_MEDIA_CAPABILITIES),
    ).toEqual({ ok: false, code: 'unsupported_type' });
    expect(validateVideoSelection({ type: '', size: 1024 }, DEFAULT_MEDIA_CAPABILITIES)).toEqual({
      ok: false,
      code: 'unsupported_type',
    });
    expect(validateVideoSelection({ type: 'video/mp4', size: 0 }, DEFAULT_MEDIA_CAPABILITIES)).toEqual({
      ok: false,
      code: 'empty',
    });
  });

  it('rejects files above the configured size limit', () => {
    expect(
      validateVideoSelection(
        { type: 'video/mp4', size: DEFAULT_MEDIA_CAPABILITIES.max_video_bytes + 1 },
        DEFAULT_MEDIA_CAPABILITIES,
      ),
    ).toEqual({ ok: false, code: 'too_large' });
  });
});

describe('validateVideoDuration', () => {
  it('accepts and rounds valid durations within the limit', () => {
    expect(validateVideoDuration(18, 60)).toEqual({ ok: true, roundedSec: 18 });
    expect(validateVideoDuration(18.4, 60)).toEqual({ ok: true, roundedSec: 18 });
    expect(validateVideoDuration(60, 60)).toEqual({ ok: true, roundedSec: 60 });
    expect(validateVideoDuration(59.6, 60)).toEqual({ ok: true, roundedSec: 60 });
  });

  it('rejects zero, NaN, and infinite durations', () => {
    expect(validateVideoDuration(0, 60)).toEqual({ ok: false, code: 'invalid_duration' });
    expect(validateVideoDuration(Number.NaN, 60)).toEqual({ ok: false, code: 'invalid_duration' });
    expect(validateVideoDuration(Number.POSITIVE_INFINITY, 60)).toEqual({
      ok: false,
      code: 'invalid_duration',
    });
  });

  it('rejects durations whose ceiling exceeds the limit', () => {
    expect(validateVideoDuration(60.2, 60)).toEqual({
      ok: false,
      code: 'too_long',
      roundedSec: 60,
    });
  });
});

describe('resolveLandingDemoVideoUrl', () => {
  it('accepts a trimmed https URL without credentials', () => {
    expect(resolveLandingDemoVideoUrl('  https://example.com/demo.mp4  ')).toBe(
      'https://example.com/demo.mp4',
    );
    expect(resolveLandingDemoVideoUrl('https://cdn.example.com/videos/demo.webm')).toBe(
      'https://cdn.example.com/videos/demo.webm',
    );
  });

  it('rejects missing, empty, relative, malformed, non-https, and credential-bearing values', () => {
    expect(resolveLandingDemoVideoUrl(undefined)).toBeNull();
    expect(resolveLandingDemoVideoUrl(null)).toBeNull();
    expect(resolveLandingDemoVideoUrl('')).toBeNull();
    expect(resolveLandingDemoVideoUrl('   ')).toBeNull();
    expect(resolveLandingDemoVideoUrl('http://example.com/demo.mp4')).toBeNull();
    expect(resolveLandingDemoVideoUrl('javascript:alert(1)')).toBeNull();
    expect(resolveLandingDemoVideoUrl('data:video/mp4;base64,AAAA')).toBeNull();
    expect(resolveLandingDemoVideoUrl('/landing-video-poster.png')).toBeNull();
    expect(resolveLandingDemoVideoUrl('https://user:pass@example.com/demo.mp4')).toBeNull();
    expect(resolveLandingDemoVideoUrl('https://user@example.com/demo.mp4')).toBeNull();
    expect(resolveLandingDemoVideoUrl('not a valid url')).toBeNull();
  });
});
