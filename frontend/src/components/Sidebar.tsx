import React, { useState } from 'react';
import { Logo } from './Logo';
import { ThemeGlyph } from './ThemeGlyph';
import { Avatar } from './Avatar';
import { ThinkerUser } from '../types';
import { useI18n } from '../i18n/I18nContext';
import {
  Compass,
  Sparkles,
  ShieldCheck,
  BookOpen,
  Users,
  MessageSquare,
  User as UserIcon,
  Plus,
  LogOut,
  LogIn,
  HelpCircle,
  Download,
  FlaskConical,
  LifeBuoy,
} from 'lucide-react';

export type AppTab = 'feed' | 'cruce-ia' | 'cero-rollo' | 'daily' | 'thinkers' | 'inbox' | 'profile' | 'demos' | 'feedback';

interface Props {
  currentUser: ThinkerUser | null;
  activeTab: AppTab;
  unreadCount: number;
  onSelectTab: (tab: AppTab) => void;
  onOpenAuthModal: () => void;
  onLogout: () => void;
  onComposeClick: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenTour: () => void;
  canInstall?: boolean;
  onInstallApp?: () => void;
  appleInstallMode?: 'ios' | 'mac-safari' | null;
  onOpenLegal?: (doc: 'terms' | 'privacy') => void;
}

