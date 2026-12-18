import React, { useRef, useState } from 'react';
import { X, Copy, Check, Share2, Send } from 'lucide-react';
import { ThoughtPost, ThinkerUser } from '../types';
import { ThinkItService } from '../services/thinkItService';
import { Avatar } from './Avatar';
import { useI18n } from '../i18n/I18nContext';
import { useDialog } from '../hooks/useDialog';

interface Props {
  post: ThoughtPost | null;
  thinkers: ThinkerUser[];
  currentUser: ThinkerUser | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onSentToInbox: () => void;
}

export const ShareModal: React.FC<Props> = ({
  post,
  thinkers,
  currentUser,
  onClose,
  onRequireAuth,
  onSentToInbox,
}) => {
  const { t, lang } = useI18n();
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState('');
  const [sentToIds, setSentToIds] = useState<string[]>([]);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);

  useDialog({ isOpen: Boolean(post), onClose, dialogRef });

  if (!post) return null;

  const shareText = `"${post.originalThought}"${post.aiSynthesizedOutput ? `\n\n${post.aiSynthesizedOutput}` : ''}\n— ${t.share.quoteSuffix} (${window.location.origin}/t/${encodeURIComponent(post.id)})`;
  const recipients = thinkers.filter((th) => th.id !== currentUser?.id);

  const handleCopy = () => {
    navigator.clipboard.writeText(shareText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendToThinker = async (targetId: string) => {
    if (!currentUser) {
      onClose();
      onRequireAuth();
      return;
    }
    setErrorMsg('');
    setSendingId(targetId);
    try {
      await ThinkItService.sendMessage({
        receiver_id: targetId,
        content: note.trim() || t.share.defaultDmText,
        shared_thought_id: post.id,
      });
      setSentToIds((prev) => [...prev, targetId]);
      onSentToInbox();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.share.errSend);
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
    >
      <div className="bg-white thinkit-card-surface rounded-3xl max-w-md w-full border border-slate-200 dark:border-slate-700/75 shadow-2xl p-6 space-y-4 relative">
        <button
          type="button"
          onClick={onClose}
          aria-label={lang === 'en' ? 'Close' : 'Cerrar'}
          className="absolute top-4 right-4 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <h3 id="share-modal-title" className="font-heading font-black text-base text-slate-900 dark:text-white">{t.share.title}</h3>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleCopy}
            className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-900/85 dark:border dark:border-slate-700/75 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? t.share.copied : t.share.copyText}</span>
          </button>
          <a
            href={`https://api.whatsapp.com/send?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2.5 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 border border-emerald-200/60 dark:border-emerald-800/60"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{t.share.whatsapp}</span>
          </a>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-700/65 space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {t.share.dmSectionTitle}
          </p>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t.share.notePlaceholder}
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950/65 border border-slate-200 dark:border-slate-700/75 dark:hover:border-slate-600/80 rounded-xl text-xs text-slate-800 dark:text-slate-100 focus:outline-none"
          />

          {errorMsg && <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">{errorMsg}</p>}

          <div className="max-h-52 overflow-y-auto thinkit-scrollbar-auto space-y-2 pr-1">
            {recipients.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">{t.share.noRecipients}</p>
            ) : (
              recipients.map((th) => {
                const isSent = sentToIds.includes(th.id);
                const isSending = sendingId === th.id;
                return (
                  <div
                    key={th.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-2xl bg-slate-50 dark:bg-slate-950/55 dark:border dark:border-slate-700/60"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar src={th.avatar} name={th.name} className="w-8 h-8 rounded-xl shrink-0" />
                      <div className="truncate min-w-0">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{th.name}</p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{th.handle}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isSending || isSent}
                      onClick={() => handleSendToThinker(th.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer ${
                        isSent ? 'bg-emerald-600 text-white' : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      }`}
                    >
                      {isSent ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                      <span>{isSent ? t.share.sent : isSending ? t.share.sending : t.share.send}</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
