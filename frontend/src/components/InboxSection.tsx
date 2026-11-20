import React, { useEffect, useState } from 'react';
import { DirectMessageItem, InboxThread, ThinkerUser } from '../types';
import { ThinkItService } from '../services/thinkItService';
import { Avatar } from './Avatar';
import { EmojiPickerButton } from './EmojiPickerButton';
import { MessageSquare, Send, LogIn, Sparkles, RefreshCw } from 'lucide-react';

interface Props {
  currentUser: ThinkerUser | null;
  onOpenAuthModal: () => void;
  onThreadsUpdated: () => void;
}

export const InboxSection: React.FC<Props> = ({ currentUser, onOpenAuthModal, onThreadsUpdated }) => {
  const [threads, setThreads] = useState<InboxThread[]>([]);
  const [selectedUser, setSelectedUser] = useState<ThinkerUser | null>(null);
  const [messages, setMessages] = useState<DirectMessageItem[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadThreads = async () => {
    if (!currentUser) return;
    const rows = await ThinkItService.getInboxThreads().catch(() => []);
    setThreads(rows);
    if (!selectedUser && rows.length > 0) setSelectedUser(rows[0].user);
  };

  const loadConversation = async (userId: string) => {
    const msgs = await ThinkItService.getConversation(userId).catch(() => []);
    setMessages(msgs);
    onThreadsUpdated();
  };

  useEffect(() => {
    loadThreads();
  }, [currentUser?.id]);

  useEffect(() => {
    if (!currentUser || !selectedUser) return;
    loadConversation(selectedUser.id);
  }, [currentUser?.id, selectedUser?.id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadThreads();
      if (selectedUser) await loadConversation(selectedUser.id);
    } finally {
      setRefreshing(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser || !text.trim()) return;
    setSending(true);
    try {
      const msg = await ThinkItService.sendMessage({
        receiver_id: selectedUser.id,
        content: text.trim(),
      });
      setMessages((prev) => [...prev, msg]);
      setText('');
      loadThreads();
    } finally {
      setSending(false);
    }
  };

  if (!currentUser) {
    return (
      <div className="p-6 md:p-8 max-w-2xl mx-auto">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 text-center space-y-4">
          <MessageSquare className="w-10 h-10 text-indigo-500 mx-auto" />
          <h3 className="font-heading font-black text-lg text-slate-900 dark:text-white">Mensajes entre Thinkers</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Inicia sesión para conversar en privado y compartir pensamientos con otros miembros de la comunidad.
          </p>
          <button
            onClick={onOpenAuthModal}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Iniciar sesión</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-black font-heading text-slate-900 dark:text-white">Inbox de Thinkers</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Conversa en privado y comparte ideas o publicaciones directamente dentro de Think it.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          title="Actualizar mensajes"
          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 min-h-[460px]">
        <div className="sm:col-span-5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-2 space-y-1 max-h-[500px] overflow-y-auto">
          {threads.length === 0 ? (
            <p className="text-xs text-slate-400 p-4 text-center">No hay otros thinkers disponibles todavía.</p>
          ) : (
            threads.map((th) => (
              <button
                key={th.user.id}
                onClick={() => setSelectedUser(th.user)}
                className={`w-full text-left p-2.5 rounded-xl flex items-center gap-2.5 transition cursor-pointer ${
                  selectedUser?.id === th.user.id
                    ? 'bg-white dark:bg-slate-800 shadow-xs ring-1 ring-indigo-500/30'
                    : 'hover:bg-white/70 dark:hover:bg-slate-900'
                }`}
              >
                <Avatar src={th.user.avatar} name={th.user.name} className="w-9 h-9 rounded-xl shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{th.user.name}</span>
                    {th.unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black">
                        {th.unreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">{th.lastMessage || th.user.handle}</p>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="sm:col-span-7 flex flex-col bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden max-h-[500px]">
          {selectedUser ? (
            <>
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2.5">
                <Avatar src={selectedUser.avatar} name={selectedUser.name} className="w-8 h-8 rounded-xl shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-900 dark:text-white truncate">{selectedUser.name}</p>
                  <p className="text-[10px] text-slate-400 truncate">{selectedUser.handle}</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">
                    Envía el primer mensaje a {selectedUser.name}.
                  </p>
                ) : (
                  messages.map((m) => {
                    const isMine = m.senderId === currentUser.id;
                    return (
                      <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[85%] rounded-2xl p-3 text-xs space-y-2 ${
                            isMine
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {m.content && (
                            <p className="leading-relaxed break-words whitespace-pre-line">{m.content}</p>
                          )}

                          {m.sharedThought && (
                            <div
                              className={`rounded-xl p-2.5 text-[11px] space-y-1.5 border ${
                                isMine
                                  ? 'bg-indigo-700/70 border-indigo-400/40 text-indigo-50'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              <p className="font-bold opacity-80">
                                {m.sharedThought.authorName} ({m.sharedThought.authorHandle})
                              </p>
                              <p className="italic">"{m.sharedThought.originalThought}"</p>
                              {m.sharedThought.imageUrl && (
                                <img
                                  src={m.sharedThought.imageUrl}
                                  alt="Adjunto compartido"
                                  className="w-full max-h-36 object-contain rounded-lg bg-slate-950/30"
                                />
                              )}
                              {m.sharedThought.aiSynthesizedOutput && (
                                <p className="flex items-start gap-1 opacity-90 whitespace-pre-line">
                                  <Sparkles className="w-3 h-3 shrink-0 mt-0.5" />
                                  <span>{m.sharedThought.aiSynthesizedOutput}</span>
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handleSend} className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                <EmojiPickerButton
                  direction="up"
                  align="left"
                  title="Añadir emoji al mensaje"
                  onSelect={(em) => setText((prev) => `${prev}${em}`)}
                />
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Escribe un mensaje..."
                  className="flex-1 min-w-0 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!text.trim() || sending}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400 p-6">
              Selecciona un thinker para abrir el chat.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};