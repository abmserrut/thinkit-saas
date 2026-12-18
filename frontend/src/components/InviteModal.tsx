import React, { useRef, useState } from 'react';
import { X, Copy, Check, Sparkles, Share2, Users } from 'lucide-react';
import { ThinkerUser } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { useDialog } from '../hooks/useDialog';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentUser: ThinkerUser | null;
}

export const InviteModal: React.FC<Props> = ({ isOpen, onClose, currentUser }) => {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const handleSlug = currentUser ? currentUser.handle.replace('@', '') : 'thinker';
  const inviteUrl = `${window.location.origin}/?by=${handleSlug}`;

  useDialog({ isOpen, onClose, dialogRef });

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
    >
      <div className="bg-white thinkit-card-surface rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-700/75 p-6 md:p-8 relative overflow-hidden">
        <div className="absolute -top-16 -right-16 w-40 h-40 bg-gradient-to-br from-indigo-500/20 to-emerald-400/20 rounded-full blur-2xl pointer-events-none" />

        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          aria-label={t.invite.close}
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-3 mb-6">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-indigo-600 to-emerald-400 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25">
            <Users className="w-7 h-7" />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{t.invite.badge}</span>
          </span>
          <h3 id="invite-modal-title" className="text-2xl font-black text-slate-900 dark:text-white font-heading">{t.invite.title}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm mx-auto">{t.invite.subtitle}</p>
        </div>

        <div className="bg-slate-50 dark:bg-slate-950/55 border border-slate-200/80 dark:border-slate-700/65 rounded-2xl p-4 mb-5 space-y-2">
          <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
            {t.invite.label}
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={inviteUrl}
              className="flex-1 min-w-0 bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700/75 rounded-xl px-3 py-2 text-xs font-mono text-slate-700 dark:text-slate-300 select-all"
            />
            <button
              onClick={handleCopy}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-indigo-500/20 cursor-pointer shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? t.invite.copied : t.invite.copy}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`${t.invite.whatsappMsg} ${inviteUrl}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 py-2.5 px-3 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs font-bold border border-emerald-200/60 dark:border-emerald-800/60 transition"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{t.invite.whatsappBtn}</span>
          </a>
          <button
            onClick={handleCopy}
            className="flex items-center justify-center gap-2 py-2.5 px-3 bg-slate-100 dark:bg-slate-900/85 dark:border dark:border-slate-700/75 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{t.invite.copyFullBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
