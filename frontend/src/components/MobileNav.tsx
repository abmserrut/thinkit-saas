import React from 'react';
import { Compass, Sparkles, Plus, ShieldCheck, BookOpen } from 'lucide-react';
import { AppTab } from './Sidebar';
import { useI18n } from '../i18n/I18nContext';

interface Props {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onComposeClick: () => void;
}

export const MobileNav: React.FC<Props> = ({ activeTab, onSelectTab, onComposeClick }) => {
  const { t } = useI18n();

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800/90 px-1.5 pt-1.5 pb-[env(safe-area-inset-bottom)] select-none">
      <div className="grid grid-cols-5 items-center pb-[0.45rem]">
        <button
          type="button"
          onClick={() => onSelectTab('feed')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 py-0.5 transition cursor-pointer ${
            activeTab === 'feed' ? 'text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 dark:text-slate-400 font-semibold'
          }`}
        >
          <span className={`px-2.5 sm:px-3.5 py-1 rounded-full transition ${activeTab === 'feed' ? 'bg-indigo-50 dark:bg-indigo-950/70' : ''}`}>
            <Compass className={`w-[22px] h-[22px] ${activeTab === 'feed' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
          </span>
          <span className="text-[11px] leading-tight tracking-tight">{t.mobileNav.feed}</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('cruce-ia')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 py-0.5 transition cursor-pointer ${
            activeTab === 'cruce-ia' ? 'text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 dark:text-slate-400 font-semibold'
          }`}
        >
          <span className={`px-2.5 sm:px-3.5 py-1 rounded-full transition ${activeTab === 'cruce-ia' ? 'bg-indigo-50 dark:bg-indigo-950/70' : ''}`}>
            <Sparkles className={`w-[22px] h-[22px] ${activeTab === 'cruce-ia' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
          </span>
          <span className="text-[11px] leading-tight tracking-tight">{t.mobileNav.crosses}</span>
        </button>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={onComposeClick}
            aria-label={t.sidebar.compose}
            className="w-[50px] h-[50px] -mt-5 rounded-2xl bg-gradient-to-tr from-indigo-600 to-emerald-400 text-white flex items-center justify-center shadow-lg shadow-indigo-600/30 active:scale-95 transition-transform cursor-pointer"
          >
            <Plus className="w-[26px] h-[26px] stroke-[2.5]" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onSelectTab('cero-rollo')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 py-0.5 transition cursor-pointer ${
            activeTab === 'cero-rollo' ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-500 dark:text-slate-400 font-semibold'
          }`}
        >
          <span className={`px-2.5 sm:px-3.5 py-1 rounded-full transition ${activeTab === 'cero-rollo' ? 'bg-emerald-50 dark:bg-emerald-950/70' : ''}`}>
            <ShieldCheck className={`w-[22px] h-[22px] ${activeTab === 'cero-rollo' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
          </span>
          <span className="text-[11px] leading-tight tracking-tight">{t.mobileNav.zeroFluff}</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('daily')}
          className={`min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 py-0.5 transition cursor-pointer ${
            activeTab === 'daily' ? 'text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-500 dark:text-slate-400 font-semibold'
          }`}
        >
          <span className={`px-2.5 sm:px-3.5 py-1 rounded-full transition ${activeTab === 'daily' ? 'bg-indigo-50 dark:bg-indigo-950/70' : ''}`}>
            <BookOpen className={`w-[22px] h-[22px] ${activeTab === 'daily' ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
          </span>
          <span className="text-[11px] leading-tight tracking-tight">{t.mobileNav.daily}</span>
        </button>
      </div>
    </nav>
  );
};
