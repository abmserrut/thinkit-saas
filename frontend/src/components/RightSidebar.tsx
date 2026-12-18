import React from 'react';
import { ThinkerUser, TrendItem } from '../types';
import { Avatar } from './Avatar';
import { useI18n } from '../i18n/I18nContext';
import { pluralize } from '../utils/formatters';
import { Search, UserPlus, UserCheck, TrendingUp, Share2 } from 'lucide-react';

interface Props {
  suggestedThinkers: ThinkerUser[];
  trends: TrendItem[];
  currentUserId?: string;
  onToggleFollow: (userId: string) => void;
  onOpenInviteModal: () => void;
  onOpenProfile: (user: ThinkerUser) => void;
  onSearchChange: (query: string) => void;
  searchQuery: string;
}

export const RightSidebar: React.FC<Props> = ({
  suggestedThinkers,
  trends,
  currentUserId,
  onToggleFollow,
  onOpenInviteModal,
  onOpenProfile,
  onSearchChange,
  searchQuery,
}) => {
  const { t } = useI18n();
  const visibleThinkers = suggestedThinkers
    .filter((th) => {
      if (th.id === currentUserId || th.isDemo) return false;
      const cleanName = (th.name || '').trim().toLowerCase();
      const cleanHandle = (th.handle || '').trim().toLowerCase();
      if (!cleanName || cleanName === 'string' || cleanHandle === '@string' || cleanHandle === 'string') {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const aHasAvatar = a.avatar && a.avatar.trim() !== '' ? 1 : 0;
      const bHasAvatar = b.avatar && b.avatar.trim() !== '' ? 1 : 0;
      if (bHasAvatar !== aHasAvatar) return bHasAvatar - aHasAvatar;
      return (b.followersCount || 0) - (a.followersCount || 0);
    })
    .slice(0, 6);

  return (
    <aside className="hidden lg:block lg:col-span-3 p-5 xl:p-6 space-y-6 sticky top-0 h-screen overflow-y-auto bg-transparent dark:bg-slate-950/75 transition-colors duration-200">
      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t.rightSidebar.searchPlaceholder}
          className="w-full bg-white dark:bg-slate-950/85 border border-slate-300/80 dark:border-slate-800 dark:hover:border-slate-700 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 shadow-xs transition"
        />
      </div>

      <div className="bg-gradient-to-br from-indigo-200/80 via-indigo-50 to-emerald-100/90 dark:from-indigo-900 dark:via-indigo-950 dark:to-slate-900 text-slate-900 dark:text-white rounded-3xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_4px_12px_rgba(15,23,42,0.04)] dark:shadow-lg relative overflow-hidden group thinkit-gradient-border-strong thinkit-gradient-border-hover">
        <div className="absolute -top-10 -right-10 w-32 h-32 bg-emerald-400/30 dark:bg-emerald-400/20 rounded-full blur-xl group-hover:scale-125 transition-transform duration-500 pointer-events-none" />
        <div className="relative z-10 space-y-2">
          <span className="text-[10px] font-black tracking-wider uppercase text-white bg-emerald-700 border border-emerald-700 dark:text-emerald-300 dark:bg-emerald-950/80 dark:border-emerald-800/50 px-2 py-0.5 rounded-md inline-block">
            {t.rightSidebar.communityBadge}
          </span>
          <h4 className="font-heading font-black text-sm tracking-tight">{t.rightSidebar.inviteTitle}</h4>
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{t.rightSidebar.inviteDesc}</p>
          <button
            onClick={onOpenInviteModal}
            className="w-full mt-2 bg-gradient-to-r from-indigo-600 via-indigo-600 to-emerald-700 hover:brightness-110 text-white shadow-md shadow-indigo-600/20 dark:from-emerald-400 dark:via-emerald-400 dark:to-emerald-500 dark:hover:from-emerald-300 dark:hover:to-emerald-400 dark:hover:brightness-100 dark:text-slate-950 dark:shadow-emerald-500/20 font-black py-2.5 px-3 rounded-xl text-xs transition flex items-center justify-center gap-1.5 cursor-pointer motion-safe:hover:-translate-y-px"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{t.rightSidebar.copyInviteBtn}</span>
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-950/85 dark:bg-gradient-to-br dark:from-slate-900/75 dark:via-slate-950/90 dark:to-slate-950/95 thinkit-gradient-border thinkit-gradient-border-hover overflow-hidden rounded-3xl p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_4px_12px_rgba(15,23,42,0.04)] dark:shadow-xl dark:shadow-black/45">
        <h4 className="font-heading font-black text-xs uppercase tracking-wider text-slate-600 dark:text-slate-400">
          {t.rightSidebar.suggestedTitle}
        </h4>

        {visibleThinkers.length === 0 ? (
          <p className="text-xs text-slate-600 dark:text-slate-400">{t.rightSidebar.noOtherThinkers}</p>
        ) : (
          <div className="space-y-3.5">
            {visibleThinkers.map((thinker) => (
              <div key={thinker.id} className="flex items-center justify-between gap-2">
                <div
                  onClick={() => onOpenProfile(thinker)}
                  className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0 group"
                >
                  <Avatar src={thinker.avatar} name={thinker.name} className="w-9 h-9 rounded-xl shrink-0 ring-1 ring-slate-200 dark:ring-slate-700 group-hover:ring-indigo-500 transition" />
                  <div className="truncate min-w-0">
                    <p className="font-bold text-xs text-slate-800 dark:text-slate-200 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                      {thinker.name}
                    </p>
                    <p className="text-[10px] text-slate-600 dark:text-slate-400 truncate">{thinker.handle}</p>
                  </div>
                </div>

                <button
                  onClick={() => onToggleFollow(thinker.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition shrink-0 flex items-center gap-1 cursor-pointer ${
                    thinker.isFollowing
                      ? 'bg-slate-100 dark:bg-slate-900/90 dark:border dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60'
                  }`}
                >
                  {thinker.isFollowing ? (
                    <>
                      <UserCheck className="w-3 h-3" />
                      <span>{t.rightSidebar.following}</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3 h-3" />
                      <span>{t.rightSidebar.connect}</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-slate-950/85 dark:bg-gradient-to-br dark:from-slate-900/75 dark:via-slate-950/90 dark:to-slate-950/95 thinkit-gradient-border thinkit-gradient-border-hover overflow-hidden rounded-3xl p-5 space-y-3 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_4px_12px_rgba(15,23,42,0.04)] dark:shadow-xl dark:shadow-black/45">
        <h4 className="font-heading font-black text-xs uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
          <TrendingUp className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>{t.rightSidebar.trendsTitle}</span>
        </h4>

        <div className="space-y-2 text-xs">
          {trends.length === 0 ? (
            <div className="p-2.5 rounded-2xl">
              <p className="font-bold text-slate-800 dark:text-slate-200">{t.rightSidebar.emptyTrendTag}</p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">{t.rightSidebar.emptyTrendSubtitle}</p>
            </div>
          ) : (
          trends.map((tr) => {
            const isFallback = Boolean(tr.isFallback || (!tr.query && tr.tag === '#PrimerasChispas'));
            const tagLabel = isFallback ? t.rightSidebar.emptyTrendTag : tr.tag;
            const subtitleLabel = isFallback
              ? t.rightSidebar.emptyTrendSubtitle
              : typeof tr.count === 'number'
                ? `${tr.count} ${pluralize(tr.count, t.rightSidebar.trendSingular, t.rightSidebar.trendPlural)}`
                : tr.subtitle;
            return (
              <div
                key={tr.tag}
                onClick={() => onSearchChange(tr.query)}
                className="p-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-2xl cursor-pointer transition border border-transparent hover:border-slate-200/60 dark:hover:border-slate-700"
              >
                <p className="font-bold text-slate-800 dark:text-slate-200">{tagLabel}</p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">{subtitleLabel}</p>
              </div>
            );
          })
          )}
        </div>
      </div>
    </aside>
  );
};
