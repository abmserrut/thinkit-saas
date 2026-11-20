import React, { useEffect, useRef, useState } from 'react';
import { Smile } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface Props {
  onSelect: (emoji: string) => void;
  align?: 'left' | 'right';
  direction?: 'up' | 'down';
  title?: string;
}

const EMOJI_GROUPS = [
  {
    id: 'expr' as const,
    emojis: ['😂', '🤣', '❤️', '🥹', '🤔', '🤯', '😎', '🙌', '👏', '🔥', '✨', '💯', '🙏', '😅', '😭', '😍'],
  },
  {
    id: 'mind' as const,
    emojis: ['🧠', '💡', '⚡', '🎯', '🛡️', '⚖️', '🌱', '🧘', '💭', '📖', '✍️', '🔍', '🚀', '⏳', '🌟', '💬'],
  },
  {
    id: 'react' as const,
    emojis: ['👍', '👎', '🤝', '💪', '🎉', '👀', '🫶', '🤷', '🫡', '😮', '☕', '🌍', '🎵', '📌', '✅', '💬'],
  },
];

export const EmojiPickerButton: React.FC<Props> = ({
  onSelect,
  align = 'left',
  direction = 'down',
  title,
}) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [groupIdx, setGroupIdx] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const resolvedTitle = title || t.emoji.title;

  return (
    <div ref={wrapperRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={resolvedTitle}
        aria-label={resolvedTitle}
        className={`p-1.5 rounded-xl transition cursor-pointer ${
          open
            ? 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-300'
            : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-indigo-600 dark:hover:text-indigo-400'
        }`}
      >
        <Smile className="w-4 h-4" />
      </button>

      {open && (
        <div
          className={`absolute z-40 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-2.5 space-y-2 ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${direction === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'}`}
        >
          <div className="flex items-center gap-1 border-b border-slate-100 dark:border-slate-800 pb-1.5">
            {EMOJI_GROUPS.map((g, idx) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupIdx(idx)}
                className={`flex-1 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                  groupIdx === idx
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {t.emoji.groups[g.id]}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-8 gap-1">
            {EMOJI_GROUPS[groupIdx].emojis.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  onSelect(em);
                  setOpen(false);
                }}
                className="h-7 w-7 flex items-center justify-center rounded-lg text-base hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                {em}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
