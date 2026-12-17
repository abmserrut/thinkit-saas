import { describe, expect, it } from 'vitest';
import { buildRoutePath, parseRoute } from './routes';

describe('routes', () => {
  it('parses the root path as landing and /app paths (including trailing slashes) as feed', () => {
    expect(parseRoute('/')).toEqual({ kind: 'landing' });
    expect(parseRoute('/app')).toEqual({ kind: 'tab', tab: 'feed' });
    expect(parseRoute('/app/')).toEqual({ kind: 'tab', tab: 'feed' });
    expect(parseRoute('/APP///')).toEqual({ kind: 'tab', tab: 'feed' });
  });

  it('parses top-level tabs and legal documents case-insensitively', () => {
    expect(parseRoute('/demos')).toEqual({ kind: 'tab', tab: 'demos' });
    expect(parseRoute('/Feedback/')).toEqual({ kind: 'tab', tab: 'feedback' });
    expect(parseRoute('/privacy')).toEqual({ kind: 'legal', doc: 'privacy' });
    expect(parseRoute('/TERMS')).toEqual({ kind: 'legal', doc: 'terms' });
  });

  it('parses /t/:id and rejects malformed or nested thought routes', () => {
    const id = '550e8400-e29b-41d4-a716-446655440000';
    expect(parseRoute(`/t/${id}`)).toEqual({ kind: 'thought', thoughtId: id });
    expect(parseRoute('/t/%E0%A4%A')).toEqual({ kind: 'tab', tab: 'feed' });
    expect(parseRoute('/t/')).toEqual({ kind: 'tab', tab: 'feed' });
    expect(parseRoute(`/t/${id}/extra`)).toEqual({ kind: 'tab', tab: 'feed' });
    expect(parseRoute('/t/bad%20id')).toEqual({ kind: 'tab', tab: 'feed' });
  });

  it('parses /u/:handle stripping leading @ and rejecting unsafe values', () => {
    expect(parseRoute('/u/maria.dev')).toEqual({ kind: 'profile', handle: 'maria.dev' });
    expect(parseRoute('/u/@maria_dev')).toEqual({ kind: 'profile', handle: 'maria_dev' });
    expect(parseRoute('/u/%40carlos')).toEqual({ kind: 'profile', handle: 'carlos' });
    expect(parseRoute('/u/@@@')).toEqual({ kind: 'tab', tab: 'feed' });
    expect(parseRoute('/u/bad%2Fhandle')).toEqual({ kind: 'tab', tab: 'feed' });
  });

  it('parses /app/* sub-tabs cleanly', () => {
    expect(parseRoute('/app/daily')).toEqual({ kind: 'tab', tab: 'daily' });
    expect(parseRoute('/app/thinkers')).toEqual({ kind: 'tab', tab: 'thinkers' });
    expect(parseRoute('/app/inbox')).toEqual({ kind: 'tab', tab: 'inbox' });
    expect(parseRoute('/app/profile')).toEqual({ kind: 'tab', tab: 'profile' });
    expect(parseRoute('/app/ai-cross')).toEqual({ kind: 'tab', tab: 'cruce-ia' });
    expect(parseRoute('/app/zero-fluff')).toEqual({ kind: 'tab', tab: 'cero-rollo' });
  });

  it('falls back to feed for unknown paths', () => {
    expect(parseRoute('/does-not-exist')).toEqual({ kind: 'tab', tab: 'feed' });
    expect(parseRoute('/app/unknown')).toEqual({ kind: 'tab', tab: 'feed' });
  });

  it('builds canonical paths with legal > thought > profile > landing/tab priority', () => {
    expect(buildRoutePath({ activeTab: 'feed' })).toBe('/app');
    expect(buildRoutePath({ activeTab: 'demos' })).toBe('/demos');
    expect(buildRoutePath({ activeTab: 'feedback' })).toBe('/feedback');
    expect(buildRoutePath({ activeTab: 'daily' })).toBe('/app/daily');
    expect(buildRoutePath({ activeTab: 'feed', viewingProfileHandle: '@Ana.PA' })).toBe('/u/Ana.PA');
    expect(
      buildRoutePath({ activeTab: 'feed', viewingProfileHandle: '@ana', viewingThoughtId: 'abc-123' }),
    ).toBe('/t/abc-123');
    expect(
      buildRoutePath({
        activeTab: 'feed',
        viewingProfileHandle: '@ana',
        viewingThoughtId: 'abc-123',
        legalDoc: 'privacy',
      }),
    ).toBe('/privacy');
  });

  it('builds the landing path when isLanding is set unless a higher-priority overlay exists', () => {
    expect(buildRoutePath({ activeTab: 'feed', isLanding: true })).toBe('/');
    expect(buildRoutePath({ activeTab: 'feed', isLanding: true, legalDoc: 'privacy' })).toBe('/privacy');
    expect(buildRoutePath({ activeTab: 'feed', isLanding: true, viewingThoughtId: 'abc-123' })).toBe('/t/abc-123');
  });
});
