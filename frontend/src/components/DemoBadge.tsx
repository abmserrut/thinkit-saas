import React, { useState, useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

export const DemoBadge: React.FC<{ isDemo?: boolean; compact?: boolean }> = ({ isDemo, compact }) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('touchstart', close); };
  }, [open]);

  if (!isDemo) return null;
  return (
    <span ref={ref} className="relative inline-flex items-center shrink-0" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" title={t.demo.tooltip} aria-label={t.demo.tooltip}
        onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }}
        className={`inline-flex items-center gap-1 rounded-full border border-amber-300/80 dark:border-amber-700/70 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 font-bold cursor-pointer hover:bg-amber-100 dark:hover:bg-amber-900/60 transition ${compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px] md:text-[10px]'}`}>
        <Sparkles className="w-2.5 h-2.5 shrink-0" /><span>{t.demo.badge}</span>
      </button>
      {open && (
        <span role="tooltip" onClick={(e) => e.stopPropagation()}
          className="absolute left-0 top-full mt-1.5 z-50 w-60 max-w-[75vw] p-2.5 rounded-2xl bg-slate-900 dark:bg-slate-800 text-white text-[11px] leading-snug font-medium shadow-xl border border-slate-700">
          {t.demo.tooltip}
        </span>
      )}
    </span>
  );
};
