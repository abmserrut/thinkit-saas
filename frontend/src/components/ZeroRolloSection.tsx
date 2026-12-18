import React, { useRef, useState } from 'react';
import { ThinkerUser, ThoughtPost } from '../types';
import { ThinkItService } from '../services/thinkItService';
import { ThoughtCard } from './ThoughtCard';
import { EmojiPickerButton } from './EmojiPickerButton';
import { SupportNotice } from './SupportNotice';
import { useI18n } from '../i18n/I18nContext';
import { ShieldCheck, Sparkles, Lock, Eye, ArrowRight, RefreshCw } from 'lucide-react';
import { fireConfetti } from '../utils/confetti';

interface Props {
  currentUser: ThinkerUser | null;
  zeroRolloPosts: ThoughtPost[];
  onAddZeroRolloPost: (payload: {
    original_thought: string;
    is_anonymous: boolean;
    transformed_output: string;
  }) => Promise<void>;
  onRequireAuth: () => void;
  onSpark: (postId: string) => void;
  onBounce: (postId: string) => void;
  onAddNeuron: (postId: string, text: string) => void;
  onOpenProfile: (user: ThinkerUser) => void;
  onShareThought?: (post: ThoughtPost) => void;
  onEditThought?: (postId: string, text: string, imageUrl?: string, removeVideo?: boolean) => Promise<void>;
  onArchiveThought?: (postId: string, archive: boolean) => Promise<void>;
  onDeleteThought?: (postId: string) => Promise<void>;
  onSparkNeuron?: (thoughtId: string, neuronId: string) => Promise<void>;
  onEditNeuron?: (thoughtId: string, neuronId: string, text: string) => Promise<void>;
  onDeleteNeuron?: (thoughtId: string, neuronId: string) => Promise<void>;
  onReportThought?: (post: ThoughtPost) => void;
  onMuteUser?: (user: ThinkerUser) => void;
  onBlockUser?: (user: ThinkerUser) => void;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  loadMoreError?: string | null;
  onLoadMore?: () => void;
}

