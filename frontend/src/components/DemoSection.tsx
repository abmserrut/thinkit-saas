import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  FlaskConical,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ThinkerUser, ThoughtPost } from '../types';
import { ThinkItService } from '../services/thinkItService';
import { useI18n } from '../i18n/I18nContext';
import { getRoleTagLabel } from '../data/roleTags';
import { Avatar } from './Avatar';
import { DemoAvatarWrap, DemoBadge } from './DemoBadge';
import { ThoughtCard } from './ThoughtCard';

interface Props {
  currentUser: ThinkerUser | null;
  onRequireAuth: () => void;
  onOpenProfile: (user: ThinkerUser) => void;
  onShareThought: (post: ThoughtPost) => void;
  onReportThought?: (post: ThoughtPost) => void;
  onMuteUser?: (user: ThinkerUser) => void;
  onBlockUser?: (user: ThinkerUser) => void;
}

type DemoSubTab = 'posts' | 'zero-rollo';

export const DemoSection: React.FC<Props> = ({
  currentUser,
  onRequireAuth,
  onOpenProfile,
  onShareThought,
  onReportThought,
  onMuteUser,
  onBlockUser,
}) => {
  const { t, lang } = useI18n();
  const [profiles, setProfiles] = useState<ThinkerUser[]>([]);
  const [demoPosts, setDemoPosts] = useState<ThoughtPost[]>([]);
  const [demoZeroPosts, setDemoZeroPosts] = useState<ThoughtPost[]>([]);
  const [subTab, setSubTab] = useState<DemoSubTab>('posts');
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const pendingSparksRef = useRef<Set<string>>(new Set());
  const pendingBouncesRef = useRef<Set<string>>(new Set());
  const pendingNeuronSparksRef = useRef<Set<string>>(new Set());

  const loadDemos = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setHasError(false);
    setErrorDetail(null);
    try {
      const [rawProfiles, rawPosts, rawZero] = await Promise.all([
        ThinkItService.getThinkers(undefined, 50, { demoOnly: true }),
        ThinkItService.getThoughts(false, { demoOnly: true, limit: 50 }),
        ThinkItService.getThoughts(true, { demoOnly: true, limit: 50 }),
      ]);
      if (reqId !== requestIdRef.current) return;
      setProfiles(rawProfiles.filter((th) => Boolean(th.isDemo)));
      setDemoPosts(rawPosts.filter((post) => Boolean(post.author.isDemo)));
      setDemoZeroPosts(rawZero.filter((post) => Boolean(post.author.isDemo)));
    } catch (err: unknown) {
      if (reqId !== requestIdRef.current) return;
      setErrorDetail(err instanceof Error && err.message ? err.message : null);
      setHasError(true);
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDemos();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadDemos]);

  const updateDemoLists = (updater: (list: ThoughtPost[]) => ThoughtPost[]) => {
    setDemoPosts(updater);
    setDemoZeroPosts(updater);
  };

  const handleSpark = async (postId: string) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (pendingSparksRef.current.has(postId)) return;
    pendingSparksRef.current.add(postId);
    updateDemoLists((list) =>
      list.map((p) => {
        if (p.id !== postId) return p;
        const hasSparked = !p.hasSparked;
        return {
          ...p,
          hasSparked,
          sparksCount: hasSparked ? p.sparksCount + 1 : Math.max(0, p.sparksCount - 1),
        };
      }),
    );
    try {
      await ThinkItService.toggleSpark(postId);
    } catch {
      void loadDemos();
    } finally {
      pendingSparksRef.current.delete(postId);
    }
  };

  const handleBounce = async (postId: string) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (pendingBouncesRef.current.has(postId)) return;
    pendingBouncesRef.current.add(postId);
    updateDemoLists((list) =>
      list.map((p) => {
        if (p.id !== postId) return p;
        const hasBounced = !p.hasBounced;
        return {
          ...p,
          hasBounced,
          bouncesCount: hasBounced ? p.bouncesCount + 1 : Math.max(0, p.bouncesCount - 1),
        };
      }),
    );
    try {
      await ThinkItService.toggleBounce(postId);
    } catch {
      void loadDemos();
    } finally {
      pendingBouncesRef.current.delete(postId);
    }
  };

  const handleAddNeuron = async (postId: string, text: string) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    const created = await ThinkItService.addNeuron(postId, text);
    updateDemoLists((list) =>
      list.map((p) => (p.id === postId ? { ...p, comments: [...p.comments, created] } : p)),
    );
  };

  const handleSparkNeuron = async (thoughtId: string, neuronId: string) => {
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (pendingNeuronSparksRef.current.has(neuronId)) return;
    pendingNeuronSparksRef.current.add(neuronId);
    try {
      const res = await ThinkItService.toggleNeuronSpark(neuronId);
      updateDemoLists((list) =>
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
    updateDemoLists((list) =>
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
    updateDemoLists((list) =>
      list.map((p) =>
        p.id === thoughtId ? { ...p, comments: p.comments.filter((c) => c.id !== neuronId) } : p,
      ),
    );
  };

  const activePosts = subTab === 'posts' ? demoPosts : demoZeroPosts;

  return (
    <div className="px-3.5 py-4 sm:p-6 md:p-8 space-y-6">
      <div className="rounded-3xl border border-indigo-200/70 dark:border-indigo-500/30 bg-indigo-50/60 dark:bg-indigo-950/45 dark:ring-1 dark:ring-inset dark:ring-white/[0.06] p-5 sm:p-6 space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-indigo-600/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <FlaskConical className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                {t.demo.sectionTitle}
              </h2>
            </div>
          </div>
          <DemoBadge isDemo align="right" />
        </div>
        <p className="text-[13.5px] sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {t.demo.sectionSubtitle}
        </p>
      </div>

      {loading ? (
        <div className="space-y-6" aria-busy="true" aria-label={t.demo.loading}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="p-5 rounded-3xl border border-slate-200/80 dark:border-slate-700/70 bg-white thinkit-card-surface space-y-3 motion-safe:animate-pulse"
              >
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-slate-200 dark:bg-slate-800 shrink-0" />
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="h-3.5 w-2/3 rounded-lg bg-slate-200 dark:bg-slate-800" />
                    <div className="h-3 w-1/3 rounded-lg bg-slate-100 dark:bg-slate-800/70" />
                  </div>
                </div>
                <div className="h-3 w-full rounded-lg bg-slate-100 dark:bg-slate-800/70" />
                <div className="h-3 w-4/5 rounded-lg bg-slate-100 dark:bg-slate-800/70" />
              </div>
            ))}
          </div>
          <div className="space-y-4">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="h-36 rounded-3xl border border-slate-200/80 dark:border-slate-700/70 bg-white thinkit-card-surface motion-safe:animate-pulse"
              />
            ))}
          </div>
        </div>
      ) : hasError ? (
        <div className="rounded-3xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-6 text-center space-y-3">
          <AlertCircle className="w-6 h-6 text-rose-500 mx-auto" />
          <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{t.demo.loadError}</p>
          {errorDetail && <p className="text-xs text-slate-600 dark:text-slate-300">{errorDetail}</p>}
          <button
            type="button"
            onClick={() => void loadDemos()}
            className="min-h-[44px] px-4 py-2 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t.demo.retry}</span>
          </button>
        </div>
      ) : (
        <>
          <section className="space-y-3.5" aria-labelledby="demo-profiles-heading">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="demo-profiles-heading"
                className="text-sm font-extrabold text-slate-800 dark:text-slate-100 tracking-tight"
              >
                {t.demo.profilesHeading}
              </h3>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{profiles.length}</span>
            </div>

            {profiles.length === 0 ? (
              <div className="rounded-3xl border border-slate-200/80 dark:border-slate-700/75 bg-white thinkit-card-surface p-6 text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400">{t.demo.emptyProfiles}</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {profiles.map((th) => (
                  <div
                    key={th.id}
                    className="p-5 rounded-3xl border border-slate-200/90 dark:border-slate-700/75 bg-white thinkit-card-surface hover:border-slate-300 dark:hover:border-indigo-400/45 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <DemoAvatarWrap isDemo>
                          <button
                            type="button"
                            onClick={() => onOpenProfile(th)}
                            aria-label={`${t.demo.viewProfile}: ${th.name}`}
                            className="shrink-0 rounded-2xl cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                          >
                            <Avatar
                              src={th.avatar}
                              name={th.name}
                              className="w-12 h-12 rounded-2xl shrink-0 ring-2 ring-indigo-500/10 hover:ring-indigo-500 transition"
                            />
                          </button>
                        </DemoAvatarWrap>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => onOpenProfile(th)}
                              className="font-black text-base md:text-sm text-slate-800 dark:text-slate-100 truncate hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer text-left"
                            >
                              {th.name}
                            </button>
                            <DemoBadge isDemo compact />
                          </div>
                          <p className="text-[13px] md:text-xs text-slate-500 dark:text-slate-400 truncate">
                            {th.handle}
                          </p>
                          {th.roleTag && (
                            <span className="text-[10px] bg-slate-100 dark:bg-slate-900/85 dark:border dark:border-slate-700/70 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full font-semibold inline-block mt-0.5">
                              {getRoleTagLabel(th.roleTag, lang)}
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-[13.5px] md:text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                        {th.bio}
                      </p>
                    </div>

                    <div className="flex items-center justify-end pt-2 border-t border-slate-100 dark:border-slate-700/65">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(th)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-900/85 dark:border dark:border-slate-700/70 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 text-slate-700 dark:text-slate-200 hover:text-indigo-700 dark:hover:text-indigo-300 text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <span>{t.demo.viewProfile}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4" aria-labelledby="demo-posts-heading">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h3
                id="demo-posts-heading"
                className="text-sm font-extrabold text-slate-800 dark:text-slate-100 tracking-tight"
              >
                {t.demo.postsHeading}
              </h3>

              <div
                role="tablist"
                aria-label={t.demo.postsHeading}
                className="inline-flex items-center gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-700/75"
              >
                <button
                  type="button"
                  role="tab"
                  id="demo-tab-posts"
                  aria-selected={subTab === 'posts'}
                  aria-controls="demo-panel-posts"
                  onClick={() => setSubTab('posts')}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    subTab === 'posts'
                      ? 'bg-white dark:bg-slate-800/90 text-indigo-700 dark:text-indigo-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t.demo.allPostsTab}</span>
                  <span className="text-[11px]">({demoPosts.length})</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  id="demo-tab-zero"
                  aria-selected={subTab === 'zero-rollo'}
                  aria-controls="demo-panel-zero"
                  onClick={() => setSubTab('zero-rollo')}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    subTab === 'zero-rollo'
                      ? 'bg-white dark:bg-slate-800/90 text-emerald-700 dark:text-emerald-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{t.demo.zeroRolloTab}</span>
                  <span className="text-[11px]">({demoZeroPosts.length})</span>
                </button>
              </div>
            </div>

            <div
              role="tabpanel"
              id={subTab === 'posts' ? 'demo-panel-posts' : 'demo-panel-zero'}
              aria-labelledby={subTab === 'posts' ? 'demo-tab-posts' : 'demo-tab-zero'}
              className="space-y-4"
            >
              {activePosts.length === 0 ? (
                <div className="rounded-3xl border border-slate-200/80 dark:border-slate-700/75 bg-white thinkit-card-surface p-8 text-center">
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.demo.emptyPosts}</p>
                </div>
              ) : (
                activePosts.map((post) => (
                  <ThoughtCard
                    key={post.id}
                    post={post}
                    onSpark={handleSpark}
                    onBounce={handleBounce}
                    onAddNeuron={handleAddNeuron}
                    onOpenProfile={onOpenProfile}
                    onShareThought={onShareThought}
                    onSparkNeuron={handleSparkNeuron}
                    onEditNeuron={handleEditNeuron}
                    onDeleteNeuron={handleDeleteNeuron}
                    onReportThought={onReportThought}
                    onMuteUser={onMuteUser}
                    onBlockUser={onBlockUser}
                  />
                ))
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
