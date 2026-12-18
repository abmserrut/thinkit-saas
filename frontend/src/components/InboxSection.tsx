import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DirectMessageItem, InboxThread, ThinkerUser } from '../types';
import { ThinkItService } from '../services/thinkItService';
import { Avatar } from './Avatar';
import { EmojiPickerButton } from './EmojiPickerButton';
import { useI18n } from '../i18n/I18nContext';
import { MessageSquare, Send, LogIn, Sparkles, RefreshCw, ArrowLeft, Video } from 'lucide-react';

interface Props {
  currentUser: ThinkerUser | null;
  onOpenAuthModal: () => void;
  onThreadsUpdated: () => void;
  initialUser?: ThinkerUser | null;
  onInitialUserConsumed?: () => void;
}

const DM_PAGE_SIZE = 50;

export const InboxSection: React.FC<Props> = ({ currentUser, onOpenAuthModal, onThreadsUpdated, initialUser, onInitialUserConsumed }) => {
  const { t } = useI18n();
  const [threads, setThreads] = useState<InboxThread[]>([]);
  const [selectedUser, setSelectedUser] = useState<ThinkerUser | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [messages, setMessages] = useState<DirectMessageItem[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [olderError, setOlderError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const activeUserIdRef = useRef<string>(currentUser?.id ?? '');
  const activeConvKeyRef = useRef<string>('');
  const selectedUserIdRef = useRef<string>('');
  const loadingOlderRef = useRef(false);
  const prevScrollHeightRef = useRef<number | null>(null);
  const shouldScrollToBottomRef = useRef(false);
  activeUserIdRef.current = currentUser?.id ?? '';
  selectedUserIdRef.current = selectedUser?.id ?? '';

  const loadThreads = async () => {
    const reqUserId = currentUser?.id;
    if (!reqUserId) return;
    const rows = await ThinkItService.getInboxThreads().catch(() => []);
    if (activeUserIdRef.current !== reqUserId) return;
    setThreads(rows);
    if (!selectedUserIdRef.current && !initialUser && rows.length > 0) setSelectedUser(rows[0].user);
  };

  const resetOlderState = () => {
    loadingOlderRef.current = false;
    prevScrollHeightRef.current = null;
    shouldScrollToBottomRef.current = false;
    setHasOlder(false);
    setLoadingOlder(false);
    setOlderError(null);
  };

  const loadConversation = async (userId: string) => {
    const reqUserId = currentUser?.id;
    if (!reqUserId) return;
    const convKey = `${reqUserId}:${userId}`;
    activeConvKeyRef.current = convKey;
    loadingOlderRef.current = false;
    prevScrollHeightRef.current = null;
    setLoadingOlder(false);
    setOlderError(null);
    const msgs = await ThinkItService.getConversation(userId, { limit: DM_PAGE_SIZE }).catch(() => []);
    if (activeUserIdRef.current !== reqUserId || activeConvKeyRef.current !== convKey) return;
    shouldScrollToBottomRef.current = true;
    setMessages(msgs);
    setHasOlder(msgs.length === DM_PAGE_SIZE);
    onThreadsUpdated();
  };

  const loadOlderMessages = async () => {
    if (!currentUser || !selectedUser || loadingOlderRef.current || !hasOlder || messages.length === 0) return;
    const oldest = messages[0];
    if (!oldest?.createdAt) return;
    const reqUserId = currentUser.id;
    const convKey = `${reqUserId}:${selectedUser.id}`;
    loadingOlderRef.current = true;
    setLoadingOlder(true);
    setOlderError(null);
    try {
      const older = await ThinkItService.getConversation(selectedUser.id, {
        limit: DM_PAGE_SIZE,
        before: oldest.createdAt,
      });
      if (activeUserIdRef.current !== reqUserId || activeConvKeyRef.current !== convKey) return;
      const container = messagesContainerRef.current;
      if (container && older.length > 0) {
        prevScrollHeightRef.current = container.scrollHeight;
      }
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m.id));
        const uniqueOlder = older.filter((m) => !existingIds.has(m.id));
        return uniqueOlder.length > 0 ? [...uniqueOlder, ...prev] : prev;
      });
      setHasOlder(older.length === DM_PAGE_SIZE);
    } catch (err) {
      if (activeUserIdRef.current !== reqUserId || activeConvKeyRef.current !== convKey) return;
      setOlderError(err instanceof Error && err.message ? err.message : t.inbox.loadOlderError);
    } finally {
      if (activeUserIdRef.current === reqUserId && activeConvKeyRef.current === convKey) {
        loadingOlderRef.current = false;
        setLoadingOlder(false);
      }
    }
  };

  useLayoutEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    if (prevScrollHeightRef.current !== null) {
      const delta = container.scrollHeight - prevScrollHeightRef.current;
      container.scrollTop += Math.max(0, delta);
      prevScrollHeightRef.current = null;
    } else if (shouldScrollToBottomRef.current) {
      container.scrollTop = container.scrollHeight;
      shouldScrollToBottomRef.current = false;
    }
  }, [messages]);

  useEffect(() => {
    activeConvKeyRef.current = '';
    setMessages([]);
    resetOlderState();
    const target = initialUser && !initialUser.isDemo ? initialUser : null;
    setSelectedUser(target);
    setMobileShowChat(Boolean(target));
    if (target) onInitialUserConsumed?.();
    if (!currentUser) {
      setThreads([]);
      return;
    }
    loadThreads();
  }, [currentUser?.id]);

  useEffect(() => {
    if (!initialUser || initialUser.isDemo) return;
    setSelectedUser(initialUser);
    setMobileShowChat(true);
    onInitialUserConsumed?.();
  }, [initialUser?.id]);

  useEffect(() => {
    if (!currentUser || !selectedUser) {
      activeConvKeyRef.current = '';
      setMessages([]);
      resetOlderState();
      return;
    }
    setMessages([]);
    resetOlderState();
    loadConversation(selectedUser.id);
  }, [currentUser?.id, selectedUser?.id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadThreads();
    if (selectedUser) await loadConversation(selectedUser.id);
    setRefreshing(false);
  };

  const insertEmoji = (emoji: string) => {
    const el = inputRef.current;
    if (!el) return setText((prev) => `${prev}${emoji}`);
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    setText(text.slice(0, start) + emoji + text.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !selectedUser) return;
    setSending(true);
    try {
      const msg = await ThinkItService.sendMessage({
        receiver_id: selectedUser.id,
        content: text.trim(),
      });
      shouldScrollToBottomRef.current = true;
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      setText('');
      await loadThreads();
    } finally {
      setSending(false);
    }
  };

  if (!currentUser) {
    return (
      <div className="p-8 md:p-12 text-center space-y-4">
        <div className="w-16 h-16 rounded-3xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto">
          <MessageSquare className="w-8 h-8" />
        </div>
        <h3 className="text-xl font-black font-heading text-slate-900 dark:text-white">{t.inbox.guestTitle}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
          {t.inbox.guestDesc}
        </p>
        <button
          onClick={onOpenAuthModal}
          className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 inline-flex items-center gap-2 cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          <span>{t.inbox.guestBtn}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="h-[calc(100dvh-124px)] md:h-screen flex flex-col md:flex-row bg-white dark:bg-slate-950/75">
      <div
        className={`${
          mobileShowChat ? 'hidden md:block' : 'block'
        } w-full md:w-72 lg:w-80 md:border-r thinkit-scrollbar-auto border-slate-200 dark:border-slate-800/90 p-4 space-y-3 overflow-y-auto flex-1 md:flex-none`}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-lg md:text-sm font-black font-heading text-slate-900 dark:text-white">{t.inbox.title}</h3>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            title={t.header.refresh}
            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
        {(() => {
          const cleanThreads = threads.filter((th) => {
            const cname = (th.user.name || '').trim().toLowerCase();
            const chandle = (th.user.handle || '').trim().toLowerCase();
            return cname !== '' && cname !== 'string' && chandle !== '@string' && chandle !== 'string';
          });
          if (cleanThreads.length === 0) {
            return <p className="text-sm md:text-xs text-slate-400 py-4">{t.inbox.noThinkers}</p>;
          }
          return (
          <div className="space-y-1.5">
            {cleanThreads.map((th) => (
              <button
                key={th.user.id}
                onClick={() => {
                  setSelectedUser(th.user);
                  setMobileShowChat(true);
                }}
                className={`w-full flex items-center gap-3 p-3 md:p-2.5 rounded-2xl text-left transition cursor-pointer ${
                  selectedUser?.id === th.user.id
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <div className="relative shrink-0">
                  <Avatar src={th.user.avatar} name={th.user.name} className="w-12 h-12 md:w-10 md:h-10 rounded-2xl md:rounded-xl" />
                  {th.unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-5 h-5 md:w-4 md:h-4 rounded-full bg-indigo-600 text-white text-[10px] md:text-[9px] font-black flex items-center justify-center">
                      {th.unreadCount}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[15.5px] md:text-xs font-bold text-slate-900 dark:text-white truncate">{th.user.name}</p>
                  <p className="text-[13.5px] md:text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 md:mt-0">
                    {th.lastMessage || th.user.handle}
                  </p>
                </div>
              </button>
            ))}
          </div>
          );
        })()}
      </div>

      <div className={`${mobileShowChat ? 'flex' : 'hidden md:flex'} flex-1 flex-col bg-slate-50/50 dark:bg-slate-950/55 min-h-0`}>
        {selectedUser ? (
          <>
            <div className="p-3 sm:p-4 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-950/85 backdrop-blur-md flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileShowChat(false)}
                className="md:hidden p-1.5 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label={t.inbox.back}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <Avatar src={selectedUser.avatar} name={selectedUser.name} className="w-10 h-10 md:w-9 md:h-9 rounded-xl" />
              <div className="min-w-0">
                <p className="text-base md:text-sm font-black text-slate-900 dark:text-white truncate">{selectedUser.name}</p>
                <p className="text-[13px] md:text-[11px] text-slate-400 truncate">{selectedUser.handle}</p>
              </div>
            </div>

            <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 thinkit-scrollbar-auto">
              {messages.length === 0 ? (
                <div className="text-center py-12 text-xs text-slate-400 space-y-2">
                  <Sparkles className="w-6 h-6 mx-auto text-indigo-400" />
                  <p>{t.inbox.emptyChat} {selectedUser.name}.</p>
                </div>
              ) : (
                <>
                  {hasOlder && (
                    <div className="flex flex-col items-center gap-1.5 pb-2">
                      {olderError && (
                        <p role="alert" className="text-[11px] text-rose-600 dark:text-rose-400 text-center">
                          {olderError}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => void loadOlderMessages()}
                        disabled={loadingOlder}
                        className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700/75 bg-white dark:bg-slate-900/75 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold transition inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                      >
                        {loadingOlder && <RefreshCw className="w-3.5 h-3.5 motion-safe:animate-spin" aria-hidden="true" />}
                        <span>{loadingOlder ? t.inbox.loadingOlder : t.inbox.loadOlder}</span>
                      </button>
                    </div>
                  )}
                  {messages.map((m) => {
                  const mine = m.senderId === currentUser.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[84%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 text-[15px] md:text-xs space-y-2 ${
                          mine
                            ? 'bg-indigo-600 text-white'
                            : 'bg-white thinkit-card-surface border border-slate-200 dark:border-slate-700/70 text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {m.sharedThought && (
                          <div
                            className={`p-2.5 rounded-xl text-[13.5px] md:text-[11px] border ${
                              mine
                                ? 'bg-indigo-500/40 border-indigo-400/50 text-white'
                                : 'bg-slate-50 dark:bg-slate-950/70 border-slate-200 dark:border-slate-700/70 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            <p className="font-bold opacity-80 mb-1">{m.sharedThought.isAnonymous || m.sharedThought.authorHandle === '@mente_en_paz' ? t.card.anonymousName : m.sharedThought.authorName}:</p>
                            <p className="line-clamp-3">"{m.sharedThought.originalThought}"</p>
                            {m.sharedThought.aiSynthesizedOutput && (
                              <p className="mt-1 italic opacity-90 line-clamp-2">{m.sharedThought.aiSynthesizedOutput}</p>
                            )}
                            {m.sharedThought.videoUrl && (
                              m.sharedThought.videoPosterUrl ? (
                                <div className="relative mt-1.5 rounded-lg overflow-hidden border border-slate-200/60 dark:border-slate-700/60 bg-slate-950">
                                  <img
                                    src={m.sharedThought.videoPosterUrl}
                                    alt={t.card.videoLabel}
                                    loading="lazy"
                                    className="w-full max-h-40 object-cover block"
                                  />
                                  <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-slate-950/75 px-2 py-0.5 text-[10px] font-bold text-white">
                                    <Video className="w-3 h-3" aria-hidden="true" />
                                    <span>{t.card.videoLabel}</span>
                                  </span>
                                </div>
                              ) : (
                                <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold opacity-80">
                                  <Video className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>{t.card.videoLabel}</span>
                                </p>
                              )
                            )}
                          </div>
                        )}
                        {m.content && <p className="leading-relaxed whitespace-pre-wrap">{m.content}</p>}
                      </div>
                    </div>
                  );
                  })}
                </>
              )}
            </div>

            <form onSubmit={handleSend} className="p-3 bg-white dark:bg-slate-950/85 border-t border-slate-200 dark:border-slate-800/80 flex items-center gap-2">
              <EmojiPickerButton direction="up" align="left" onSelect={insertEmoji} />
              <input
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={`${t.inbox.placeholderPrefix} ${selectedUser.name}...`}
                className="flex-1 min-w-0 bg-slate-100 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700/75 rounded-xl px-4 py-2.5 text-base md:text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[13.5px] md:text-xs font-bold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.daily.send}</span>
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
            {t.inbox.selectHint}
          </div>
        )}
      </div>
    </div>
  );
};
