import React, { useRef, useState } from 'react';
import { AppTab } from './Sidebar';
import { Sparkles, BookOpen, ShieldCheck, HeartHandshake, X, ArrowRight, ArrowLeft } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useDialog } from '../hooks/useDialog';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab: (tab: AppTab) => void;
}

const STEP_META: {
  tab: AppTab;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { tab: 'feed', icon: Sparkles },
  { tab: 'feed', icon: Sparkles },
  { tab: 'daily', icon: BookOpen },
  { tab: 'feed', icon: HeartHandshake },
];

export const OnboardingTourModal: React.FC<Props> = ({ isOpen, onClose, onNavigateTab }) => {
  const { t } = useI18n();
  const [stepIdx, setStepIdx] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);

  const handleDismiss = () => {
    setStepIdx(0);
    onClose();
  };

  useDialog({ isOpen, onClose: handleDismiss, dialogRef });

  if (!isOpen) return null;

  const currentStep = t.tour.steps[stepIdx];
  const Icon = STEP_META[stepIdx].icon;
  const isLast = stepIdx === STEP_META.length - 1;

  const goTo = (nextIdx: number) => {
    setStepIdx(nextIdx);
    onNavigateTab(STEP_META[nextIdx].tab);
  };

  const handleFinish = () => {
    setStepIdx(0);
    onNavigateTab('feed');
    onClose();
  };

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleDismiss();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-md bg-white thinkit-card-surface border border-slate-200 dark:border-slate-700/75 rounded-3xl shadow-2xl overflow-hidden">
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-[11px] font-black uppercase tracking-wider">
              <Icon className="w-3.5 h-3.5" />
              <span>{currentStep.badge}</span>
            </span>
            <button
              type="button"
              onClick={handleFinish}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center p-1.5 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              aria-label={t.tour.closeAria}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2">
            <h3 id="tour-modal-title" className="font-heading text-lg font-black text-slate-900 dark:text-white leading-snug">
              {currentStep.title}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {currentStep.description}
            </p>
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/55 border border-slate-200/80 dark:border-slate-700/65 text-xs text-slate-700 dark:text-slate-200 font-medium flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              <span>{currentStep.highlight}</span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-1.5 pt-1">
            {STEP_META.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`${t.tour.stepAria} ${i + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  i === stepIdx ? 'w-6 bg-indigo-600' : 'w-2 bg-slate-200 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/65">
            <button
              type="button"
              onClick={handleFinish}
              className="min-h-[44px] text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 px-2 py-1.5 cursor-pointer"
            >
              {t.tour.skip}
            </button>

            <div className="flex items-center gap-2">
              {stepIdx > 0 && (
                <button
                  type="button"
                  onClick={() => goTo(stepIdx - 1)}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-900/85 dark:border dark:border-slate-700/75 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t.tour.back}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => (isLast ? handleFinish() : goTo(stepIdx + 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition shadow-sm shadow-indigo-600/25 cursor-pointer"
              >
                <span>{isLast ? t.tour.finish : t.tour.next}</span>
                {!isLast && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