export const ZeroRolloSection: React.FC<Props> = ({
  currentUser,
  zeroRolloPosts,
  onAddZeroRolloPost,
  onRequireAuth,
  onSpark,
  onBounce,
  onAddNeuron,
  onOpenProfile,
  onShareThought,
  onEditThought,
  onArchiveThought,
  onDeleteThought,
  onSparkNeuron,
  onEditNeuron,
  onDeleteNeuron,
  onReportThought,
  onMuteUser,
  onBlockUser,
  hasMore = false,
  isLoadingMore = false,
  loadMoreError = null,
  onLoadMore,
}) => {
  const { t, lang } = useI18n();
  const [text, setText] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [isPublishing, setIsPublishing] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const insertEmoji = (emoji: string) => {
    const el = inputRef.current;
    if (!el) return setText((prev) => prev + emoji);
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    setText(text.slice(0, start) + emoji + text.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return onRequireAuth();
    if (!text.trim()) return;

    setIsPublishing(true);
    let aiSynthesis = '';
    try {
      const res = await ThinkItService.synthesizeThought({
        thought: text.trim(),
        cross_source: lang === 'en' ? 'Zero Fluff Space • Grounded Clarity' : 'Espacio Cero Rollo • Resolución Humana',
        cross_quote:
          lang === 'en'
            ? 'You cannot control how others react, only how you choose to protect your own energy.'
            : 'No puedes controlar cómo reaccionan los demás, solo cómo decides cuidar tu propia energía.',
        format: 'action',
        lang,
      });
      aiSynthesis = res.synthesized_output;
    } catch {
      aiSynthesis =
        lang === 'en'
          ? 'Take a brief pause, focus on what is within your control today, and take one concrete step.'
          : 'Haz una pausa breve, identifica qué sí está bajo tu control hoy y da el primer paso concreto.';
    }

    try {
      await onAddZeroRolloPost({
        original_thought: text.trim(),
        is_anonymous: isAnonymous,
        transformed_output: aiSynthesis,
      });
      setText('');
      fireConfetti({ particleCount: 40, spread: 50, origin: { y: 0.7 } });
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div className="px-2.5 py-3.5 sm:p-6 md:p-8 max-w-2xl mx-auto space-y-5 md:space-y-6">
      <div className="bg-gradient-to-br from-emerald-200/75 via-emerald-50 to-teal-100/85 dark:from-emerald-950 dark:via-slate-900 dark:to-teal-950 text-slate-900 dark:text-white border border-emerald-300/80 dark:border-emerald-500/25 rounded-3xl p-6 md:p-8 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_4px_12px_rgba(15,23,42,0.04)] dark:shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-400/25 dark:bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-700 text-white border border-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-400/20">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{t.zeroRollo.badge}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black font-heading tracking-tight">{t.zeroRollo.title}</h2>
          <p className="text-[14px] md:text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-lg">{t.zeroRollo.subtitle}</p>
        </div>
      </div>

      <SupportNotice compact />

      <form onSubmit={handleSubmit} className="bg-white thinkit-card-surface border border-slate-200/80 dark:border-slate-700/75 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-[14px] md:text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>{t.zeroRollo.promptLabel}</span>
          </span>
          <button
            type="button"
            onClick={() => setIsAnonymous(!isAnonymous)}
            title={t.zeroRollo.anonTitle}
            className={`px-3 py-1.5 md:px-2.5 md:py-1 rounded-xl text-[13px] md:text-[11px] font-bold flex items-center gap-1.5 border transition cursor-pointer ${
              isAnonymous
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                : 'bg-slate-100 dark:bg-slate-900/85 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700/75'
            }`}
          >
            {isAnonymous ? <Lock className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{isAnonymous ? t.zeroRollo.anonOn : t.zeroRollo.anonOff}</span>
          </button>
        </div>

        <textarea
          ref={inputRef}
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.zeroRollo.placeholder}
          className="w-full bg-slate-50/70 dark:bg-slate-950/65 border border-slate-200/80 dark:border-slate-700/75 dark:hover:border-slate-600/80 rounded-2xl p-3.5 text-base md:text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 resize-none"
        />

        <div className="flex items-center justify-between gap-2 pt-1">
          <EmojiPickerButton onSelect={insertEmoji} />
          <button
            type="submit"
            disabled={!text.trim() || isPublishing}
            className="px-4 sm:px-5 py-2.5 sm:py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-[14px] sm:text-sm rounded-2xl shadow-md shadow-emerald-600/20 transition flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
          >
            <span>{isPublishing ? t.zeroRollo.publishingBtn : t.zeroRollo.publishBtn}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>

      <div className="space-y-4">
        {zeroRolloPosts.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-10">{t.zeroRollo.empty}</p>
        ) : (
          <>
            {zeroRolloPosts.map((post) => (
            <ThoughtCard
              key={post.id}
              post={post}
              onSpark={onSpark}
              onBounce={onBounce}
              onAddNeuron={onAddNeuron}
              onOpenProfile={onOpenProfile}
              onShareThought={onShareThought}
              onEditThought={onEditThought}
              onArchiveThought={onArchiveThought}
              onDeleteThought={onDeleteThought}
              onSparkNeuron={onSparkNeuron}
              onEditNeuron={onEditNeuron}
              onDeleteNeuron={onDeleteNeuron}
              onReportThought={onReportThought}
              onMuteUser={onMuteUser}
              onBlockUser={onBlockUser}
            />
          ))}
            {hasMore && onLoadMore && (
              <div className="flex flex-col items-center gap-2 pt-2">
                {loadMoreError && (
                  <p role="alert" className="text-xs text-rose-600 dark:text-rose-400 text-center">
                    {loadMoreError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={onLoadMore}
                  disabled={isLoadingMore}
                  className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700/75 bg-white dark:bg-slate-900/75 hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-sm transition inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isLoadingMore && <RefreshCw className="w-3.5 h-3.5 motion-safe:animate-spin" aria-hidden="true" />}
                  <span>{isLoadingMore ? t.feed.loadingMore : t.feed.loadMore}</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