export const Sidebar: React.FC<Props> = ({
  currentUser,
  activeTab,
  unreadCount,
  onSelectTab,
  onOpenAuthModal,
  onLogout,
  onComposeClick,
  isDark,
  onToggleTheme,
  onOpenTour,
  canInstall,
  onInstallApp,
  appleInstallMode,
  onOpenLegal,
}) => {
  const { lang, setLang, t } = useI18n();
  const [showAppleHint, setShowAppleHint] = useState(false);

  const navBtn = (tab: AppTab, label: string, Icon: React.ElementType, emerald = false, badge = 0) => {
    const active = activeTab === tab;
    return (
      <button
        onClick={() => onSelectTab(tab)}
        className={`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl transition duration-150 cursor-pointer ${
          active
            ? emerald
              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-extrabold shadow-xs'
              : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-extrabold shadow-xs'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <span className="flex items-center gap-3.5">
          <Icon
            className={`w-5 h-5 ${
              active
                ? emerald
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          />
          <span>{label}</span>
        </span>
        {badge > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-black">{badge}</span>
        )}
      </button>
    );
  };

  return (
    <aside className="hidden md:flex md:col-span-3 border-r border-slate-300/70 dark:border-slate-800/90 p-5 lg:p-6 flex-col justify-between gap-4 sticky top-0 h-screen overflow-y-auto thinkit-scrollbar-auto bg-white dark:bg-slate-950/90 select-none transition-colors duration-200">
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => onSelectTab('feed')}
          aria-label="Think it"
          className="text-left cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500"
        >
          <Logo size="md" showSlogan={true} />
        </button>

        <nav className="space-y-1 text-sm font-semibold">
          {navBtn('feed', t.nav.feed, Compass)}
          {navBtn('cruce-ia', t.nav.cruceIa, Sparkles)}
          {navBtn('cero-rollo', t.nav.ceroRollo, ShieldCheck, true)}
          {navBtn('daily', t.nav.daily, BookOpen)}
          {navBtn('thinkers', t.nav.thinkers, Users)}
          {navBtn('inbox', t.nav.inbox, MessageSquare, false, unreadCount)}
          <button
            onClick={() => (currentUser ? onSelectTab('profile') : onOpenAuthModal())}
            className={`w-full flex items-center gap-3.5 px-4 py-2.5 rounded-2xl transition duration-150 cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-extrabold shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <UserIcon className={`w-5 h-5 ${activeTab === 'profile' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'}`} />
            <span>{t.nav.profile}</span>
          </button>
          {navBtn('demos', t.nav.demos, FlaskConical)}
          {navBtn('feedback', lang === 'en' ? 'Feedback & Safety' : 'Feedback y Ayuda', LifeBuoy)}
        </nav>

        <button
          onClick={onComposeClick}
          className="w-full py-3.5 px-4 bg-gradient-to-r from-indigo-600 via-indigo-600 to-emerald-700 dark:to-emerald-500 hover:opacity-95 text-white font-extrabold text-sm rounded-2xl shadow-lg shadow-indigo-600/20 transition flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>{t.sidebar.compose}</span>
        </button>
      </div>

      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
        {(canInstall || appleInstallMode) && (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                if (canInstall && onInstallApp) onInstallApp();
                else setShowAppleHint((v) => !v);
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.sidebar.installApp}</span>
            </button>
            {showAppleHint && !canInstall && appleInstallMode && (
              <p className="text-[11px] leading-snug text-emerald-800 dark:text-emerald-200 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/50 rounded-xl px-2.5 py-2">
                {appleInstallMode === 'ios' ? t.drawer.installIosHint : t.drawer.installMacSafariHint}
              </p>
            )}
          </div>
        )}
        <div className="flex items-center justify-between gap-1 px-1">
          <div
            className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-bold"
            title={t.sidebar.langTitle}
          >
            <button
              type="button"
              onClick={() => setLang('es')}
              className={`px-2 py-1 rounded-lg transition cursor-pointer ${
                lang === 'es'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-2 py-1 rounded-lg transition cursor-pointer ${
                lang === 'en'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              EN
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onOpenTour}
              title={t.sidebar.tourTitle}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>{t.sidebar.tour}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              title={isDark ? t.sidebar.lightMode : t.sidebar.darkMode}
              aria-label={isDark ? t.sidebar.lightMode : t.sidebar.darkMode}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/85 dark:border-slate-800/90 bg-white/65 dark:bg-slate-900/65 hover:border-indigo-300/80 dark:hover:border-emerald-400/45 hover:bg-white dark:hover:bg-slate-800/90 motion-safe:transition-colors motion-safe:duration-200 cursor-pointer"
            >
              <ThemeGlyph isDark={isDark} />
            </button>
          </div>
        </div>

        {currentUser ? (
          <div className="flex items-center justify-between p-2 rounded-2xl bg-slate-100/85 dark:bg-slate-800/70 border border-slate-200/90 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className="flex items-center gap-2.5 cursor-pointer overflow-hidden flex-1 min-w-0 group text-left"
            >
              <Avatar
                src={currentUser.avatar}
                name={currentUser.name}
                className="w-10 h-10 rounded-xl shrink-0 ring-2 ring-indigo-500/20 group-hover:ring-indigo-500 transition"
              />
              <div className="truncate min-w-0">
                <p className="font-black text-xs text-slate-800 dark:text-slate-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                  {currentUser.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{currentUser.handle}</p>
              </div>
            </button>

            <button
              type="button"
              onClick={onLogout}
              title={t.sidebar.logout}
              className="p-2 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition rounded-xl hover:bg-white dark:hover:bg-slate-700/80 cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={onOpenAuthModal}
            className="w-full py-2.5 px-3 bg-indigo-600 dark:bg-indigo-600 hover:opacity-90 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{t.sidebar.login}</span>
          </button>
        )}
        {onOpenLegal && (
          <div className="flex items-center justify-center gap-2 text-[11px] text-slate-600 dark:text-slate-400 pt-0.5">
            <button
              type="button"
              onClick={() => onOpenLegal('terms')}
              className="hover:text-indigo-600 dark:hover:text-indigo-300 underline-offset-2 hover:underline cursor-pointer"
            >
              {lang === 'en' ? 'Terms' : 'Términos'}
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onOpenLegal('privacy')}
              className="hover:text-indigo-600 dark:hover:text-indigo-300 underline-offset-2 hover:underline cursor-pointer"
            >
              {lang === 'en' ? 'Privacy' : 'Privacidad'}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
