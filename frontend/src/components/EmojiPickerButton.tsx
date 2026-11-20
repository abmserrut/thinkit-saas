import React, { useEffect, useRef, useState } from 'react';
import { Smile } from 'lucide-react';

interface Props {
  onSelect: (emoji: string) => void;
  align?: 'left' | 'right';
  direction?: 'up' | 'down';
  title?: string;
}

const EMOJI_GROUPS = [
  {
    id: 'expr',
    label: 'Expresión',
    emojis: ['😂', '🤣', '❤️', '🥹', '🤔', '🤯', '😎', '🙌', '👏', '🔥', '✨', '💯', '🙏', '😅', '😭', '😍'],
  },
  {
    id: 'mind',
    label: 'Ideas',
    emojis: ['🧠', '💡', '⚡', '🎯', '🛡️', '⚖️', '🌱', '🧘', '💭', '📖', '✍️', '🔍', '🚀', '⏳', '🌟', '💬'],
  },
  {
    id: 'react',
    label: 'Reacción',
    emojis: ['👍', '👎', '🤝', '💪', '🎉', '👀', '🫶', '🤷', '🫡', '😮', '☕', '🌍', '🎵', '📌', '✅', '💬'],
  },
];

export const EmojiPickerButton: React.FC<Props> = ({
  onSelect,
  align = 'left',
  direction = 'down',
  title = 'Insertar emoji',
}) => {
  const [open, setOpen] = useState(false);
  const [groupIdx, setGroupIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-block shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={title}
        aria-label={title}
        className={`flex items-center justify-center p-1.5 rounded-xl border transition cursor-pointer ${
          open
            ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400'
            : 'bg-slate-100 dark:bg-slate-800 border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
        }`}
      >
        <Smile className="w-4 h-4" />
      </button>

      {open && (
        <div
          className={`absolute z-40 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl p-2.5 space-y-2 ${
            direction === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'
          } ${align === 'right' ? 'right-0' : 'left-0'}`}
        >
          <div className="flex gap-1 border-b border-slate-100 dark:border-slate-800 pb-1.5">
            {EMOJI_GROUPS.map((g, idx) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupIdx(idx)}
                className={`flex-1 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  groupIdx === idx
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-8 gap-1">
            {EMOJI_GROUPS[groupIdx].emojis.map((em, i) => (
              <button
                key={`${em}-${i}`}
                type="button"
                onClick={() => {
                  onSelect(em);
                  setOpen(false);
                }}
                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-base transition cursor-pointer"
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
