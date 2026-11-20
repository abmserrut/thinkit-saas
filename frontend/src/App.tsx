import { useState, useEffect } from 'react';
import { ThinkerUser, ThoughtPost, IdeaDatasetItem, TrendItem, CrossType, AIOutputFormat } from './types';
import { Logo } from './components/Logo';
import { Avatar } from './components/Avatar';
import { Sidebar, AppTab } from './components/Sidebar';
import { RightSidebar } from './components/RightSidebar';
import { ThoughtComposer } from './components/ThoughtComposer';
import { ThoughtCard } from './components/ThoughtCard';
import { ProfileView } from './components/ProfileView';
import { DailyThinkSection } from './components/DailyThinkSection';
import { ZeroRolloSection } from './components/ZeroRolloSection';
import { InboxSection } from './components/InboxSection';
import { InviteModal } from './components/InviteModal';
import { AuthModal } from './components/AuthModal';
import { ShareModal } from './components/ShareModal';
import { MobileNav } from './components/MobileNav';
import { OnboardingTourModal } from './components/OnboardingTourModal';
import { ThinkItService } from './services/thinkItService';
import { useI18n } from './i18n/I18nContext';
import { Sparkles, UserCheck, UserPlus, RefreshCw, LogIn, MessageSquare, HelpCircle } from 'lucide-react';

