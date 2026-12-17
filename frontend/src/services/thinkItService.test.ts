import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThinkItService, extractErrorMessage } from './thinkItService';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('extractErrorMessage', () => {
  it('returns plain string detail', () => {
    expect(extractErrorMessage({ detail: 'Credenciales inválidas.' })).toBe('Credenciales inválidas.');
  });

  it('formats and deduplicates FastAPI 422 validation errors', () => {
    const payload = {
      detail: [
        { loc: ['body', 'password'], msg: 'Value error, La contraseña supera los 72 bytes permitidos.' },
        { loc: ['body', 'password'], msg: 'Value error, La contraseña supera los 72 bytes permitidos.' },
        { loc: ['body', 'email'], msg: 'value is not a valid email address' },
        { loc: ['body'], msg: 'Missing payload' },
      ],
    };
    expect(extractErrorMessage(payload)).toBe(
      'password: La contraseña supera los 72 bytes permitidos. · email: value is not a valid email address · Missing payload',
    );
  });

  it('falls back to a generic message for missing or malformed payloads', () => {
    expect(extractErrorMessage(null)).toBe('Error al conectar con el servidor.');
    expect(extractErrorMessage({})).toBe('Error al conectar con el servidor.');
    expect(extractErrorMessage({ detail: '   ' })).toBe('Error al conectar con el servidor.');
    expect(extractErrorMessage({ detail: [] })).toBe('Error al conectar con el servidor.');
  });
});

