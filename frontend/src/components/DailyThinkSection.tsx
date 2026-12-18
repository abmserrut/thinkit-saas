import React, { useEffect, useRef, useState } from 'react';
import { EmojiPickerButton } from './EmojiPickerButton';
import { DailyReflection, ThinkerUser, ThoughtPost } from '../types';
import { ThinkItService } from '../services/thinkItService';
import { useI18n } from '../i18n/I18nContext';
import { formatLocalDate, getLocale } from '../utils/formatters';
import {
  BookOpen,
  Moon,
  Sparkles,
  Plus,
  Check,
  Lock,
  BatteryCharging,
  LogIn,
  Download,
  Send,
  X,
  Search,
  Globe,
  ChevronDown,
} from 'lucide-react';
import { ThoughtCard } from './ThoughtCard';
import { Avatar } from './Avatar';

interface Props {
  currentUser: ThinkerUser | null;
  thinkers?: ThinkerUser[];
  privatePosts: ThoughtPost[];
  onOpenAuthModal: () => void;
  onSentToInbox?: () => void;
  onPromotedToFeed?: () => Promise<void> | void;
  onSpark: (postId: string) => void;
  onBounce: (postId: string) => void;
  onAddNeuron: (postId: string, text: string) => void;
  onOpenProfile: (user: ThinkerUser) => void;
  onShareThought?: (post: ThoughtPost) => void;
  onEditThought?: (postId: string, text: string, imageUrl?: string) => Promise<void>;
  onArchiveThought?: (postId: string, archive: boolean) => Promise<void>;
  onDeleteThought?: (postId: string) => Promise<void>;
  onSparkNeuron?: (thoughtId: string, neuronId: string) => Promise<void>;
  onEditNeuron?: (thoughtId: string, neuronId: string, text: string) => Promise<void>;
  onDeleteNeuron?: (thoughtId: string, neuronId: string) => Promise<void>;
}

