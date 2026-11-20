import React from 'react';
import { Compass, Sparkles, Plus, ShieldCheck, BookOpen, User } from 'lucide-react';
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
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 px-3 py-2 flex items-center justify-around select-none">
      <button
        onClick={() => onSelectTab('feed')}
        className={`flex flex-col items-center gap-1 p-1.5 transition ${
          activeTab === 'feed' ? 'text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-400 dark:text-slate-500'
        }`}
      >
        <Compass className="w-5 h-5" />
        <span className="text-[10px]">{t.mobileNav.feed}</span>
      </button>

      <button
        onClick={() => onSelectTab('cruce-ia')}
        className={`flex flex-col items-center gap-1 p-1.5 transition ${
          activeTab === 'cruce-ia' ? 'text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-400 dark:text-slate-500'
        }`}
      >
        <Sparkles className="w-5 h-5" />
        <span className="text-[10px]">{t.mobileNav.crosses}</span>
      </button>

      <button
        onClick={onComposeClick}
        className="w-11 h-11 -mt-5 rounded-2xl bg-gradient-to-tr from-indigo-600 to-emerald-400 text-white flex items-center justify-center shadow-lg shadow-indigo-600/30 active:scale-95 transition-transform"
      >
        <Plus className="w-6 h-6 stroke-[2.5]" />
      </button>

      <button
        onClick={() => onSelectTab('cero-rollo')}
        className={`flex flex-col items-center gap-1 p-1.5 transition ${
          activeTab === 'cero-rollo' ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-400 dark:text-slate-500'
        }`}
      >
        <ShieldCheck className="w-5 h-5" />
        <span className="text-[10px]">{t.mobileNav.zeroFluff}</span>
      </button>

      <button
        onClick={() => onSelectTab('daily')}
        className={`flex flex-col items-center gap-1 p-1.5 transition ${
          activeTab === 'daily' ? 'text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-400 dark:text-slate-500'
        }`}
      >
        <BookOpen className="w-5 h-5" />
        <span className="text-[10px]">{t.mobileNav.daily}</span>
      </button>

      <button
        onClick={() => onSelectTab('profile')}
        className={`flex flex-col items-center gap-1 p-1.5 transition ${
          activeTab === 'profile' ? 'text-indigo-600 dark:text-indigo-400 font-bold' : 'text-slate-400 dark:text-slate-500'
        }`}
      >
        <User className="w-5 h-5" />
        <span className="text-[10px]">{t.mobileNav.profile}</span>
      </button>
    </div>
  );
};
