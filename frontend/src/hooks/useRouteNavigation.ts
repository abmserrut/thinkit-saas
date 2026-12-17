import { useCallback, useEffect, useRef, useState } from 'react';
import type { ThinkerUser, ThoughtPost } from '../types';
import type { AppTab } from '../components/Sidebar';
import type { LegalDoc } from '../components/LegalModal';
import { buildRoutePath, normalizePathname, parseRoute, type ParsedRoute } from '../utils/routes';
import { ThinkItService } from '../services/thinkItService';

export interface UseRouteNavigationOptions {
  posts: ThoughtPost[];
  followingPosts: ThoughtPost[];
  zeroRolloPosts: ThoughtPost[];
  myThoughts: ThoughtPost[];
  currentUserId: string | null;
}

export function useRouteNavigation({
  posts,
  followingPosts,
  zeroRolloPosts,
  myThoughts,
  currentUserId,
}: UseRouteNavigationOptions) {
  const [initialRoute] = useState<ParsedRoute>(() => parseRoute(window.location.pathname));
  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    initialRoute.kind === 'tab' ? initialRoute.tab : 'feed',
  );
  const [isLanding, setIsLanding] = useState<boolean>(() => initialRoute.kind === 'landing');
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
  const [legalDoc, setLegalDoc] = useState<LegalDoc | null>(() =>
    initialRoute.kind === 'legal' ? initialRoute.doc : null,
  );

  const replaceNextRouteRef = useRef(false);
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
        if (next) setIsLanding(false);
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
    setIsLanding(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const enterLanding = useCallback((options?: { replace?: boolean }) => {
    setViewingProfileState(null);
    setPendingProfileHandle(null);
    setProfileRouteError(null);
    setViewingThoughtId(null);
    setRouteThought(null);
    setRouteThoughtError(null);
    setRouteThoughtRetry(0);
    setLegalDoc(null);
    setIsLanding(true);
    if (options?.replace) replaceNextRouteRef.current = true;
  }, []);

  const exitLanding = useCallback((options?: { replace?: boolean; tab?: AppTab }) => {
    setViewingProfileState(null);
    setPendingProfileHandle(null);
    setProfileRouteError(null);
    setViewingThoughtId(null);
    setRouteThought(null);
    setRouteThoughtError(null);
    setRouteThoughtRetry(0);
    setIsLanding(false);
    if (options?.tab) setActiveTab(options.tab);
    if (options?.replace) {
      replaceNextRouteRef.current = true;
    } else {
      window.scrollTo({ top: 0 });
    }
  }, []);

  const isApplyingPopstateRef = useRef(false);
  const hasMountedRouteSyncRef = useRef(false);
  const lastPathnameRef = useRef<string>(window.location.pathname);
  const viewingProfileHandle = viewingProfile?.handle ?? null;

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
      if (parsed.kind === 'landing') {
        setViewingProfileState(null);
        setPendingProfileHandle(null);
        setProfileRouteError(null);
        setViewingThoughtId(null);
        setRouteThought(null);
        setRouteThoughtError(null);
        setRouteThoughtRetry(0);
        setIsLanding(true);
      } else if (parsed.kind === 'thought') {
        setIsLanding(false);
        setViewingProfileState(null);
        setPendingProfileHandle(null);
        setProfileRouteError(null);
        setViewingThoughtId(parsed.thoughtId);
        setRouteThoughtError(null);
        setRouteThoughtRetry(0);
      } else if (parsed.kind === 'profile') {
        setIsLanding(false);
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
        setIsLanding(false);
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
      isLanding,
    });
    const currentPath = normalizePathname(window.location.pathname);
    const shouldReplace = replaceNextRouteRef.current;
    replaceNextRouteRef.current = false;
    if (isApplyingPopstateRef.current) {
      isApplyingPopstateRef.current = false;
      if (currentPath !== targetPath) {
        window.history.replaceState({}, '', targetPath);
        lastPathnameRef.current = targetPath;
      }
      return;
    }
    if (currentPath === targetPath) return;
    if (shouldReplace) {
      window.history.replaceState({}, '', targetPath);
    } else {
      window.history.pushState({}, '', targetPath);
    }
    lastPathnameRef.current = targetPath;
  }, [activeTab, viewingProfileHandle, pendingProfileHandle, viewingThoughtId, legalDoc, isLanding]);

  useEffect(() => {
    // profileRouteRetry intentionally re-triggers the lookup when the user retries.
    void profileRouteRetry;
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
    // currentUserId intentionally re-checks route thought visibility after auth changes.
    void currentUserId;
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

  const retryProfileRoute = useCallback(() => {
    setProfileRouteRetry((n) => n + 1);
  }, []);

  const retryRouteThought = useCallback(() => {
    setRouteThoughtRetry((n) => n + 1);
  }, []);

  const hasRouteOverlay = Boolean(viewingProfile || pendingProfileHandle || viewingThoughtId);

  return {
    initialRoute,
    activeTab,
    setActiveTab,
    isLanding,
    enterLanding,
    exitLanding,
    viewingProfile,
    setViewingProfile,
    pendingProfileHandle,
    profileRouteError,
    retryProfileRoute,
    viewingThoughtId,
    setViewingThoughtId,
    routeThought,
    setRouteThought,
    routeThoughtError,
    setRouteThoughtError,
    routeThoughtLoading,
    retryRouteThought,
    openThought,
    legalDoc,
    setLegalDoc,
    cachedRouteThought,
    hasRouteOverlay,
  };
}
