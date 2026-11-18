import React from 'react';
import { Logo } from './Logo';
import { Avatar } from './Avatar';
import { ThinkerUser } from '../types';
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
  Sun,
  Moon,
} from 'lucide-react';

export type AppTab = 'feed' | 'cruce-ia' | 'cero-rollo' | 'daily' | 'thinkers' | 'inbox' | 'profile';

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
}) => {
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
    <aside className="hidden md:flex md:col-span-3 border-r border-slate-200/80 dark:border-slate-800 p-5 lg:p-6 flex-col justify-between sticky top-0 h-screen bg-white dark:bg-slate-900 select-none transition-colors duration-200">
      <div className="space-y-6">
        <div onClick={() => onSelectTab('feed')}>
          <Logo size="md" showSlogan={true} />
        </div>

        <nav className="space-y-1 text-sm font-semibold">
          {navBtn('feed', 'Explorar Feed', Compass)}
          {navBtn('cruce-ia', 'Cruces con IA', Sparkles)}
          {navBtn('cero-rollo', 'Espacio Cero Rollo', ShieldCheck, true)}
          {navBtn('daily', 'Daily Think (Diario)', BookOpen)}
          {navBtn('thinkers', 'Mis Thinkers', Users)}
          {navBtn('inbox', 'Mensajes', MessageSquare, false, unreadCount)}
          <button
            onClick={() => (currentUser ? onSelectTab('profile') : onOpenAuthModal())}
            className={`w-full flex items-center gap-3.5 px-4 py-2.5 rounded-2xl transition duration-150 cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-extrabold shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <UserIcon className={`w-5 h-5 ${activeTab === 'profile' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'}`} />
            <span>Mi Perfil</span>
          </button>
        </nav>

        <button
          onClick={onComposeClick}
          className="w-full py-3.5 px-4 bg-gradient-to-r from-indigo-600 via-indigo-600 to-emerald-500 hover:opacity-95 text-white font-extrabold text-sm rounded-2xl shadow-lg shadow-indigo-600/20 transition flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>Soltar Pensamiento</span>
        </button>
      </div>

      <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
        {currentUser ? (
          <div className="flex items-center justify-between p-2 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-800">
            <div
              onClick={() => onSelectTab('profile')}
              className="flex items-center gap-2.5 cursor-pointer overflow-hidden flex-1 min-w-0 group"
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
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={onToggleTheme}
                title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                className="p-2 text-slate-500 hover:text-amber-500 dark:text-slate-400 dark:hover:text-amber-400 transition rounded-xl hover:bg-white dark:hover:bg-slate-700/80 cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-500" />}
              </button>
              <button
                onClick={onLogout}
                title="Cerrar sesión"
                className="p-2 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 transition rounded-xl hover:bg-white dark:hover:bg-slate-700/80 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenAuthModal}
              className="flex-1 py-2.5 px-3 bg-slate-900 dark:bg-indigo-600 hover:opacity-90 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Entrar / Registrarse</span>
            </button>
            <button
              onClick={onToggleTheme}
              title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className="p-2.5 text-slate-500 hover:text-amber-500 dark:text-slate-400 dark:hover:text-amber-400 transition rounded-xl bg-slate-100 dark:bg-slate-800 cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-500" />}
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};