describe('ThinkItService', () => {
  let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
  let fakeWindow: EventTarget;

  beforeEach(() => {
    fetchMock = vi.fn<typeof fetch>();
    fakeWindow = new EventTarget();
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('localStorage', createMemoryStorage());
    vi.stubGlobal('window', fakeWindow);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends expected pagination and filter query parameters for getThoughts', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse([]));
    await ThinkItService.getThoughts(true, {
      followingOnly: true,
      q: '  calma  ',
      limit: 20,
      offset: 40,
    });
    const [rawUrl] = fetchMock.mock.calls[0] as [string, RequestInit?];
    const parsed = new URL(rawUrl);
    expect(parsed.pathname).toBe('/api/thoughts');
    expect(parsed.searchParams.get('zero_rollo')).toBe('true');
    expect(parsed.searchParams.get('following_only')).toBe('true');
    expect(parsed.searchParams.get('q')).toBe('calma');
    expect(parsed.searchParams.get('limit')).toBe('20');
    expect(parsed.searchParams.get('offset')).toBe('40');
    expect(parsed.searchParams.has('demo_only')).toBe(false);
  });

  it('sets demo_only=true for getThoughts only when requested', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse([]));
    await ThinkItService.getThoughts(false, { demoOnly: true, limit: 50 });
    const [rawUrl] = fetchMock.mock.calls[0] as [string, RequestInit?];
    const parsed = new URL(rawUrl);
    expect(parsed.pathname).toBe('/api/thoughts');
    expect(parsed.searchParams.get('demo_only')).toBe('true');
    expect(parsed.searchParams.get('limit')).toBe('50');
  });

  it('passes optional demo_only and offset parameters for getThinkers', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse([]));
    await ThinkItService.getThinkers();
    const defaultUrl = new URL((fetchMock.mock.calls[0] as [string, RequestInit?])[0]);
    expect(defaultUrl.pathname).toBe('/api/thinkers');
    expect(defaultUrl.searchParams.get('limit')).toBe('50');
    expect(defaultUrl.searchParams.has('demo_only')).toBe(false);
    expect(defaultUrl.searchParams.has('offset')).toBe(false);

    fetchMock.mockResolvedValueOnce(jsonResponse([]));
    await ThinkItService.getThinkers('  ana  ', 25, { demoOnly: true, offset: 10 });
    const demoUrl = new URL((fetchMock.mock.calls[1] as [string, RequestInit?])[0]);
    expect(demoUrl.searchParams.get('q')).toBe('ana');
    expect(demoUrl.searchParams.get('limit')).toBe('25');
    expect(demoUrl.searchParams.get('demo_only')).toBe('true');
    expect(demoUrl.searchParams.get('offset')).toBe('10');
  });

  it('includes explicit lang in synthesizeThought JSON payload', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ synthesized_output: 'Calm view' }));
    await ThinkItService.synthesizeThought({
      thought: 'Quiero calma',
      format: 'insight',
      lang: 'en',
    });
    const [rawUrl, init] = fetchMock.mock.calls[0] as [string, RequestInit?];
    expect(new URL(rawUrl).pathname).toBe('/api/thoughts/synthesize');
    expect(JSON.parse(String(init?.body))).toEqual({
      thought: 'Quiero calma',
      format: 'insight',
      lang: 'en',
    });
  });

  it('omits query string for getConversation when no options are provided', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse([]));
    await ThinkItService.getConversation('user-1');
    const [rawUrl] = fetchMock.mock.calls[0] as [string, RequestInit?];
    const parsed = new URL(rawUrl);
    expect(parsed.pathname).toBe('/api/messages/user-1');
    expect(parsed.search).toBe('');
  });

  it('encodes ISO before cursor and limit for getConversation', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse([]));
    const cursor = '2026-12-16T12:00:00.123456+00:00';
    await ThinkItService.getConversation('user-1', { limit: 50, before: cursor });
    const [rawUrl] = fetchMock.mock.calls[0] as [string, RequestInit?];
    expect(rawUrl).toContain('limit=50');
    expect(rawUrl).toContain('before=2026-12-16T12%3A00%3A00.123456%2B00%3A00');
    expect(new URL(rawUrl).searchParams.get('before')).toBe(cursor);
  });

  it('returns null without calling fetch in getMe when no token exists', async () => {
    expect(await ThinkItService.getMe()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('clears token and returns null in getMe on 401', async () => {
    localStorage.setItem('thinkit_token', 'expired-token');
    fetchMock.mockResolvedValueOnce(jsonResponse({ detail: 'Expired' }, 401));
    expect(await ThinkItService.getMe()).toBeNull();
    expect(localStorage.getItem('thinkit_token')).toBeNull();
  });

  it('keeps token and throws in getMe on 500 server errors', async () => {
    localStorage.setItem('thinkit_token', 'valid-token');
    fetchMock.mockResolvedValueOnce(jsonResponse({ detail: 'Service unavailable' }, 500));
    await expect(ThinkItService.getMe()).rejects.toThrow('Service unavailable');
    expect(localStorage.getItem('thinkit_token')).toBe('valid-token');
  });

  it('handles 204 responses and dispatches thinkit:unauthorized only when enabled', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(ThinkItService.deleteThought('t-1')).resolves.toBeUndefined();

    let unauthorizedEvents = 0;
    fakeWindow.addEventListener('thinkit:unauthorized', () => {
      unauthorizedEvents += 1;
    });

    localStorage.setItem('thinkit_token', 'active-token');
    fetchMock.mockResolvedValueOnce(jsonResponse({ detail: 'Bad creds' }, 401));
    await expect(ThinkItService.login({ email: 'a@b.com', password: 'wrong' })).rejects.toThrow('Bad creds');
    expect(unauthorizedEvents).toBe(0);
    expect(localStorage.getItem('thinkit_token')).toBe('active-token');

    fetchMock.mockResolvedValueOnce(jsonResponse({ detail: 'Unauthorized' }, 401));
    await expect(ThinkItService.getInboxThreads()).rejects.toThrow('Unauthorized');
    expect(unauthorizedEvents).toBe(1);
    expect(localStorage.getItem('thinkit_token')).toBeNull();
  });

  it('strips leading @ and encodes handle in getUserByHandle', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ id: 'u-1', name: 'Alice', handle: '@alice.dev' }),
    );
    const user = await ThinkItService.getUserByHandle('@@alice.dev ');
    const [rawUrl] = fetchMock.mock.calls[0] as [string, RequestInit?];
    expect(new URL(rawUrl).pathname).toBe('/api/users/by-handle/alice.dev');
    expect(user.handle).toBe('@alice.dev');
  });

  it('encodes thought id and normalizes response in getThoughtById', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        id: 't-42',
        author: { id: 'u-1', name: 'Alice', handle: '@alice' },
        originalThought: 'Calm idea',
        sparkers: [],
        comments: [],
      }),
    );
    const post = await ThinkItService.getThoughtById('t-42');
    const [rawUrl] = fetchMock.mock.calls[0] as [string, RequestInit?];
    expect(new URL(rawUrl).pathname).toBe('/api/thoughts/t-42');
    expect(post.id).toBe('t-42');
    expect(post.author.isFollowing).toBe(false);
  });
});