export default function App() {
  const [currentUser, setCurrentUser] = useState<ThinkerUser | null>(null);
  const [thinkers, setThinkers] = useState<ThinkerUser[]>([]);
  const [datasetItems, setDatasetItems] = useState<IdeaDatasetItem[]>([]);
  const [trends, setTrends] = useState<TrendItem[]>([]);
  const [posts, setPosts] = useState<ThoughtPost[]>([]);
  const [myThoughts, setMyThoughts] = useState<ThoughtPost[]>([]);
  const [zeroRolloPosts, setZeroRolloPosts] = useState<ThoughtPost[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoadingThoughts, setIsLoadingThoughts] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('feed');
  const [feedSubTab, setFeedSubTab] = useState<'para-ti' | 'siguiendo'>('para-ti');
  const [viewingProfile, setViewingProfile] = useState<ThinkerUser | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const { lang, toggleLang, t } = useI18n();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [sharePost, setSharePost] = useState<ThoughtPost | null>(null);
  const [isTourOpen, setIsTourOpen] = useState<boolean>(false);

  useEffect(() => {
    try {
      const seen = localStorage.getItem('thinkit_mvp_tour_seen_v1');
      if (!seen) {
        const timer = setTimeout(() => setIsTourOpen(true), 650);
        return () => clearTimeout(timer);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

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

  const loadAllData = async () => {
    setIsLoadingThoughts(true);
    try {
      const [me, ds, trList, thList, regularFeed, zeroFeed] = await Promise.all([
        ThinkItService.getMe().catch(() => null),
        ThinkItService.getDataset().catch(() => []),
        ThinkItService.getTrends().catch(() => []),
        ThinkItService.getThinkers().catch(() => []),
        ThinkItService.getThoughts(false).catch(() => []),
        ThinkItService.getThoughts(true).catch(() => []),
      ]);
      setCurrentUser(me);
      setDatasetItems(ds);
      setTrends(trList);
      setThinkers(thList);
      setPosts(regularFeed);
      setZeroRolloPosts(zeroFeed);

      if (me) {
        const mine = await ThinkItService.getMyThoughts().catch(() => []);
        setMyThoughts(mine);
        await refreshUnread();
      } else {
        setMyThoughts([]);
        setUnreadCount(0);
      }
    } finally {
      setIsLoadingThoughts(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const handleLogout = () => {
    ThinkItService.logout();
    setCurrentUser(null);
    setMyThoughts([]);
    setUnreadCount(0);
    if (activeTab === 'profile') setActiveTab('feed');
    loadAllData();
  };

  const updateAllLists = (updater: (list: ThoughtPost[]) => ThoughtPost[]) => {
    setPosts(updater);
    setZeroRolloPosts(updater);
    setMyThoughts(updater);
  };

  const handleSpark = async (postId: string) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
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
    }
  };

  const handleBounce = async (postId: string) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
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
    await loadAllData();
  };

  const handleArchiveThought = async (postId: string, archive: boolean) => {
    await ThinkItService.updateThought(postId, { is_archived: archive });
    await loadAllData();
  };

  const handleDeleteThought = async (postId: string) => {
    await ThinkItService.deleteThought(postId);
    await loadAllData();
  };

  const handleToggleFollow = async (userId: string) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    const res = await ThinkItService.toggleFollow(userId);
    setThinkers((prev) =>
      prev.map((t) =>
        t.id === userId
          ? {
              ...t,
              isFollowing: res.following,
              followersCount: res.following ? t.followersCount + 1 : Math.max(0, t.followersCount - 1),
            }
          : t,
      ),
    );
    if (viewingProfile?.id === userId) {
      setViewingProfile((prev) => (prev ? { ...prev, isFollowing: res.following } : null));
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

  const displayedPosts = posts.filter((post) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchThought = post.originalThought.toLowerCase().includes(q);
      const matchAuthor = post.author.name.toLowerCase().includes(q) || post.author.handle.toLowerCase().includes(q);
      const matchSynthesis = post.aiSynthesizedOutput?.toLowerCase().includes(q);
      const matchSource = post.crossedWith?.sourceName.toLowerCase().includes(q);
      if (!matchThought && !matchAuthor && !matchSynthesis && !matchSource) return false;
    }
    if (activeTab === 'cruce-ia') return !!post.crossedWith;
    if (activeTab === 'feed' && feedSubTab === 'siguiendo') {
      const followedIds = thinkers.filter((t) => t.isFollowing).map((t) => t.id);
      return !post.isAnonymous && followedIds.includes(post.author.id);
    }
    return true;
  });

  const privatePosts = myThoughts.filter((p) => p.isPrivate && !p.isArchived);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-indigo-500 selection:text-white transition-colors duration-200">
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
        />

        <main className="col-span-1 md:col-span-9 lg:col-span-6 min-w-0 border-r border-slate-200/80 dark:border-slate-800 min-h-screen pb-24 md:pb-12 bg-white dark:bg-slate-900 transition-colors duration-200">
          <div className="md:hidden sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
            <div onClick={() => { setViewingProfile(null); setActiveTab('feed'); }}>
              <Logo size="sm" showSlogan={false} />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={toggleLang}
                title={t.sidebar.langTitle}
                className="px-2 py-1 rounded-xl text-[11px] font-black text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:text-indigo-600 dark:hover:text-indigo-300 transition"
              >
                {lang.toUpperCase()}
              </button>
              <button
                onClick={() => setIsTourOpen(true)}
                title={t.sidebar.tourTitle}
                className="p-1.5 rounded-xl text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
              <button
                onClick={toggleTheme}
                className="p-1.5 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                {isDark ? '☀️' : '🌙'}
              </button>
              <button
                onClick={() => { setViewingProfile(null); setActiveTab('inbox'); }}
                className="relative p-1.5 rounded-xl text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800"
                title={t.header.messages}
              >
                <MessageSquare className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-indigo-600 text-white text-[9px] font-black flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setIsInviteModalOpen(true)}
                className="px-2.5 py-1 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300"
              >
                {t.header.invite}
              </button>
              {currentUser ? (
                <Avatar
                  src={currentUser.avatar}
                  name={currentUser.name}
                  onClick={() => { setViewingProfile(null); setActiveTab('profile'); }}
                  className="w-8 h-8 rounded-xl ring-2 ring-indigo-500/20 cursor-pointer"
                />
              ) : (
                <button
                  onClick={() => setIsAuthModalOpen(true)}
                  className="px-2.5 py-1 rounded-xl text-xs font-bold bg-indigo-600 text-white flex items-center gap-1"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t.header.login}</span>
                </button>
              )}
            </div>
          </div>

          {viewingProfile ? (
            <ProfileView
              user={viewingProfile}
              currentUser={currentUser}
              posts={currentUser && viewingProfile.id === currentUser.id ? myThoughts : posts}
              onBack={() => setViewingProfile(null)}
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
              zeroRolloPosts={zeroRolloPosts}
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
            />
          ) : activeTab === 'inbox' ? (
            <InboxSection
              currentUser={currentUser}
              onOpenAuthModal={() => setIsAuthModalOpen(true)}
              onThreadsUpdated={refreshUnread}
            />
          ) : activeTab === 'thinkers' ? (
            <div className="p-6 md:p-8 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-xl font-black font-heading text-slate-900 dark:text-white">
                    Mis Thinkers & Mentes Aliadas
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Personas cuyos pensamientos nutren tu feed o han cruzado ideas contigo
                  </p>
                </div>
                <button
                  onClick={() => setIsInviteModalOpen(true)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-indigo-600/20 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Invitar Thinker</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {thinkers
                  .filter((th) => th.id !== currentUser?.id)
                  .map((th) => (
                    <div
                      key={th.id}
                      className="p-5 rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700 shadow-xs hover:shadow-md transition space-y-3"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar
                          src={th.avatar}
                          name={th.name}
                          onClick={() => setViewingProfile(th)}
                          className="w-12 h-12 rounded-2xl shrink-0 cursor-pointer ring-2 ring-indigo-500/10 hover:ring-indigo-500 transition"
                        />
                        <div className="truncate flex-1 min-w-0">
                          <p
                            onClick={() => setViewingProfile(th)}
                            className="font-black text-sm text-slate-800 dark:text-slate-100 truncate hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
                          >
                            {th.name}
                          </p>
                          <p className="text-xs text-slate-400 truncate">{th.handle}</p>
                          {th.roleTag && (
                            <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full font-semibold inline-block mt-0.5">
                              {th.roleTag}
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">{th.bio}</p>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                        <span className="text-slate-400 font-medium">{th.followersCount} Thinkers</span>
                        <button
                          onClick={() => handleToggleFollow(th.id)}
                          className={`px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1 cursor-pointer ${
                            th.isFollowing
                              ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                              : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60'
                          }`}
                        >
                          {th.isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                          <span>{th.isFollowing ? 'Siguiendo' : 'Seguir'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          ) : (
            <div>
              <div className="sticky top-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-6 py-3.5 z-20 flex items-center justify-between">
                <div className="flex items-center gap-6 text-sm font-bold">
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
                    onClick={() => { setFeedSubTab('siguiendo'); setSearchQuery(''); }}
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
                    type="button"
                    onClick={() => setIsTourOpen(true)}
                    className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer"
                    title={t.sidebar.tourTitle}
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </button>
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
                      Limpiar: "{searchQuery}" ✕
                    </button>
                  )}
                </div>
              </div>

              <div className="p-4 md:p-6 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40">
                <ThoughtComposer
                  currentUser={currentUser}
                  thinkers={thinkers}
                  datasetItems={datasetItems}
                  onPublish={handlePublishThought}
                  onRequireAuth={() => setIsAuthModalOpen(true)}
                />
              </div>

              <div className="p-4 md:p-6 space-y-4">
                {displayedPosts.length === 0 ? (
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
                      onShareThought={(p) => setSharePost(p)}
                      onEditThought={handleEditThought}
                      onArchiveThought={handleArchiveThought}
                      onDeleteThought={handleDeleteThought}
                      onSparkNeuron={handleSparkNeuron}
                      onEditNeuron={handleEditNeuron}
                      onDeleteNeuron={handleDeleteNeuron}
                    />
                  ))
                )}
              </div>
            </div>
          )}
        </main>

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

      <OnboardingTourModal
        isOpen={isTourOpen}
        onClose={handleCloseTour}
        onNavigateTab={(tab) => {
          setViewingProfile(null);
          setActiveTab(tab);
        }}
      />

      <InviteModal
        isOpen={isInviteModalOpen}
        onClose={() => setIsInviteModalOpen(false)}
        currentUser={currentUser}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={(user) => {
          setCurrentUser(user);
          loadAllData();
        }}
      />

      <ShareModal
        post={sharePost}
        thinkers={thinkers}
        currentUser={currentUser}
        onClose={() => setSharePost(null)}
        onRequireAuth={() => setIsAuthModalOpen(true)}
        onSentToInbox={refreshUnread}
      />
    </div>
  );
}