const MOOD_STYLES = [
  { id: 'muy-bien' as const, color: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800', moodTag: '🔥 Chispa' },
  { id: 'tranquilo' as const, color: 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800', moodTag: '🧘 Calma' },
  { id: 'pensativo' as const, color: 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800', moodTag: '🤔 Duda' },
  { id: 'agotado' as const, color: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800', moodTag: '🌱 Crecimiento' },
  { id: 'inspirado' as const, color: 'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800', moodTag: '💡 Eureka' },
];

export const DailyThinkSection: React.FC<Props> = ({
  currentUser,
  thinkers = [],
  privatePosts,
  onOpenAuthModal,
  onSentToInbox,
  onPromotedToFeed,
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
}) => {
  const { lang, t } = useI18n();
  const [reflections, setReflections] = useState<DailyReflection[]>([]);
  const [currentMood, setCurrentMood] = useState<string>('tranquilo');
  const [energyLevel, setEnergyLevel] = useState<number>(7);
  const [noteText, setNoteText] = useState('');
  const [closingReflection, setClosingReflection] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  const [showMoodMenu, setShowMoodMenu] = useState(false);
  const [showClosingInput, setShowClosingInput] = useState(false);
  const [moodFilter, setMoodFilter] = useState<string>('all');
  const noteInputRef = useRef<HTMLTextAreaElement>(null);

  const insertEmojiToNote = (emoji: string) => {
    const el = noteInputRef.current;
    if (!el) return setNoteText((prev) => prev + emoji);
    const start = el.selectionStart ?? noteText.length;
    const end = el.selectionEnd ?? noteText.length;
    setNoteText(noteText.slice(0, start) + emoji + noteText.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  };
  const [historySearch, setHistorySearch] = useState<string>('');
  const [promotingId, setPromotingId] = useState<string | null>(null);

  const [shareNoteTarget, setShareNoteTarget] = useState<DailyReflection | null>(null);
  const [sendingToId, setSendingToId] = useState<string | null>(null);
  const [sentToIds, setSentToIds] = useState<string[]>([]);
  const [sendError, setSendError] = useState('');
  const [sentNotice, setSentNotice] = useState('');

  useEffect(() => {
    if (!currentUser) {
      setReflections([]);
      return;
    }
    ThinkItService.getDaily()
      .then(setReflections)
      .catch(() => setReflections([]));
  }, [currentUser]);

  const handleSaveReflection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuthModal();
      return;
    }
    if (!noteText.trim()) return;

    setSaving(true);
    try {
      const created = await ThinkItService.createDaily({
        mood: currentMood,
        energy_level: energyLevel,
        thought_note: noteText.trim(),
        closing_reflection: closingReflection.trim() || undefined,
      });
      setReflections((prev) => [created, ...prev]);
      setNoteText('');
      setClosingReflection('');
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const getMoodMeta = (moodId: string) => {
    const style = MOOD_STYLES.find((m) => m.id === moodId);
    const label = t.daily.moods[moodId as keyof typeof t.daily.moods] || moodId;
    return {
      label,
      color: style?.color || 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900/85 dark:text-slate-300 dark:border-slate-700/75',
      moodTag: style?.moodTag || '🌱 Crecimiento',
    };
  };

  const handleDownloadFile = (format: 'txt' | 'md') => {
    const locale = getLocale(lang);
    const isMd = format === 'md';
    const lines: string[] = isMd
      ? [
          `# THINK IT — DAILY THINK (${currentUser?.name || 'Journal'})`,
          `_${new Date().toLocaleString(locale)}_`,
          '',
          '---',
          '',
        ]
      : [
          `THINK IT — DAILY THINK (${currentUser?.name || 'Mi Diario'})`,
          `${new Date().toLocaleString(locale)}`,
          '====================================================',
          '',
        ];

    if (reflections.length > 0) {
      lines.push(isMd ? `## ${t.daily.historyTitle}` : `--- ${t.daily.historyTitle.toUpperCase()} ---`, '');
      reflections.forEach((r) => {
        const moodLabel = getMoodMeta(r.mood).label;
        const formattedDate = formatLocalDate(r.date, lang);
        if (isMd) {
          lines.push(`### ${formattedDate} · ${moodLabel} · ${t.daily.energyWord}: ${r.energyLevel}/10`);
          lines.push(`> ${r.thoughtNote}`);
          if (r.closingReflection) lines.push(`- **${t.daily.closingWord}:** ${r.closingReflection}`);
          lines.push('');
        } else {
          lines.push(`[${formattedDate}] ${t.daily.energyWord}: ${r.energyLevel}/10 | ${moodLabel}`);
          lines.push(`${r.thoughtNote}`);
          if (r.closingReflection) lines.push(`${t.daily.closingWord}: ${r.closingReflection}`);
          lines.push('');
        }
      });
    }

    if (privatePosts.length > 0) {
      lines.push(isMd ? `## ${t.daily.privatePostsTitle}` : `--- ${t.daily.privatePostsTitle.toUpperCase()} ---`, '');
      privatePosts.forEach((p) => {
        const dateStr = new Date(p.createdAt).toLocaleDateString(locale);
        if (isMd) {
          lines.push(`### ${dateStr} ${p.moodTag || ''}`);
          lines.push(p.originalThought);
          if (p.aiSynthesizedOutput) lines.push(`> **Think it AI:** ${p.aiSynthesizedOutput}`);
          lines.push('');
        } else {
          lines.push(`[${dateStr}] ${p.moodTag || ''}`);
          lines.push(p.originalThought);
          if (p.aiSynthesizedOutput) lines.push(`Think it AI: ${p.aiSynthesizedOutput}`);
          lines.push('');
        }
      });
    }

    const blob = new Blob([lines.join('\n')], {
      type: isMd ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thinkit-daily-think-${new Date().toISOString().slice(0, 10)}.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePromoteToFeed = async (ref: DailyReflection) => {
    if (!currentUser) {
      onOpenAuthModal();
      return;
    }
    setPromotingId(ref.id);
    try {
      const meta = getMoodMeta(ref.mood);
      const body = ref.closingReflection
        ? `${ref.thoughtNote}\n\n✨ ${ref.closingReflection}`
        : ref.thoughtNote;
      await ThinkItService.createThought({
        original_thought: body,
        mood_tag: meta.moodTag,
        cross_type: 'none',
        transformed_output: '',
        output_format: 'insight',
        is_zero_rollo: false,
        is_anonymous: false,
        is_private: false,
      });
      setSentNotice(t.daily.promotedToast);
      setTimeout(() => setSentNotice(''), 3000);
      await onPromotedToFeed?.();
    } catch (err) {
      setSendError(err instanceof Error ? err.message : t.daily.sendErr);
    } finally {
      setPromotingId(null);
    }
  };

  const handleSendNoteToThinker = async (targetUser: ThinkerUser) => {
    if (!shareNoteTarget) return;
    setSendError('');
    setSendingToId(targetUser.id);
    try {
      const message = `📓 Daily Think (${formatLocalDate(shareNoteTarget.date, lang)}):\n"${shareNoteTarget.thoughtNote}"${
        shareNoteTarget.closingReflection ? `\n\n✨ ${t.daily.closingWord}: ${shareNoteTarget.closingReflection}` : ''
      }`;
      await ThinkItService.sendMessage({ receiver_id: targetUser.id, content: message });
      setSentToIds((prev) => [...prev, targetUser.id]);
      onSentToInbox?.();
      setSentNotice(`${t.daily.sentToast} ${targetUser.name}`);
      setTimeout(() => setSentNotice(''), 3000);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : t.daily.sendErr);
    } finally {
      setSendingToId(null);
    }
  };

  const otherThinkers = thinkers.filter((tItem) => tItem.id !== currentUser?.id);
  const filteredReflections = reflections.filter((r) => {
    const matchesMood = moodFilter === 'all' || r.mood === moodFilter;
    const q = historySearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      r.thoughtNote.toLowerCase().includes(q) ||
      (r.closingReflection || '').toLowerCase().includes(q) ||
      (formatLocalDate(r.date, lang).toLowerCase().includes(q) || r.date.toLowerCase().includes(q));
    return matchesMood && matchesSearch;
  });

  return (
    <div className="px-2.5 py-3.5 sm:p-6 md:p-8 max-w-2xl mx-auto space-y-5 md:space-y-6">
      <div className="bg-gradient-to-br from-indigo-200/75 via-indigo-50 to-slate-200/70 dark:from-indigo-900 dark:via-slate-900 dark:to-indigo-950 text-slate-900 dark:text-white border border-indigo-300/80 dark:border-indigo-500/25 rounded-3xl p-5 sm:p-6 md:p-8 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_4px_12px_rgba(15,23,42,0.04)] dark:shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-400/25 dark:bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-indigo-700 text-white border border-indigo-700 dark:bg-indigo-500/30 dark:text-indigo-200 dark:border-indigo-400/20">
            <Lock className="w-3.5 h-3.5 text-indigo-100 dark:text-indigo-300" />
            <span>{t.daily.badge}</span>
          </div>
          <h2 className="text-2xl font-black font-heading tracking-tight">{t.daily.title}</h2>
          <p className="text-[14px] md:text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-lg">{t.daily.subtitle}</p>
        </div>
      </div>

      {sentNotice && (
        <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{sentNotice}</span>
        </div>
      )}

      {!currentUser ? (
        <div className="bg-white thinkit-card-surface border border-slate-200 dark:border-slate-700/75 rounded-3xl p-8 text-center space-y-4">
          <Lock className="w-10 h-10 text-indigo-500 mx-auto" />
          <h3 className="font-heading font-black text-base text-slate-900 dark:text-white">{t.daily.guestTitle}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">{t.daily.guestDesc}</p>
          <button
            onClick={onOpenAuthModal}
            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{t.daily.guestBtn}</span>
          </button>
        </div>
      ) : (
        <>
          <div className="bg-white thinkit-card-surface border border-slate-200 dark:border-slate-700/75 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4 md:space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Moon className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-[15.5px] md:text-sm font-bold text-slate-800 dark:text-white">{t.daily.cardTitle}</h3>
              </div>
              <span className="text-[13px] md:text-xs text-slate-500 dark:text-slate-400 font-semibold text-right">
                {new Date().toLocaleDateString(getLocale(lang), {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'short',
                })}
              </span>
            </div>

            <form onSubmit={handleSaveReflection} className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowMoodMenu((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[13.5px] md:text-xs font-bold border transition cursor-pointer ${getMoodMeta(currentMood).color}`}
                  >
                    <span>{getMoodMeta(currentMood).label}</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMoodMenu ? 'rotate-180' : ''}`} />
                  </button>
                  {showMoodMenu && (
                    <div className="absolute left-0 top-full mt-1.5 z-30 w-48 rounded-2xl bg-white dark:bg-slate-950/95 border border-slate-200 dark:border-slate-800 shadow-xl p-1.5 space-y-0.5">
                      {MOOD_STYLES.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => { setCurrentMood(opt.id); setShowMoodMenu(false); }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                            currentMood === opt.id ? 'bg-indigo-600 text-white' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {t.daily.moods[opt.id]}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 text-[13.5px] md:text-xs font-bold text-slate-600 dark:text-slate-300">
                  <BatteryCharging className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>{energyLevel}/10</span>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={energyLevel}
                    onChange={(e) => setEnergyLevel(parseInt(e.target.value, 10))}
                    aria-label={t.daily.energyLabel}
                    className="w-24 sm:w-28 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                  />
                </div>
              </div>

              <textarea
                ref={noteInputRef}
                rows={3}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder={t.daily.notePlaceholder}
                className="w-full bg-slate-50/70 dark:bg-slate-950/65 border border-slate-200 dark:border-slate-700/75 dark:hover:border-slate-600/80 rounded-2xl p-3.5 text-base md:text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition leading-relaxed resize-none"
              />

              {showClosingInput && (
                <input
                  type="text"
                  value={closingReflection}
                  onChange={(e) => setClosingReflection(e.target.value)}
                  placeholder={t.daily.closingPlaceholder}
                  className="w-full bg-slate-50 dark:bg-slate-950/65 border border-slate-200 dark:border-slate-700/75 dark:hover:border-slate-600/80 rounded-xl px-3.5 py-2.5 md:py-2 text-base md:text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              )}

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2 min-w-0">
                  <EmojiPickerButton onSelect={insertEmojiToNote} align="left" direction="up" />
                  <button
                    type="button"
                    onClick={() => setShowClosingInput((v) => !v)}
                    className={`px-3 py-2 sm:py-1.5 rounded-xl text-[13px] md:text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap border transition cursor-pointer ${
                      showClosingInput
                        ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700'
                        : 'bg-indigo-50/80 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-800/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/50'
                    }`}
                  >
                    <Sparkles className="w-4 h-4 md:w-3.5 md:h-3.5 text-indigo-500 shrink-0" />
                    <span>{showClosingInput ? t.daily.hideClosing : t.daily.addClosing}</span>
                  </button>
                  {savedSuccess && (
                    <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1 shrink-0">
                      <Check className="w-4 h-4" />
                    </span>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={!noteText.trim() || saving}
                  className="w-full sm:w-auto justify-center px-4 sm:px-5 py-2.5 sm:py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-[14px] md:text-xs font-extrabold transition flex items-center gap-1.5 shadow-md shadow-indigo-600/20 disabled:opacity-40 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>{saving ? t.daily.savingBtn : t.daily.saveBtn}</span>
                </button>
              </div>
            </form>
          </div>

          {privatePosts.length > 0 && (
            <div className="space-y-4">
              <h3 className="font-heading font-black text-[15px] md:text-sm text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <Lock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>
                  {t.daily.privatePostsTitle} ({privatePosts.length})
                </span>
              </h3>
              <div className="space-y-3">
                {privatePosts.map((post) => (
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
                  />
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading font-black text-[15px] md:text-sm text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <span>{t.daily.historyTitle}</span>
              </h3>

              {(reflections.length > 0 || privatePosts.length > 0) && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDownloadFile('txt')}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900/85 dark:border dark:border-slate-700/70 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-300 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t.daily.exportTxt}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadFile('md')}
                    className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t.daily.exportMd}</span>
                  </button>
                </div>
              )}
            </div>

            {reflections.length > 0 && (
              <div className="space-y-2.5 bg-slate-50/70 thinkit-card-surface p-3 rounded-2xl border border-slate-200/70 dark:border-slate-700/70">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder={t.daily.searchPlaceholder}
                    className="w-full bg-white dark:bg-slate-950/65 border border-slate-200 dark:border-slate-700/75 rounded-xl pl-8 pr-3 py-2 md:py-1.5 text-base md:text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMoodFilter('all')}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                      moodFilter === 'all'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-white dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700/75'
                    }`}
                  >
                    {t.daily.filterAll} ({reflections.length})
                  </button>
                  {MOOD_STYLES.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMoodFilter(opt.id)}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                        moodFilter === opt.id
                          ? `${opt.color} ring-1 ring-indigo-500/40`
                          : 'bg-white dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700/75'
                      }`}
                    >
                      {t.daily.moods[opt.id]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {reflections.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500">{t.daily.noReflections}</p>
            ) : filteredReflections.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500">{t.daily.noFilterMatches}</p>
            ) : (
              filteredReflections.map((ref) => {
                const moodMeta = getMoodMeta(ref.mood);
                return (
                  <div
                    key={ref.id}
                    className="bg-white thinkit-card-surface border border-slate-200/80 dark:border-slate-700/75 rounded-2xl p-4 md:p-5 shadow-xs space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between text-[13px] md:text-xs gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-100">{formatLocalDate(ref.date, lang)}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${moodMeta.color}`}>
                          {moodMeta.label}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-900/85 dark:border dark:border-slate-700/70 px-2 py-0.5 rounded-full">
                          {t.daily.energyWord}: {ref.energyLevel}/10
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={promotingId === ref.id}
                          onClick={() => handlePromoteToFeed(ref)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Globe className="w-3 h-3" />
                          <span>{promotingId === ref.id ? t.daily.promoting : t.daily.promoteBtn}</span>
                        </button>
                        {otherThinkers.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSentToIds([]);
                              setSendError('');
                              setShareNoteTarget(ref);
                            }}
                            title={t.daily.sendInbox}
                            className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Send className="w-3 h-3" />
                            <span>{t.daily.sendInbox}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-[14.5px] md:text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-normal">
                      "{ref.thoughtNote}"
                    </p>
                    {ref.closingReflection && (
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5 text-[13.5px] md:text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
                        <span>
                          {t.daily.closingWord}: {ref.closingReflection}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {shareNoteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white thinkit-card-surface border border-slate-200 dark:border-slate-700/75 rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="font-heading font-black text-sm text-slate-900 dark:text-white">{t.daily.modalTitle}</h4>
              <button
                onClick={() => setShareNoteTarget(null)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 italic bg-slate-50 dark:bg-slate-950/65 dark:border dark:border-slate-700/60 p-3 rounded-2xl line-clamp-3">
              "{shareNoteTarget.thoughtNote}"
            </p>

            {sendError && <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold">{sendError}</p>}

            <div className="space-y-2 max-h-60 overflow-y-auto thinkit-scrollbar-auto pr-1">
              {otherThinkers.map((u) => {
                const isSent = sentToIds.includes(u.id);
                const isSending = sendingToId === u.id;
                return (
                  <div
                    key={u.id}
                    className="w-full flex items-center justify-between gap-3 p-2.5 rounded-2xl border border-slate-200 dark:border-slate-800"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar src={u.avatar} name={u.name} className="w-9 h-9 rounded-xl shrink-0" />
                      <div className="text-left min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{u.name}</p>
                        <p className="text-[11px] text-slate-400 truncate">{u.handle}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={isSending || isSent}
                      onClick={() => handleSendNoteToThinker(u)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer ${
                        isSent ? 'bg-emerald-600 text-white' : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      }`}
                    >
                      {isSent ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                      <span>{isSent ? t.daily.sent : isSending ? t.daily.sending : t.daily.send}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
