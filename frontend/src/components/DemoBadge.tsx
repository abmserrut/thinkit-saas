import React, { useState, useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

const DemoPopover: React.FC<{ align?: 'left' | 'right'; title: string; text: string }> = ({ align = 'left', title, text }) => (
  <span role="tooltip" onClick={(e) => e.stopPropagation()}
    className={`fixed inset-x-4 bottom-20 sm:bottom-auto sm:inset-x-auto sm:absolute sm:top-full sm:mt-2 z-50 sm:w-64 p-3 rounded-2xl bg-slate-900/95 dark:bg-slate-800/95 backdrop-blur-md text-white text-[11.5px] leading-snug font-medium shadow-2xl border border-indigo-400/35 dark:border-slate-700 pointer-events-auto ${align === 'right' ? 'sm:right-0 sm:left-auto' : 'sm:left-0'}`}>
    <span className="flex items-center gap-1 text-indigo-300 font-bold text-[10.5px] uppercase tracking-wider mb-1">
      <Sparkles className="w-3 h-3 shrink-0" /><span>{title}</span>
    </span>
    <span className="block text-slate-100">{text}</span>
  </span>
);

export const DemoBadge: React.FC<{ isDemo?: boolean; compact?: boolean; align?: 'left' | 'right' }> = ({ isDemo, compact, align = 'left' }) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | TouchEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('touchstart', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('touchstart', close); };
  }, [open]);
  if (!isDemo) return null;
  return (
    <span ref={ref} className="relative inline-flex items-center shrink-0" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" title={t.demo.tooltip} aria-label={t.demo.tooltip} onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}
        className={`inline-flex items-center gap-1 rounded-full border border-slate-200/90 dark:border-slate-700/80 bg-slate-100/90 dark:bg-slate-800/80 text-slate-500 dark:text-slate-300 font-semibold cursor-pointer hover:bg-slate-200/80 dark:hover:bg-slate-700/80 transition ${compact ? 'px-1.5 py-[1px] text-[9.5px] leading-tight' : 'px-2 py-0.5 text-[10px] leading-tight'}`}>
        <Sparkles className="w-2.5 h-2.5 shrink-0 text-indigo-500 dark:text-indigo-400" /><span>{t.demo.badge}</span>
      </button>
      {open && <DemoPopover align={align} title={t.demo.badge} text={t.demo.tooltip} />}
    </span>
  );
};

export const DemoAvatarWrap: React.FC<{ isDemo?: boolean; align?: 'left' | 'right'; children: React.ReactNode }> = ({ isDemo, align = 'left', children }) => {
  const { t } = useI18n();
  const [hover, setHover] = useState(false);
  if (!isDemo) return <>{children}</>;
  return (
    <span className="relative inline-flex shrink-0" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      {children}
      {hover && <DemoPopover align={align} title={t.demo.badge} text={t.demo.tooltip} />}
    </span>
  );
};
