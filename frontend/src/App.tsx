import { useState, useEffect, useRef, useCallback, lazy } from 'react';
import { ThinkerUser, ThoughtPost, IdeaDatasetItem, TrendItem, CrossType, AIOutputFormat } from './types';
import { Logo } from './components/Logo';
import { Avatar } from './components/Avatar';
import { DemoBadge, DemoAvatarWrap } from './components/DemoBadge';
import { Sidebar, AppTab } from './components/Sidebar';
import { RightSidebar } from './components/RightSidebar';
import { ThoughtComposer } from './components/ThoughtComposer';
import { ThoughtCard } from './components/ThoughtCard';
import { MobileNav } from './components/MobileNav';
import { LazyBoundary } from './components/LazyBoundary';
import type { LegalDoc } from './components/LegalModal';
import type { ReportTarget } from './components/SafetyReportModal';
import { buildRoutePath, normalizePathname, parseRoute, type ParsedRoute } from './utils/routes';

const ProfileView = lazy(() => import('./components/ProfileView').then((m) => ({ default: m.ProfileView })));
const DailyThinkSection = lazy(() =>
  import('./components/DailyThinkSection').then((m) => ({ default: m.DailyThinkSection })),
);
const ZeroRolloSection = lazy(() =>
  import('./components/ZeroRolloSection').then((m) => ({ default: m.ZeroRolloSection })),
);
const InboxSection = lazy(() => import('./components/InboxSection').then((m) => ({ default: m.InboxSection })));
const InviteModal = lazy(() => import('./components/InviteModal').then((m) => ({ default: m.InviteModal })));
const AuthModal = lazy(() => import('./components/AuthModal').then((m) => ({ default: m.AuthModal })));
const ShareModal = lazy(() => import('./components/ShareModal').then((m) => ({ default: m.ShareModal })));
const OnboardingTourModal = lazy(() =>
  import('./components/OnboardingTourModal').then((m) => ({ default: m.OnboardingTourModal })),
);
const DemoSection = lazy(() => import('./components/DemoSection').then((m) => ({ default: m.DemoSection })));
const FeedbackSection = lazy(() =>
  import('./components/FeedbackSection').then((m) => ({ default: m.FeedbackSection })),
);
const LegalModal = lazy(() => import('./components/LegalModal').then((m) => ({ default: m.LegalModal })));
const SafetyReportModal = lazy(() =>
  import('./components/SafetyReportModal').then((m) => ({ default: m.SafetyReportModal })),
);
const ThoughtDetailView = lazy(() =>
  import('./components/ThoughtDetailView').then((m) => ({ default: m.ThoughtDetailView })),
);
import { ThinkItService } from './services/thinkItService';
import { useI18n } from './i18n/I18nContext';
import { getRoleTagLabel } from './data/roleTags';
import { pluralize } from './utils/formatters';
import { Sparkles, UserCheck, UserPlus, RefreshCw, LogIn, MessageSquare, HelpCircle, Menu, X, Sun, Moon, Globe, LogOut, Download, Users, User, Search, FlaskConical, LifeBuoy, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';

type FeedKind = 'regular' | 'following' | 'zero';

const FEED_PAGE_SIZE = 20;

function mergeUniquePosts(prev: ThoughtPost[], incoming: ThoughtPost[]): ThoughtPost[] {
  const seen = new Set(prev.map((post) => post.id));
  const merged = [...prev];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export default function App() {
  const [currentUser, setCurrentUser] = useState<ThinkerUser | null>(null);
  const [thinkers, setThinkers] = useState<ThinkerUser[]>([]);
  const [datasetItems, setDatasetItems] = useState<IdeaDatasetItem[]>([]);
  const [trends, setTrends] = useState<TrendItem[]>([]);
  const [posts, setPosts] = useState<ThoughtPost[]>([]);
  const [myThoughts, setMyThoughts] = useState<ThoughtPost[]>([]);
  const [followingPosts, setFollowingPosts] = useState<ThoughtPost[]>([]);
  const [zeroRolloPosts, setZeroRolloPosts] = useState<ThoughtPost[]>([]);
  const [hasMoreFeed, setHasMoreFeed] = useState<Record<FeedKind, boolean>>({
    regular: false,
    following: false,
    zero: false,
  });
  const [loadingMoreFeed, setLoadingMoreFeed] = useState<Record<FeedKind, boolean>>({
    regular: false,
    following: false,
    zero: false,
  });
  const [loadMoreError, setLoadMoreError] = useState<Record<FeedKind, string | null>>({
    regular: null,
    following: null,
    zero: null,
  });
  const feedOffsetsRef = useRef<Record<FeedKind, number>>({ regular: 0, following: 0, zero: 0 });
  const feedEpochRef = useRef<Record<FeedKind, number>>({ regular: 0, following: 0, zero: 0 });
  const loadingMoreRef = useRef<Record<FeedKind, boolean>>({ regular: false, following: false, zero: false });
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoadingThoughts, setIsLoadingThoughts] = useState(true);
  const [feedLoadError, setFeedLoadError] = useState<string | null>(null);
  const [isSlowLoad, setIsSlowLoad] = useState(false);
  const pendingSparksRef = useRef<Set<string>>(new Set());
  const pendingBouncesRef = useRef<Set<string>>(new Set());
  const pendingFollowsRef = useRef<Set<string>>(new Set());
  const pendingNeuronSparksRef = useRef<Set<string>>(new Set());

  const [initialRoute] = useState<ParsedRoute>(() => parseRoute(window.location.pathname));
  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    initialRoute.kind === 'tab' ? initialRoute.tab : 'feed',
  );
  const [feedSubTab, setFeedSubTab] = useState<'para-ti' | 'siguiendo'>('para-ti');
  const [viewingProfile, setViewingProfileState] = useState<ThinkerUser | null>(null);
  const [pendingProfileHandle, setPendingProfileHandle] = useState<string | null>(() =>
    initialRoute.kind === 'profile' ? initialRoute.handle : null,
  );
  const [profileRouteError, setProfileRouteError] = useState<string | null>(null);
  const [profileRouteRetry, setProfileRouteRetry] = useState(0);
  const [viewingThoughtId, setViewingThoughtId] = useState<string | null>(() =>
    initialRoute.kind === 'thought' ? initialRoute.thoughtId : null,
  );
  const [routeThought, setRouteThought] = useState<ThoughtPost | null>(null);
  const [routeThoughtError, setRouteThoughtError] = useState<string | null>(null);
  const [routeThoughtLoading, setRouteThoughtLoading] = useState(false);
  const [routeThoughtRetry, setRouteThoughtRetry] = useState(0);

  const setViewingProfile = useCallback(
    (next: ThinkerUser | null | ((prev: ThinkerUser | null) => ThinkerUser | null)) => {
      setViewingProfileState(next);
      if (typeof next !== 'function') {
        setPendingProfileHandle(null);
        setProfileRouteError(null);
        setViewingThoughtId(null);
        setRouteThought(null);
        setRouteThoughtError(null);
        setRouteThoughtRetry(0);
      }
    },
    [],
  );

  const openThought = useCallback((post: ThoughtPost) => {
    setViewingProfileState(null);
    setPendingProfileHandle(null);
    setProfileRouteError(null);
    setViewingThoughtId(post.id);
    setRouteThought(post);
    setRouteThoughtError(null);
    setRouteThoughtRetry(0);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);
  const [inboxTargetUser, setInboxTargetUser] = useState<ThinkerUser | null>(null);
  const handleMessageUser = (u: ThinkerUser) => {
    if (u.isDemo) return;
    if (!currentUser) { setIsAuthModalOpen(true); return; }
    setViewingProfile(null); setInboxTargetUser(u); setActiveTab('inbox');
  };
  const [searchQuery, setSearchQuery] = useState('');
  const [thinkersSearch, setThinkersSearch] = useState('');

  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const { lang, toggleLang, t } = useI18n();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [sharePost, setSharePost] = useState<ThoughtPost | null>(null);
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(() => (initialRoute.kind === 'legal' ? initialRoute.doc : null));
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [safetyNotice, setSafetyNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [emailEnabled, setEmailEnabled] = useState<boolean | null>(null);
  const [pendingResetToken, setPendingResetToken] = useState<string | null>(null);
  const handledAuthLinkRef = useRef(false);
  const [isTourOpen, setIsTourOpen] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [installPrompt, setInstallPrompt] = useState<Event & { prompt: () => Promise<void> } | null>(null);
  const [appleInstallMode, setAppleInstallMode] = useState<'ios' | 'mac-safari' | null>(null);
  const [showAppleInstallHint, setShowAppleInstallHint] = useState<boolean>(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!isStandalone) {
      const ua = window.navigator.userAgent;
      const isIOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
      const isMacSafari =
        /Macintosh/i.test(ua) && /Safari/i.test(ua) && !/Chrome|Chromium|Edg|Brave|OPR|CriOS|FxiOS/i.test(ua);
      if (isIOS) setAppleInstallMode('ios');
      else if (isMacSafari) setAppleInstallMode('mac-safari');
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as Event & { prompt: () => Promise<void> });
      setAppleInstallMode(null);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      setAppleInstallMode(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const isApplyingPopstateRef = useRef(false);
  const hasMountedRouteSyncRef = useRef(false);
  const lastPathnameRef = useRef<string>(window.location.pathname);
  const viewingProfileHandle = viewingProfile?.handle ?? null;
  const currentUserId = currentUser?.id ?? null;

  const cachedRouteThought = viewingThoughtId
    ? posts.find((p) => p.id === viewingThoughtId) ??
      followingPosts.find((p) => p.id === viewingThoughtId) ??
      zeroRolloPosts.find((p) => p.id === viewingThoughtId) ??
      myThoughts.find((p) => p.id === viewingThoughtId) ??
      (routeThought?.id === viewingThoughtId ? routeThought : null)
    : null;
  const hasCachedRouteThought = cachedRouteThought !== null;

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname === lastPathnameRef.current) return;
      lastPathnameRef.current = window.location.pathname;
      const parsed = parseRoute(window.location.pathname);
      isApplyingPopstateRef.current = true;
      setLegalDoc(parsed.kind === 'legal' ? parsed.doc : null);
      if (parsed.kind === 'thought') {
        setViewingProfileState(null);
        setPendingProfileHandle(null);
        setProfileRouteError(null);
        setViewingThoughtId(parsed.thoughtId);
        setRouteThoughtError(null);
        setRouteThoughtRetry(0);
      } else if (parsed.kind === 'profile') {
        setViewingThoughtId(null);
        setRouteThought(null);
        setRouteThoughtError(null);
        setRouteThoughtRetry(0);
        setProfileRouteError(null);
        setViewingProfileState((prev) =>
          prev && prev.handle.replace(/^@+/, '').toLowerCase() === parsed.handle.toLowerCase() ? prev : null,
        );
        setPendingProfileHandle(parsed.handle);
      } else if (parsed.kind === 'tab') {
        setViewingProfileState(null);
        setPendingProfileHandle(null);
        setProfileRouteError(null);
        setViewingThoughtId(null);
        setRouteThought(null);
        setRouteThoughtError(null);
        setRouteThoughtRetry(0);
        setActiveTab(parsed.tab);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!hasMountedRouteSyncRef.current) {
      hasMountedRouteSyncRef.current = true;
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.has('reset_token') || params.has('verify_token')) return;
    const targetPath = buildRoutePath({
      activeTab,
      viewingProfileHandle,
      pendingProfileHandle,
      viewingThoughtId,
      legalDoc,
    });
    const currentPath = normalizePathname(window.location.pathname);
    if (isApplyingPopstateRef.current) {
      isApplyingPopstateRef.current = false;
      if (currentPath !== targetPath && !(currentPath.toLowerCase() === '/app' && targetPath === '/')) {
        window.history.replaceState({}, '', targetPath);
        lastPathnameRef.current = targetPath;
      }
      return;
    }
    if (currentPath === targetPath || (currentPath.toLowerCase() === '/app' && targetPath === '/')) return;
    window.history.pushState({}, '', targetPath);
    lastPathnameRef.current = targetPath;
  }, [activeTab, viewingProfileHandle, pendingProfileHandle, viewingThoughtId, legalDoc]);

  useEffect(() => {
    if (!pendingProfileHandle) return;
    const targetHandle = pendingProfileHandle.trim().replace(/^@+/, '');
    if (!targetHandle) {
      setPendingProfileHandle(null);
      return;
    }
    if (viewingProfileHandle && viewingProfileHandle.replace(/^@+/, '').toLowerCase() === targetHandle.toLowerCase()) {
      setPendingProfileHandle(null);
      setProfileRouteError(null);
      return;
    }
    let cancelled = false;
    setProfileRouteError(null);
    const resolveProfile = async () => {
      try {
        const found = await ThinkItService.getUserByHandle(targetHandle);
        if (cancelled) return;
        setViewingProfileState(found);
        setPendingProfileHandle(null);
      } catch (primaryErr) {
        if (cancelled) return;
        const [realRes, demoRes] = await Promise.allSettled([
          ThinkItService.getThinkers(targetHandle, 25),
          ThinkItService.getThinkers(targetHandle, 25, { demoOnly: true }),
        ]);
        if (cancelled) return;
        const pool: ThinkerUser[] = [
          ...(realRes.status === 'fulfilled' ? realRes.value : []),
          ...(demoRes.status === 'fulfilled' ? demoRes.value : []),
        ];
        const lower = targetHandle.toLowerCase();
        const matched = pool.find((th) => th.handle.replace(/^@+/, '').toLowerCase() === lower);
        if (matched) {
          setViewingProfileState(matched);
          setPendingProfileHandle(null);
          return;
        }
        setProfileRouteError(
          primaryErr instanceof Error && primaryErr.message ? primaryErr.message : 'Thinker no encontrado.',
        );
      }
    };
    void resolveProfile();
    return () => {
      cancelled = true;
    };
  }, [pendingProfileHandle, viewingProfileHandle, profileRouteRetry]);

  useEffect(() => {
    if (!viewingThoughtId) {
      setRouteThoughtLoading(false);
      setRouteThoughtError(null);
      return;
    }
    if (hasCachedRouteThought && routeThoughtRetry === 0) {
      setRouteThoughtLoading(false);
      setRouteThoughtError(null);
      return;
    }
    let cancelled = false;
    setRouteThoughtLoading(true);
    setRouteThoughtError(null);
    ThinkItService.getThoughtById(viewingThoughtId)
      .then((fetched) => {
        if (cancelled) return;
        setRouteThought(fetched);
      })
      .catch((err) => {
        if (cancelled) return;
        setRouteThought(null);
        setRouteThoughtError(err instanceof Error && err.message ? err.message : 'Pensamiento no encontrado.');
      })
      .finally(() => {
        if (!cancelled) setRouteThoughtLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [viewingThoughtId, hasCachedRouteThought, routeThoughtRetry, currentUserId]);

  useEffect(() => {
    if (initialRoute.kind !== 'tab' || initialRoute.tab !== 'feed') return;
    try {
      const seen = localStorage.getItem('thinkit_mvp_tour_seen_v1');
      if (!seen) {
        const timer = setTimeout(() => setIsTourOpen(true), 650);
        return () => clearTimeout(timer);
      }
    } catch {
      // ignore storage errors
    }
  }, [initialRoute]);

  const handleCloseTour = () => {
    setIsTourOpen(false);
    try {
      localStorage.setItem('thinkit_mvp_tour_seen_v1', '1');
    } catch {
      // ignore storage errors
    }
  };

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('thinkit_theme');
      if (saved) return saved === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('thinkit_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('thinkit_theme', 'light');
    }
  }, [isDark]);

  const toggleTheme = () => setIsDark((prev) => !prev);

  const refreshUnread = async () => {
    if (!ThinkItService.getToken()) {
      setUnreadCount(0);
      return;
    }
    const threads = await ThinkItService.getInboxThreads().catch(() => []);
    setUnreadCount(threads.reduce((acc, t) => acc + t.unreadCount, 0));
  };

  const loadEpochRef = useRef(0);

  const resetFollowingPagination = () => {
    feedEpochRef.current.following += 1;
    feedOffsetsRef.current.following = 0;
    loadingMoreRef.current.following = false;
    setLoadingMoreFeed((prev) => ({ ...prev, following: false }));
    setHasMoreFeed((prev) => ({ ...prev, following: false }));
    setLoadMoreError((prev) => ({ ...prev, following: null }));
  };

  const refreshFollowingFeed = () => {
    const epoch = loadEpochRef.current;
    const fEpoch = ++feedEpochRef.current.following;
    loadingMoreRef.current.following = false;
    setLoadingMoreFeed((prev) => ({ ...prev, following: false }));
    setLoadMoreError((prev) => ({ ...prev, following: null }));
    ThinkItService.getThoughts(false, { followingOnly: true, limit: FEED_PAGE_SIZE, offset: 0 })
      .then((rows) => {
        if (epoch !== loadEpochRef.current || fEpoch !== feedEpochRef.current.following) return;
        setFollowingPosts(rows);
        feedOffsetsRef.current.following = rows.length;
        setHasMoreFeed((prev) => ({ ...prev, following: rows.length === FEED_PAGE_SIZE }));
      })
      .catch(() => {});
  };

  const handleLoadMore = async (kind: FeedKind) => {
    if (loadingMoreRef.current[kind] || !hasMoreFeed[kind]) return;
    if (kind === 'following' && !currentUser) return;
    const epoch = loadEpochRef.current;
    const fEpoch = feedEpochRef.current[kind];
    const offset = feedOffsetsRef.current[kind];
    loadingMoreRef.current[kind] = true;
    setLoadingMoreFeed((prev) => ({ ...prev, [kind]: true }));
    setLoadMoreError((prev) => ({ ...prev, [kind]: null }));
    try {
      const page = await ThinkItService.getThoughts(kind === 'zero', {
        followingOnly: kind === 'following',
        limit: FEED_PAGE_SIZE,
        offset,
      });
      if (epoch !== loadEpochRef.current || fEpoch !== feedEpochRef.current[kind]) return;
      if (kind === 'regular') setPosts((prev) => mergeUniquePosts(prev, page));
      else if (kind === 'following') setFollowingPosts((prev) => mergeUniquePosts(prev, page));
      else setZeroRolloPosts((prev) => mergeUniquePosts(prev, page));
      feedOffsetsRef.current[kind] = offset + page.length;
      setHasMoreFeed((prev) => ({ ...prev, [kind]: page.length === FEED_PAGE_SIZE }));
    } catch (err) {
      if (epoch !== loadEpochRef.current || fEpoch !== feedEpochRef.current[kind]) return;
      setLoadMoreError((prev) => ({
        ...prev,
        [kind]: err instanceof Error && err.message ? err.message : t.feed.loadMoreError,
      }));
    } finally {
      if (epoch === loadEpochRef.current && fEpoch === feedEpochRef.current[kind]) {
        loadingMoreRef.current[kind] = false;
        setLoadingMoreFeed((prev) => ({ ...prev, [kind]: false }));
      }
    }
  };

  const loadAllData = async () => {
    const epoch = ++loadEpochRef.current;
    feedEpochRef.current.regular += 1;
    feedEpochRef.current.zero += 1;
    feedEpochRef.current.following += 1;
    loadingMoreRef.current = { regular: false, following: false, zero: false };
    setLoadingMoreFeed({ regular: false, following: false, zero: false });
    setLoadMoreError({ regular: null, following: null, zero: null });
    setIsLoadingThoughts(true);
    setFeedLoadError(null);
    try {
      const [meRes, dsRes, trRes, thRes, regularFeedRes, zeroFeedRes] = await Promise.allSettled([
        ThinkItService.getMe(),
        ThinkItService.getDataset(),
        ThinkItService.getTrends(),
        ThinkItService.getThinkers(),
        ThinkItService.getThoughts(false, { limit: FEED_PAGE_SIZE, offset: 0 }),
        ThinkItService.getThoughts(true, { limit: FEED_PAGE_SIZE, offset: 0 }),
      ]);
      if (epoch !== loadEpochRef.current) return;

      if (dsRes.status === 'fulfilled') setDatasetItems(dsRes.value);
      if (trRes.status === 'fulfilled') setTrends(trRes.value);
      if (thRes.status === 'fulfilled') setThinkers(thRes.value);
      if (regularFeedRes.status === 'fulfilled') {
        setPosts(regularFeedRes.value);
        feedOffsetsRef.current.regular = regularFeedRes.value.length;
        setHasMoreFeed((prev) => ({ ...prev, regular: regularFeedRes.value.length === FEED_PAGE_SIZE }));
      }
      if (zeroFeedRes.status === 'fulfilled') {
        setZeroRolloPosts(zeroFeedRes.value);
        feedOffsetsRef.current.zero = zeroFeedRes.value.length;
        setHasMoreFeed((prev) => ({ ...prev, zero: zeroFeedRes.value.length === FEED_PAGE_SIZE }));
      }

      const primaryFailure =
        regularFeedRes.status === 'rejected'
          ? regularFeedRes.reason
          : meRes.status === 'rejected'
            ? meRes.reason
            : null;
      if (primaryFailure !== null) {
        setFeedLoadError(
          primaryFailure instanceof Error
            ? primaryFailure.message
            : lang === 'en'
              ? 'Could not connect to the server.'
              : 'Error al conectar con el servidor.',
        );
      }

      if (meRes.status === 'fulfilled') {
        const me = meRes.value;
        setCurrentUser(me);
        if (me) {
          const [mineRes, followingRes] = await Promise.allSettled([
            ThinkItService.getMyThoughts(),
            ThinkItService.getThoughts(false, { followingOnly: true, limit: FEED_PAGE_SIZE, offset: 0 }),
          ]);
          if (epoch !== loadEpochRef.current) return;
          if (mineRes.status === 'fulfilled') setMyThoughts(mineRes.value);
          if (followingRes.status === 'fulfilled') {
            setFollowingPosts(followingRes.value);
            feedOffsetsRef.current.following = followingRes.value.length;
            setHasMoreFeed((prev) => ({ ...prev, following: followingRes.value.length === FEED_PAGE_SIZE }));
          }
          await refreshUnread();
        } else {
          setMyThoughts([]);
          setFollowingPosts([]);
          resetFollowingPagination();
          setUnreadCount(0);
        }
      }
    } finally {
      if (epoch === loadEpochRef.current) setIsLoadingThoughts(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  useEffect(() => {
    if (!isLoadingThoughts) {
      setIsSlowLoad(false);
      return;
    }
    const timer = window.setTimeout(() => setIsSlowLoad(true), 4000);
    return () => window.clearTimeout(timer);
  }, [isLoadingThoughts]);

  useEffect(() => {
    const onUnauthorized = () => {
      loadEpochRef.current += 1;
      setCurrentUser(null);
      setMyThoughts([]);
      setFollowingPosts([]);
      loadingMoreRef.current = { regular: false, following: false, zero: false };
      setLoadingMoreFeed({ regular: false, following: false, zero: false });
      resetFollowingPagination();
      setUnreadCount(0);
      setViewingProfile(null);
      setActiveTab((prev) => (prev === 'profile' ? 'feed' : prev));
      setIsAuthModalOpen(true);
    };
    window.addEventListener('thinkit:unauthorized', onUnauthorized);
    return () => window.removeEventListener('thinkit:unauthorized', onUnauthorized);
  }, []);

  const handleLogout = () => {
    loadEpochRef.current += 1;
    ThinkItService.logout();
    setCurrentUser(null);
    setMyThoughts([]);
    setFollowingPosts([]);
    setUnreadCount(0);
    if (activeTab === 'profile') setActiveTab('feed');
    if (viewingThoughtId) {
      setRouteThought(null);
      setRouteThoughtRetry((n) => n + 1);
    }
    loadAllData();
  };

  const updateAllLists = (updater: (list: ThoughtPost[]) => ThoughtPost[]) => {
    setPosts(updater);
    setZeroRolloPosts(updater);
    setFollowingPosts(updater);
    setMyThoughts(updater);
    setRouteThought((prev) => (prev ? updater([prev])[0] ?? null : null));
  };

  const handleSpark = async (postId: string) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    if (pendingSparksRef.current.has(postId)) return;
    pendingSparksRef.current.add(postId);
    updateAllLists((list) =>
      list.map((p) => {
        if (p.id !== postId) return p;
        const hasSparked = !p.hasSparked;
        return { ...p, hasSparked, sparksCount: hasSparked ? p.sparksCount + 1 : Math.max(0, p.sparksCount - 1) };
      }),
    );
    try {
      await ThinkItService.toggleSpark(postId);
    } catch {
      loadAllData();
    } finally {
      pendingSparksRef.current.delete(postId);
    }
  };

  const handleBounce = async (postId: string) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    if (pendingBouncesRef.current.has(postId)) return;
    pendingBouncesRef.current.add(postId);
    updateAllLists((list) =>
      list.map((p) => {
        if (p.id !== postId) return p;
        const hasBounced = !p.hasBounced;
        return { ...p, hasBounced, bouncesCount: hasBounced ? p.bouncesCount + 1 : Math.max(0, p.bouncesCount - 1) };
      }),
    );
    try {
      await ThinkItService.toggleBounce(postId);
    } catch {
      loadAllData();
    } finally {
      pendingBouncesRef.current.delete(postId);
    }
  };

  const handleAddNeuron = async (postId: string, text: string) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    const created = await ThinkItService.addNeuron(postId, text);
    updateAllLists((list) =>
      list.map((p) => (p.id === postId ? { ...p, comments: [...p.comments, created] } : p)),
    );
  };

  const handleSparkNeuron = async (thoughtId: string, neuronId: string) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    if (pendingNeuronSparksRef.current.has(neuronId)) return;
    pendingNeuronSparksRef.current.add(neuronId);
    try {
      const res = await ThinkItService.toggleNeuronSpark(neuronId);
      updateAllLists((list) =>
        list.map((p) =>
          p.id === thoughtId
            ? {
                ...p,
                comments: p.comments.map((c) =>
                  c.id === neuronId ? { ...c, hasSparked: res.sparked, sparksCount: res.sparksCount } : c,
                ),
              }
            : p,
        ),
      );
    } finally {
      pendingNeuronSparksRef.current.delete(neuronId);
    }
  };

  const handleEditNeuron = async (thoughtId: string, neuronId: string, text: string) => {
    const updated = await ThinkItService.updateNeuron(neuronId, text);
    updateAllLists((list) =>
      list.map((p) =>
        p.id === thoughtId
          ? {
              ...p,
              comments: p.comments.map((c) => (c.id === neuronId ? { ...c, text: updated.text } : c)),
            }
          : p,
      ),
    );
  };

  const handleDeleteNeuron = async (thoughtId: string, neuronId: string) => {
    await ThinkItService.deleteNeuron(neuronId);
    updateAllLists((list) =>
      list.map((p) =>
        p.id === thoughtId ? { ...p, comments: p.comments.filter((c) => c.id !== neuronId) } : p,
      ),
    );
  };

  const handleEditThought = async (postId: string, text: string, imageUrl?: string) => {
    await ThinkItService.updateThought(postId, {
      original_thought: text,
      ...(imageUrl !== undefined ? { image_url: imageUrl } : {}),
    });
    if (viewingThoughtId === postId) {
      ThinkItService.getThoughtById(postId).then(setRouteThought).catch(() => {});
    }
    await loadAllData();
  };

  const handleArchiveThought = async (postId: string, archive: boolean) => {
    await ThinkItService.updateThought(postId, { is_archived: archive });
    if (archive && viewingThoughtId === postId) {
      setViewingThoughtId(null);
      setRouteThought(null);
      setRouteThoughtError(null);
    }
    await loadAllData();
  };

  const handleDeleteThought = async (postId: string) => {
    await ThinkItService.deleteThought(postId);
    if (viewingThoughtId === postId) {
      setViewingThoughtId(null);
      setRouteThought(null);
      setRouteThoughtError(null);
    }
    await loadAllData();
  };

  const handleToggleFollow = async (userId: string) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    if (pendingFollowsRef.current.has(userId)) return;
    pendingFollowsRef.current.add(userId);
    try {
    const prevWasFollowing =
      thinkers.find((th) => th.id === userId)?.isFollowing ??
      (viewingProfile?.id === userId ? viewingProfile.isFollowing : undefined);
    const res = await ThinkItService.toggleFollow(userId);
    const nextFollowers = (prevCount: number) =>
      typeof res.followersCount === 'number'
        ? res.followersCount
        : res.following
          ? prevCount + 1
          : Math.max(0, prevCount - 1);

    setThinkers((prev) =>
      prev.map((th) =>
        th.id === userId ? { ...th, isFollowing: res.following, followersCount: nextFollowers(th.followersCount) } : th,
      ),
    );
    if (prevWasFollowing !== res.following) {
      setCurrentUser((prev) =>
        prev
          ? { ...prev, followingCount: Math.max(0, prev.followingCount + (res.following ? 1 : -1)) }
          : null,
      );
    }
    if (viewingProfile?.id === userId) {
      setViewingProfile((prev) =>
        prev ? { ...prev, isFollowing: res.following, followersCount: nextFollowers(prev.followersCount) } : null,
      );
    }
    updateAllLists((list) =>
      list.map((post) =>
        post.author.id === userId
          ? {
              ...post,
              author: {
                ...post.author,
                isFollowing: res.following,
                followersCount: nextFollowers(post.author.followersCount),
              },
            }
          : post,
      ),
    );
    refreshFollowingFeed();
    } finally {
      pendingFollowsRef.current.delete(userId);
    }
  };

  const handlePublishThought = async (payload: {
    original_thought: string;
    mood_tag: string;
    cross_type: CrossType;
    cross_source?: string;
    cross_quote?: string;
    transformed_output?: string;
    output_format: AIOutputFormat;
    image_url?: string;
    is_private: boolean;
  }) => {
    await ThinkItService.createThought({ ...payload, is_zero_rollo: false, is_anonymous: false });
    await loadAllData();
  };

  const handleAddZeroRolloPost = async (payload: {
    original_thought: string;
    is_anonymous: boolean;
    transformed_output: string;
  }) => {
    await ThinkItService.createThought({
      original_thought: payload.original_thought,
      mood_tag: '🧘 Calma',
      cross_type: 'none',
      transformed_output: payload.transformed_output,
      output_format: 'action',
      is_zero_rollo: true,
      is_anonymous: payload.is_anonymous,
      is_private: false,
    });
    await loadAllData();
  };

  useEffect(() => {
    if (!safetyNotice) return;
    const timer = window.setTimeout(() => setSafetyNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [safetyNotice]);

  useEffect(() => {
    if (handledAuthLinkRef.current) return;
    handledAuthLinkRef.current = true;

    ThinkItService.getAuthCapabilities()
      .then((cap) => setEmailEnabled(cap.email_enabled))
      .catch(() => setEmailEnabled(false));

    const params = new URLSearchParams(window.location.search);
    const resetToken = params.get('reset_token');
    const verifyToken = params.get('verify_token');
    if (resetToken || verifyToken) {
      params.delete('reset_token');
      params.delete('verify_token');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }

    if (resetToken) {
      setPendingResetToken(resetToken);
      setIsAuthModalOpen(true);
    } else if (verifyToken) {
      ThinkItService.verifyEmail(verifyToken)
        .then((res) => {
          setSafetyNotice({ tone: 'ok', text: res.message });
          if (!ThinkItService.getToken()) setIsAuthModalOpen(true);
          else void loadAllData();
        })
        .catch((err) => {
          setSafetyNotice({
            tone: 'err',
            text: err instanceof Error ? err.message : 'El enlace de verificación es inválido o ha expirado.',
          });
        });
    }
  }, []);

  const removeUserFromFeeds = (userId: string) => {
    const keep = (p: ThoughtPost) => Boolean(p.isAnonymous || p.author.id !== userId);
    setPosts((prev) => prev.filter(keep));
    setFollowingPosts((prev) => prev.filter(keep));
    setZeroRolloPosts((prev) => prev.filter(keep));
    setRouteThought((prev) => (prev && !keep(prev) ? null : prev));
    if (viewingThoughtId && cachedRouteThought && !keep(cachedRouteThought)) {
      setViewingThoughtId(null);
    }
  };

  const handleReportThought = (post: ThoughtPost) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    setReportTarget({
      targetType: 'thought',
      targetId: post.id,
      label: post.isAnonymous
        ? lang === 'en' ? 'this anonymous thought' : 'este pensamiento anónimo'
        : post.author.handle,
    });
  };

  const handleReportUser = (user: ThinkerUser) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    if (user.id === currentUser.id) return;
    setReportTarget({ targetType: 'user', targetId: user.id, label: user.handle });
  };

  const handleMuteUser = async (user: ThinkerUser) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    if (user.id === 'anon' || user.id === currentUser.id) return;
    try {
      await ThinkItService.muteUser(user.id);
      removeUserFromFeeds(user.id);
      setSafetyNotice({
        tone: 'ok',
        text: lang === 'en'
          ? `Muted ${user.handle}. Manage this anytime in Feedback & Safety.`
          : `Silenciaste a ${user.handle}. Puedes revertirlo en Feedback y Ayuda.`,
      });
      void loadAllData();
    } catch (err) {
      setSafetyNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : lang === 'en' ? 'Could not mute account.' : 'No se pudo silenciar la cuenta.',
      });
    }
  };

  const handleBlockUser = async (user: ThinkerUser) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    if (user.id === 'anon' || user.id === currentUser.id) return;
    try {
      await ThinkItService.blockUser(user.id);
      removeUserFromFeeds(user.id);
      if (viewingProfile?.id === user.id) setViewingProfile(null);
      setSafetyNotice({
        tone: 'ok',
        text: lang === 'en'
          ? `Blocked ${user.handle}. Manage this anytime in Feedback & Safety.`
          : `Bloqueaste a ${user.handle}. Puedes gestionarlo en Feedback y Ayuda.`,
      });
      void loadAllData();
    } catch (err) {
      setSafetyNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : lang === 'en' ? 'Could not block account.' : 'No se pudo bloquear la cuenta.',
      });
    }
  };

  const activeFeedKind: FeedKind = activeTab === 'feed' && feedSubTab === 'siguiendo' ? 'following' : 'regular';
  const feedSource = activeFeedKind === 'following' ? followingPosts : posts;
  const displayedPosts = feedSource.filter((post) => {
    if (post.author.isDemo) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchThought = post.originalThought.toLowerCase().includes(q);
      const matchAuthor = post.author.name.toLowerCase().includes(q) || post.author.handle.toLowerCase().includes(q);
      const matchSynthesis = post.aiSynthesizedOutput?.toLowerCase().includes(q);
      const matchSource = post.crossedWith?.sourceName.toLowerCase().includes(q);
      if (!matchThought && !matchAuthor && !matchSynthesis && !matchSource) return false;
    }
    if (activeTab === 'cruce-ia') return !!post.crossedWith;
    return true;
  });

  const privatePosts = myThoughts.filter((p) => p.isPrivate && !p.isArchived);
  const hasRouteOverlay = Boolean(viewingProfile || pendingProfileHandle || viewingThoughtId);

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-indigo-500 selection:text-white transition-colors duration-200">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-12 min-h-screen">
        <Sidebar
          currentUser={currentUser}
          activeTab={activeTab}
          unreadCount={unreadCount}
          onSelectTab={(tab) => {
            setViewingProfile(null);
            setActiveTab(tab);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenAuthModal={() => setIsAuthModalOpen(true)}
          onLogout={handleLogout}
          onComposeClick={() => {
            setViewingProfile(null);
            setActiveTab('feed');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          onOpenTour={() => setIsTourOpen(true)}
          canInstall={!!installPrompt}
          appleInstallMode={appleInstallMode}
          onInstallApp={async () => {
            if (!installPrompt) return;
            await installPrompt.prompt();
          }}
          onOpenLegal={(doc) => setLegalDoc(doc)}
        />

        <main className={`col-span-1 md:col-span-9 ${activeTab === 'inbox' && !hasRouteOverlay ? 'md:h-screen md:overflow-hidden' : 'lg:col-span-6 border-r border-slate-200/80 dark:border-slate-800 min-h-screen pb-24 md:pb-12'} min-w-0 bg-white dark:bg-slate-900 transition-colors duration-200`}>
          <div className="md:hidden sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 py-2.5 flex items-center justify-between gap-3">
            <div onClick={() => { setViewingProfile(null); setActiveTab('feed'); }} className="cursor-pointer">
              <Logo size="sm" showSlogan={false} />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => { setViewingProfile(null); setActiveTab('inbox'); }}
                className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                title={t.header.messages}
              >
                <MessageSquare className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-indigo-600 text-white text-[9px] font-black flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              {currentUser ? (
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(true)}
                  aria-label={t.drawer.menuLabel}
                  className="flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 cursor-pointer"
                >
                  <Avatar
                    src={currentUser.avatar}
                    name={currentUser.name}
                    className="w-7 h-7 rounded-xl ring-2 ring-indigo-500/20"
                  />
                  <Menu className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setIsAuthModalOpen(true)}
                    className="px-3.5 py-2 md:py-1.5 rounded-xl text-[13px] md:text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{t.header.login}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(true)}
                    aria-label={t.drawer.menuLabel}
                    className="p-2 rounded-xl text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 cursor-pointer"
                  >
                    <Menu className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {emailEnabled === true && currentUser && currentUser.emailVerified === false && (
            <div className="mx-3.5 mt-3 sm:mx-6 flex items-center justify-between gap-3 flex-wrap rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/90 dark:bg-amber-950/40 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
              <span>
                {lang === 'en'
                  ? 'Please verify your email address using the link we sent you.'
                  : 'Confirma tu correo electrónico con el enlace que te enviamos.'}
              </span>
              {currentUser.email && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await ThinkItService.resendVerification(currentUser.email!, lang);
                      setSafetyNotice({ tone: 'ok', text: res.message });
                    } catch (err) {
                      setSafetyNotice({
                        tone: 'err',
                        text: err instanceof Error ? err.message : lang === 'en' ? 'Could not resend email.' : 'No se pudo reenviar el correo.',
                      });
                    }
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold transition cursor-pointer shrink-0"
                >
                  {lang === 'en' ? 'Resend link' : 'Reenviar enlace'}
                </button>
              )}
            </div>
          )}

          <LazyBoundary
            variant="page"
            resetKey={`${viewingThoughtId ?? ''}|${viewingProfile?.id ?? pendingProfileHandle ?? ''}|${activeTab}`}
          >
          {viewingThoughtId ? (
            <ThoughtDetailView
              post={cachedRouteThought}
              isLoading={routeThoughtLoading && !cachedRouteThought}
              error={routeThoughtError}
              onBack={() => setViewingProfile(null)}
              onRetry={() => setRouteThoughtRetry((n) => n + 1)}
              onSpark={handleSpark}
              onBounce={handleBounce}
              onAddNeuron={handleAddNeuron}
              onOpenProfile={(u) => setViewingProfile(u)}
              onShareThought={(p) => setSharePost(p)}
              onEditThought={handleEditThought}
              onArchiveThought={handleArchiveThought}
              onDeleteThought={handleDeleteThought}
              onSparkNeuron={handleSparkNeuron}
              onEditNeuron={handleEditNeuron}
              onDeleteNeuron={handleDeleteNeuron}
              onReportThought={handleReportThought}
              onMuteUser={handleMuteUser}
              onBlockUser={handleBlockUser}
            />
          ) : pendingProfileHandle && !viewingProfile ? (
            <div className="px-3.5 py-6 sm:p-6 md:p-8 max-w-2xl mx-auto space-y-4">
              <button
                type="button"
                onClick={() => setViewingProfile(null)}
                className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{lang === 'en' ? 'Back' : 'Volver'}</span>
              </button>
              {profileRouteError ? (
                <div
                  role="alert"
                  className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3"
                >
                  <p className="font-heading font-black text-base text-slate-900 dark:text-white">
                    {lang === 'en' ? 'Profile not available' : 'Perfil no disponible'}
                  </p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{profileRouteError}</p>
                  <button
                    type="button"
                    onClick={() => setProfileRouteRetry((n) => n + 1)}
                    className="min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer"
                  >
                    {lang === 'en' ? 'Try again' : 'Reintentar'}
                  </button>
                </div>
              ) : (
                <div role="status" aria-label={lang === 'en' ? 'Loading profile' : 'Cargando perfil'} className="space-y-4">
                  <div className="h-36 rounded-3xl bg-slate-100 dark:bg-slate-800/70 motion-safe:animate-pulse" />
                  <div className="h-24 rounded-3xl bg-slate-100 dark:bg-slate-800/70 motion-safe:animate-pulse" />
                </div>
              )}
            </div>
          ) : viewingProfile ? (
            <ProfileView
              user={viewingProfile}
              currentUser={currentUser}
              posts={currentUser && viewingProfile.id === currentUser.id ? myThoughts : posts}
              onBack={() => setViewingProfile(null)}
              onToggleFollow={handleToggleFollow}
              onMessageUser={handleMessageUser}
              onUpdateCurrentUser={(updated) => setCurrentUser(updated)}
              onAccountDeleted={handleLogout}
              onSpark={handleSpark}
              onBounce={handleBounce}
              onAddNeuron={handleAddNeuron}
              onOpenProfile={(u) => setViewingProfile(u)}
              onShareThought={(p) => setSharePost(p)}
              onEditThought={handleEditThought}
              onArchiveThought={handleArchiveThought}
              onDeleteThought={handleDeleteThought}
              onSparkNeuron={handleSparkNeuron}
              onEditNeuron={handleEditNeuron}
              onDeleteNeuron={handleDeleteNeuron}
              onReportUser={handleReportUser}
              onReportThought={handleReportThought}
              onMuteUser={handleMuteUser}
              onBlockUser={handleBlockUser}
            />
          ) : activeTab === 'profile' && currentUser ? (
            <ProfileView
              user={currentUser}
              currentUser={currentUser}
              posts={myThoughts}
              onBack={() => setActiveTab('feed')}
              onToggleFollow={handleToggleFollow}
              onUpdateCurrentUser={(updated) => setCurrentUser(updated)}
              onAccountDeleted={handleLogout}
              onSpark={handleSpark}
              onBounce={handleBounce}
              onAddNeuron={handleAddNeuron}
              onOpenProfile={(u) => setViewingProfile(u)}
              onShareThought={(p) => setSharePost(p)}
              onEditThought={handleEditThought}
              onArchiveThought={handleArchiveThought}
              onDeleteThought={handleDeleteThought}
              onSparkNeuron={handleSparkNeuron}
              onEditNeuron={handleEditNeuron}
              onDeleteNeuron={handleDeleteNeuron}
              onReportThought={handleReportThought}
              onMuteUser={handleMuteUser}
              onBlockUser={handleBlockUser}
            />
          ) : activeTab === 'daily' ? (
            <DailyThinkSection
              currentUser={currentUser}
              thinkers={thinkers}
              privatePosts={privatePosts}
              onOpenAuthModal={() => setIsAuthModalOpen(true)}
              onSentToInbox={refreshUnread}
              onPromotedToFeed={async () => {
                await loadAllData();
                setActiveTab('feed');
                setFeedSubTab('para-ti');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onSpark={handleSpark}
              onBounce={handleBounce}
              onAddNeuron={handleAddNeuron}
              onOpenProfile={(u) => setViewingProfile(u)}
              onShareThought={(p) => setSharePost(p)}
              onEditThought={handleEditThought}
              onArchiveThought={handleArchiveThought}
              onDeleteThought={handleDeleteThought}
              onSparkNeuron={handleSparkNeuron}
              onEditNeuron={handleEditNeuron}
              onDeleteNeuron={handleDeleteNeuron}
            />
          ) : activeTab === 'cero-rollo' ? (
            <ZeroRolloSection
              currentUser={currentUser}
              zeroRolloPosts={zeroRolloPosts.filter((p) => !p.author.isDemo)}
              onAddZeroRolloPost={handleAddZeroRolloPost}
              onRequireAuth={() => setIsAuthModalOpen(true)}
              onSpark={handleSpark}
              onBounce={handleBounce}
              onAddNeuron={handleAddNeuron}
              onOpenProfile={(u) => setViewingProfile(u)}
              onShareThought={(p) => setSharePost(p)}
              onEditThought={handleEditThought}
              onArchiveThought={handleArchiveThought}
              onDeleteThought={handleDeleteThought}
              onSparkNeuron={handleSparkNeuron}
              onEditNeuron={handleEditNeuron}
              onDeleteNeuron={handleDeleteNeuron}
              onReportThought={handleReportThought}
              onMuteUser={handleMuteUser}
              onBlockUser={handleBlockUser}
              hasMore={hasMoreFeed.zero}
              isLoadingMore={loadingMoreFeed.zero}
              loadMoreError={loadMoreError.zero}
              onLoadMore={() => void handleLoadMore('zero')}
            />
          ) : activeTab === 'inbox' ? (
            <InboxSection key={currentUser?.id ?? 'anon'}
              currentUser={currentUser}
              onOpenAuthModal={() => setIsAuthModalOpen(true)}
              onThreadsUpdated={refreshUnread}
              initialUser={inboxTargetUser}
              onInitialUserConsumed={() => setInboxTargetUser(null)}
            />
          ) : activeTab === 'demos' ? (
            <DemoSection
              key={currentUser?.id ?? 'anon'}
              currentUser={currentUser}
              onRequireAuth={() => setIsAuthModalOpen(true)}
              onOpenProfile={(u) => setViewingProfile(u)}
              onShareThought={(p) => setSharePost(p)}
              onReportThought={handleReportThought}
              onMuteUser={handleMuteUser}
              onBlockUser={handleBlockUser}
            />
          ) : activeTab === 'feedback' ? (
            <FeedbackSection
              currentUser={currentUser}
              onOpenAuthModal={() => setIsAuthModalOpen(true)}
              onOpenLegal={(doc) => setLegalDoc(doc)}
              onRelationsChanged={() => {
                void loadAllData();
              }}
            />
          ) : activeTab === 'thinkers' ? (
            <div className="px-3.5 py-4 sm:p-6 md:p-8 space-y-5 md:space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-xl font-black font-heading text-slate-900 dark:text-white">
                    {t.thinkersSection.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t.thinkersSection.subtitle}
                  </p>
                </div>
                <button
                  onClick={() => setIsInviteModalOpen(true)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-indigo-600/20 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{t.thinkersSection.inviteBtn}</span>
                </button>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={thinkersSearch}
                  onChange={(e) => setThinkersSearch(e.target.value)}
                  placeholder={t.thinkersSection.searchPlaceholder}
                  className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700 rounded-2xl pl-10 pr-9 py-2.5 text-base md:text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                />
                {thinkersSearch && (
                  <button
                    type="button"
                    onClick={() => setThinkersSearch('')}
                    aria-label={t.feed.clearSearch}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {(() => {
                const q = thinkersSearch.trim().toLowerCase();
                const visibleDirThinkers = thinkers.filter((th) => {
                  if (th.id === currentUser?.id || th.isDemo) return false;
                  const cname = (th.name || '').trim().toLowerCase();
                  const chandle = (th.handle || '').trim().toLowerCase();
                  if (!cname || cname === 'string' || chandle === '@string' || chandle === 'string') return false;
                  if (!q) return true;
                  return (
                    cname.includes(q) ||
                    chandle.includes(q) ||
                    (th.bio || '').toLowerCase().includes(q) ||
                    (th.roleTag || '').toLowerCase().includes(q)
                  );
                });
                if (visibleDirThinkers.length === 0) {
                  return (
                    <div className="text-center py-12 bg-slate-50/70 dark:bg-slate-800/40 rounded-3xl border border-slate-200/70 dark:border-slate-800 p-6 space-y-2">
                      <Users className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                      <p className="text-xs text-slate-500 dark:text-slate-400">{t.thinkersSection.noSearchResults}</p>
                    </div>
                  );
                }
                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {visibleDirThinkers.map((th) => (
                    <div
                      key={th.id}
                      className="p-5 rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 shadow-xs hover:shadow-md transition space-y-3"
                    >
                      <div className="flex items-center gap-3" title={th.isDemo ? t.demo.tooltip : undefined}>
                        <DemoAvatarWrap isDemo={th.isDemo}>
                          <Avatar src={th.avatar} name={th.name} onClick={() => setViewingProfile(th)} className="w-12 h-12 rounded-2xl shrink-0 cursor-pointer ring-2 ring-indigo-500/10 hover:ring-indigo-500 transition" />
                        </DemoAvatarWrap>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <p
                              onClick={() => setViewingProfile(th)}
                              className="font-black text-base md:text-sm text-slate-800 dark:text-slate-100 truncate hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
                            >
                              {th.name}
                            </p>
                            <DemoBadge isDemo={th.isDemo} compact />
                          </div>
                          <p className="text-[13px] md:text-xs text-slate-400 truncate">{th.handle}</p>
                          {th.roleTag && (
                            <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full font-semibold inline-block mt-0.5">
                              {getRoleTagLabel(th.roleTag, lang)}
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-[13.5px] md:text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">{th.bio}</p>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[13px] md:text-xs">
                        <span className="text-slate-400 font-medium">{th.followersCount} {pluralize(th.followersCount, t.profile.statThinkerSingular, t.profile.statThinkers)}</span>
                        <button
                          onClick={() => handleToggleFollow(th.id)}
                          className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1 cursor-pointer ${
                            th.isFollowing
                              ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                              : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60'
                          }`}
                        >
                          {th.isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                          <span>{th.isFollowing ? t.thinkersSection.following : t.thinkersSection.follow}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                  </div>
                );
              })()}
            </div>
          ) : (
            <div>
              <div className="sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 md:px-6 py-3 md:py-3.5 z-20 flex items-center justify-between">
                <div className="flex items-center gap-6 text-[15.5px] md:text-sm font-bold">
                  <button
                    onClick={() => { setFeedSubTab('para-ti'); setSearchQuery(''); }}
                    className={`pb-1 transition font-heading cursor-pointer ${
                      feedSubTab === 'para-ti'
                        ? 'text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600 dark:border-indigo-400 font-extrabold'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    {t.feed.forYou}
                  </button>
                  <button
                    onClick={() => {
                      setFeedSubTab('siguiendo');
                      setSearchQuery('');
                      if (currentUser) {
                        refreshFollowingFeed();
                      }
                    }}
                    className={`pb-1 transition font-heading cursor-pointer ${
                      feedSubTab === 'siguiendo'
                        ? 'text-indigo-600 dark:text-indigo-400 border-b-2 border-indigo-600 dark:border-indigo-400 font-extrabold'
                        : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                    }`}
                  >
                    {t.feed.following}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={loadAllData}
                    disabled={isLoadingThoughts}
                    className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer"
                    title={t.header.refresh}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingThoughts ? 'animate-spin text-indigo-600 dark:text-indigo-400' : ''}`} />
                  </button>

                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg cursor-pointer"
                    >
                      {t.thinkersSection.clearPrefix} "{searchQuery}" ✕
                    </button>
                  )}
                </div>
              </div>

              <div className="lg:hidden px-3 sm:px-4 pt-3 pb-1">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.feed.mobileSearchPlaceholder}
                    className="w-full bg-slate-50 dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700 rounded-2xl pl-10 pr-9 py-2.5 text-base md:text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label={t.feed.clearSearch}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="px-2.5 py-3 sm:p-4 md:p-6 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40">
                <ThoughtComposer
                  currentUser={currentUser}
                  thinkers={thinkers}
                  datasetItems={datasetItems}
                  posts={posts}
                  onPublish={handlePublishThought}
                  onRequireAuth={() => setIsAuthModalOpen(true)}
                />
              </div>

              <div className="px-2.5 py-3 sm:p-4 md:p-6 space-y-3.5 md:space-y-4">
                {feedLoadError && displayedPosts.length > 0 && (
                  <div
                    role="alert"
                    className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/90 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200"
                  >
                    <span className="leading-snug">{feedLoadError}</span>
                    <button
                      type="button"
                      onClick={() => loadAllData()}
                      className="shrink-0 min-h-[40px] px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold transition cursor-pointer"
                    >
                      {lang === 'en' ? 'Retry' : 'Reintentar'}
                    </button>
                  </div>
                )}
                {isLoadingThoughts && displayedPosts.length === 0 ? (
                  <div
                    aria-busy="true"
                    aria-label={lang === 'en' ? 'Loading thoughts' : 'Cargando pensamientos'}
                    className="space-y-3.5 md:space-y-4"
                  >
                    {isSlowLoad && (
                      <p className="text-center text-xs text-slate-600 dark:text-slate-400 py-1">
                        {lang === 'en'
                          ? 'Waking up the server, this may take a few seconds…'
                          : 'El servidor está despertando, esto puede tardar unos segundos…'}
                      </p>
                    )}
                    {[0, 1, 2].map((idx) => (
                      <div
                        key={idx}
                        className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3 motion-safe:animate-pulse"
                      >
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-full bg-slate-200 dark:bg-slate-800" />
                          <div className="space-y-1.5 flex-1 max-w-[180px]">
                            <div className="h-3 rounded-md bg-slate-200 dark:bg-slate-800 w-3/4" />
                            <div className="h-2.5 rounded-md bg-slate-200/80 dark:bg-slate-800/80 w-1/2" />
                          </div>
                        </div>
                        <div className="space-y-2 pt-1">
                          <div className="h-3 rounded-md bg-slate-200/90 dark:bg-slate-800/90 w-full" />
                          <div className="h-3 rounded-md bg-slate-200/90 dark:bg-slate-800/90 w-5/6" />
                          <div className="h-3 rounded-md bg-slate-200/80 dark:bg-slate-800/80 w-2/3" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : feedLoadError && displayedPosts.length === 0 ? (
                  <div
                    role="alert"
                    className="text-center py-14 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-8 space-y-3"
                  >
                    <RefreshCw className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto" />
                    <h4 className="font-heading font-black text-slate-800 dark:text-slate-200 text-sm">
                      {lang === 'en' ? 'Could not load the feed' : 'No se pudo cargar el feed'}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                      {feedLoadError}
                    </p>
                    <button
                      type="button"
                      onClick={() => loadAllData()}
                      className="mt-2 min-h-[44px] px-5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition cursor-pointer"
                    >
                      {lang === 'en' ? 'Retry' : 'Reintentar'}
                    </button>
                  </div>
                ) : displayedPosts.length === 0 ? (
                  <div className="text-center py-16 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-8 space-y-3">
                    <Sparkles className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto" />
                    <h4 className="font-heading font-black text-slate-800 dark:text-slate-200 text-sm">
                      {feedSubTab === 'siguiendo' && !searchQuery
                        ? t.feed.emptyFollowingTitle
                        : t.feed.emptySearchTitle}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                      {searchQuery
                        ? `${t.feed.searchEmptyPrefix} "${searchQuery}". ${t.feed.searchEmptySuffix}`
                        : feedSubTab === 'siguiendo'
                          ? currentUser
                            ? t.feed.emptyFollowingLogged
                            : t.feed.emptyFollowingGuest
                          : t.feed.emptyDefault}
                    </p>
                    {feedSubTab === 'siguiendo' && !searchQuery && (
                      <button
                        onClick={() => setFeedSubTab('para-ti')}
                        className="mt-2 px-4 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition cursor-pointer"
                      >
                        {t.feed.exploreForYou}
                      </button>
                    )}
                  </div>
                ) : (
                  displayedPosts.map((post) => (
                    <ThoughtCard
                      key={post.id}
                      post={post}
                      onSpark={handleSpark}
                      onBounce={handleBounce}
                      onAddNeuron={handleAddNeuron}
                      onOpenProfile={(u) => setViewingProfile(u)}
                      onOpenThought={openThought}
                      onShareThought={(p) => setSharePost(p)}
                      onEditThought={handleEditThought}
                      onArchiveThought={handleArchiveThought}
                      onDeleteThought={handleDeleteThought}
                      onSparkNeuron={handleSparkNeuron}
                      onEditNeuron={handleEditNeuron}
                      onDeleteNeuron={handleDeleteNeuron}
                      onReportThought={handleReportThought}
                      onMuteUser={handleMuteUser}
                      onBlockUser={handleBlockUser}
                    />
                  ))
                )}
                {!isLoadingThoughts &&
                  !(feedLoadError && displayedPosts.length === 0) &&
                  hasMoreFeed[activeFeedKind] &&
                  (displayedPosts.length > 0 || Boolean(searchQuery.trim()) || activeTab === 'cruce-ia') && (
                    <div className="flex flex-col items-center gap-2 pt-2">
                      {loadMoreError[activeFeedKind] && (
                        <p role="alert" className="text-xs text-rose-600 dark:text-rose-400 text-center">
                          {loadMoreError[activeFeedKind]}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleLoadMore(activeFeedKind)}
                        disabled={loadingMoreFeed[activeFeedKind]}
                        className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-sm transition inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                      >
                        {loadingMoreFeed[activeFeedKind] && (
                          <RefreshCw className="w-3.5 h-3.5 motion-safe:animate-spin" aria-hidden="true" />
                        )}
                        <span>{loadingMoreFeed[activeFeedKind] ? t.feed.loadingMore : t.feed.loadMore}</span>
                      </button>
                    </div>
                  )}
              </div>
            </div>
          )}
          </LazyBoundary>
        </main>

        {!(activeTab === 'inbox' && !hasRouteOverlay) && (
          <RightSidebar
            suggestedThinkers={thinkers}
            trends={trends}
            currentUserId={currentUser?.id}
            onToggleFollow={handleToggleFollow}
            onOpenInviteModal={() => setIsInviteModalOpen(true)}
            onOpenProfile={(u) => setViewingProfile(u)}
            onSearchChange={(q) => {
              setSearchQuery(q);
              setViewingProfile(null);
              setActiveTab('feed');
            }}
            searchQuery={searchQuery}
          />
        )}
      </div>

      <MobileNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab === 'profile' && !currentUser) {
            setIsAuthModalOpen(true);
            return;
          }
          setViewingProfile(null);
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onComposeClick={() => {
          setViewingProfile(null);
          setActiveTab('feed');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <LazyBoundary
        variant="modal"
        onDismiss={() => {
          setIsTourOpen(false);
          setIsInviteModalOpen(false);
          setIsAuthModalOpen(false);
          setPendingResetToken(null);
          setSharePost(null);
          setReportTarget(null);
          setLegalDoc(null);
        }}
      >
        {isTourOpen && <OnboardingTourModal
        isOpen={isTourOpen}
        onClose={handleCloseTour}
        onNavigateTab={(tab) => {
          setViewingProfile(null);
          setActiveTab(tab);
        }}
      />}
        {isInviteModalOpen && <InviteModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        currentUser={currentUser}
      />}
        {isAuthModalOpen && <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          setPendingResetToken(null);
        }}
        onSuccess={(user) => {
          setCurrentUser(user);
          loadAllData();
        }}
        onOpenLegal={(doc) => setLegalDoc(doc)}
        onOpenFeedback={() => {
          setIsAuthModalOpen(false);
          setPendingResetToken(null);
          setViewingProfile(null);
          setActiveTab('feedback');
        }}
        resetToken={pendingResetToken}
        onClearResetToken={() => setPendingResetToken(null)}
        emailEnabled={emailEnabled}
      />}
        {sharePost && <ShareModal
        post={sharePost}
        thinkers={thinkers}
        currentUser={currentUser}
        onClose={() => setSharePost(null)}
        onRequireAuth={() => setIsAuthModalOpen(true)}
        onSentToInbox={refreshUnread}
      />}
        {reportTarget && <SafetyReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmitted={() =>
          setSafetyNotice({
            tone: 'ok',
            text: lang === 'en'
              ? 'Report submitted. Thank you for helping keep Think it calm.'
              : 'Reporte enviado. Gracias por ayudar a mantener Think it seguro.',
          })
        }
      />}
        {legalDoc && <LegalModal
        doc={legalDoc}
        onChangeDoc={(doc) => setLegalDoc(doc)}
        onClose={() => setLegalDoc(null)}
        onOpenFeedback={() => {
          setLegalDoc(null);
          setIsAuthModalOpen(false);
          setIsMobileMenuOpen(false);
          setViewingProfile(null);
          setActiveTab('feedback');
        }}
      />}
      </LazyBoundary>

      {safetyNotice && (
        <div
          role={safetyNotice.tone === 'err' ? 'alert' : 'status'}
          aria-live="polite"
          className={`fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[70] max-w-[92vw] sm:max-w-md flex items-center gap-2.5 px-4 py-3 rounded-2xl border shadow-xl text-xs font-semibold ${
            safetyNotice.tone === 'err'
              ? 'bg-rose-50 dark:bg-rose-950 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              : 'bg-slate-900 dark:bg-slate-800 border-slate-700 text-white'
          }`}
        >
          {safetyNotice.tone === 'err' ? (
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          )}
          <span className="leading-snug">{safetyNotice.text}</span>
          <button
            type="button"
            aria-label={lang === 'en' ? 'Dismiss' : 'Cerrar aviso'}
            onClick={() => setSafetyNotice(null)}
            className="p-1 rounded-lg opacity-75 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {isMobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setIsMobileMenuOpen(false)} />
          <div className="relative z-10 w-80 max-w-[85vw] h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between overflow-y-auto shadow-2xl">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5 min-w-0">
                  {currentUser ? (
                    <>
                      <Avatar src={currentUser.avatar} name={currentUser.name} className="w-10 h-10 rounded-xl shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-black text-slate-900 dark:text-white truncate">{currentUser.name}</p>
                        <p className="text-[11px] text-slate-400 truncate">{currentUser.handle}</p>
                      </div>
                    </>
                  ) : (
                    <div>
                      <p className="text-sm font-black text-slate-900 dark:text-white">{t.drawer.guestName}</p>
                      <p className="text-[11px] text-slate-400">{t.drawer.guestSub}</p>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label={t.drawer.close}
                  className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                {currentUser ? (
                  <button
                    type="button"
                    onClick={() => { setIsMobileMenuOpen(false); setViewingProfile(null); setActiveTab('profile'); }}
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <User className="w-4 h-4 text-indigo-500" />
                    <span>{t.nav.profile}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => { setIsMobileMenuOpen(false); setIsAuthModalOpen(true); }}
                    className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-bold bg-indigo-600 text-white cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{t.sidebar.login}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => { setIsMobileMenuOpen(false); setViewingProfile(null); setActiveTab('thinkers'); }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Users className="w-4 h-4 text-indigo-500" />
                  <span>{t.nav.thinkers}</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setIsMobileMenuOpen(false); setIsInviteModalOpen(true); }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-emerald-500" />
                  <span>{t.drawer.inviteBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setIsMobileMenuOpen(false); setIsTourOpen(true); }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4 text-indigo-500" />
                  <span>{t.sidebar.tour}</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setIsMobileMenuOpen(false); setViewingProfile(null); setActiveTab('demos'); }}
                  className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <FlaskConical className="w-4 h-4 text-indigo-500" />
                  <span>{t.nav.demos}</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setIsMobileMenuOpen(false); setViewingProfile(null); setActiveTab('feedback'); }}
                  className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <LifeBuoy className="w-4 h-4 text-emerald-500" />
                  <span>{lang === 'en' ? 'Feedback & Safety' : 'Feedback y Ayuda'}</span>
                </button>

                {(installPrompt || appleInstallMode) && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        if (installPrompt) {
                          await installPrompt.prompt();
                          setIsMobileMenuOpen(false);
                        } else {
                          setShowAppleInstallHint((v) => !v);
                        }
                      }}
                      className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>{t.drawer.installApp}</span>
                    </button>
                    {showAppleInstallHint && !installPrompt && appleInstallMode && (
                      <p className="text-[11px] leading-snug text-emerald-800 dark:text-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/50 rounded-2xl px-3 py-2">
                        {appleInstallMode === 'ios' ? t.drawer.installIosHint : t.drawer.installMacSafariHint}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={toggleLang}
                  className="flex items-center justify-center gap-1.5 px-3 py-3 rounded-2xl text-sm font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 text-indigo-500" />
                  <span>{lang.toUpperCase()}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="flex items-center justify-center gap-1.5 px-3 py-3 rounded-2xl text-sm font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {isDark ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-500" />}
                  <span>{isDark ? t.drawer.light : t.drawer.dark}</span>
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-center gap-3 text-xs text-slate-600 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => setLegalDoc('terms')}
                  className="min-h-[44px] px-2 hover:text-indigo-600 dark:hover:text-indigo-300 underline-offset-2 hover:underline cursor-pointer"
                >
                  {lang === 'en' ? 'Terms' : 'Términos'}
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => setLegalDoc('privacy')}
                  className="min-h-[44px] px-2 hover:text-indigo-600 dark:hover:text-indigo-300 underline-offset-2 hover:underline cursor-pointer"
                >
                  {lang === 'en' ? 'Privacy' : 'Privacidad'}
                </button>
              </div>
              {currentUser && (
              <button
                type="button"
                onClick={() => { setIsMobileMenuOpen(false); handleLogout(); }}
                className="w-full mt-4 flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-sm font-bold bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200/80 dark:border-rose-900/60 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{t.sidebar.logout}</span>
              </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}