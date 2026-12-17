import type { AppTab } from '../components/Sidebar';
import type { LegalDoc } from '../components/LegalModal';

export type ParsedRoute =
  | { kind: 'landing' }
  | { kind: 'tab'; tab: AppTab }
  | { kind: 'thought'; thoughtId: string }
  | { kind: 'profile'; handle: string }
  | { kind: 'legal'; doc: LegalDoc };

export interface RouteState {
  activeTab: AppTab;
  isLanding?: boolean;
  viewingProfileHandle?: string | null;
  pendingProfileHandle?: string | null;
  viewingThoughtId?: string | null;
  legalDoc?: LegalDoc | null;
}

const SAFE_THOUGHT_ID_RE = /^[a-zA-Z0-9_-]{1,100}$/;
const SAFE_HANDLE_RE = /^[a-zA-Z0-9._-]{1,60}$/;

const TAB_TO_PATH: Record<AppTab, string> = {
  feed: '/app',
  'cruce-ia': '/app/ai-cross',
  'cero-rollo': '/app/zero-fluff',
  daily: '/app/daily',
  thinkers: '/app/thinkers',
  inbox: '/app/inbox',
  profile: '/app/profile',
  demos: '/demos',
  feedback: '/feedback',
};

const APP_SUBTAB_MAP: Record<string, AppTab> = {
  'ai-cross': 'cruce-ia',
  'zero-fluff': 'cero-rollo',
  daily: 'daily',
  thinkers: 'thinkers',
  inbox: 'inbox',
  profile: 'profile',
  demos: 'demos',
  feedback: 'feedback',
};

function safeDecode(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

export function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim();
  if (!trimmed || trimmed === '/') return '/';
  const withoutTrailing = trimmed.replace(/\/+$/, '');
  return withoutTrailing.startsWith('/') ? withoutTrailing : `/${withoutTrailing}`;
}

export function parseRoute(pathname: string): ParsedRoute {
  const normalized = normalizePathname(pathname);
  if (normalized === '/') {
    return { kind: 'landing' };
  }
  if (normalized.toLowerCase() === '/app') {
    return { kind: 'tab', tab: 'feed' };
  }

  const segments = normalized.slice(1).split('/');
  const first = segments[0].toLowerCase();

  if (segments.length === 1) {
    if (first === 'demos') return { kind: 'tab', tab: 'demos' };
    if (first === 'feedback') return { kind: 'tab', tab: 'feedback' };
    if (first === 'privacy') return { kind: 'legal', doc: 'privacy' };
    if (first === 'terms') return { kind: 'legal', doc: 'terms' };
    return { kind: 'tab', tab: 'feed' };
  }

  if (segments.length === 2) {
    const rawSecond = safeDecode(segments[1]);
    if (!rawSecond) return { kind: 'tab', tab: 'feed' };

    if (first === 't') {
      const thoughtId = rawSecond.trim();
      if (SAFE_THOUGHT_ID_RE.test(thoughtId)) {
        return { kind: 'thought', thoughtId };
      }
      return { kind: 'tab', tab: 'feed' };
    }

    if (first === 'u') {
      const handle = rawSecond.trim().replace(/^@+/, '');
      if (SAFE_HANDLE_RE.test(handle)) {
        return { kind: 'profile', handle };
      }
      return { kind: 'tab', tab: 'feed' };
    }

    if (first === 'app') {
      const mapped = APP_SUBTAB_MAP[rawSecond.trim().toLowerCase()];
      if (mapped) return { kind: 'tab', tab: mapped };
    }
  }

  return { kind: 'tab', tab: 'feed' };
}

export function buildRoutePath(state: RouteState): string {
  if (state.legalDoc) {
    return state.legalDoc === 'privacy' ? '/privacy' : '/terms';
  }
  const thoughtId = state.viewingThoughtId?.trim();
  if (thoughtId && SAFE_THOUGHT_ID_RE.test(thoughtId)) {
    return `/t/${encodeURIComponent(thoughtId)}`;
  }
  const rawHandle = (state.viewingProfileHandle || state.pendingProfileHandle || '').trim().replace(/^@+/, '');
  if (rawHandle && SAFE_HANDLE_RE.test(rawHandle)) {
    return `/u/${encodeURIComponent(rawHandle)}`;
  }
  if (state.isLanding) {
    return '/';
  }
  return TAB_TO_PATH[state.activeTab] ?? '/app';
}
