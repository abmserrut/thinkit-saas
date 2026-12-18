import React from 'react';
import { ArrowLeft, RefreshCw } from 'lucide-react';
import { ThinkerUser, ThoughtPost } from '../types';
import { ThoughtCard } from './ThoughtCard';
import { useI18n } from '../i18n/I18nContext';

interface Props {
  post: ThoughtPost | null;
  isLoading: boolean;
  error: string | null;
  onBack: () => void;
  onRetry: () => void;
  onSpark: (postId: string) => void;
  onBounce: (postId: string) => void;
  onAddNeuron: (postId: string, text: string) => void | Promise<void>;
  onOpenProfile: (user: ThinkerUser) => void;
  onShareThought: (post: ThoughtPost) => void;
  onEditThought: (postId: string, text: string, imageUrl?: string, removeVideo?: boolean) => Promise<void>;
  onArchiveThought: (postId: string, archive: boolean) => Promise<void>;
  onDeleteThought: (postId: string) => Promise<void>;
  onSparkNeuron: (thoughtId: string, neuronId: string) => Promise<void>;
  onEditNeuron: (thoughtId: string, neuronId: string, text: string) => Promise<void>;
  onDeleteNeuron: (thoughtId: string, neuronId: string) => Promise<void>;
  onReportThought: (post: ThoughtPost) => void;
  onMuteUser: (user: ThinkerUser) => void;
  onBlockUser: (user: ThinkerUser) => void;
}

export const ThoughtDetailView: React.FC<Props> = ({
  post,
  isLoading,
  error,
  onBack,
  onRetry,
  onSpark,
  onBounce,
  onAddNeuron,
  onOpenProfile,
  onShareThought,
  onEditThought,
  onArchiveThought,
  onDeleteThought,
  onSparkNeuron,
  onEditNeuron,
  onDeleteNeuron,
  onReportThought,
  onMuteUser,
  onBlockUser,
}) => {
  const { lang } = useI18n();
  const isEn = lang === 'en';

  return (
    <div className="px-3.5 py-4 sm:p-6 md:p-8 max-w-2xl mx-auto space-y-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[44px] px-3 rounded-xl text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isEn ? 'Back' : 'Volver'}</span>
        </button>
        <h1 className="font-heading font-black text-lg text-slate-900 dark:text-white">
          {isEn ? 'Thought' : 'Pensamiento'}
        </h1>
      </div>

      {isLoading ? (
        <div role="status" aria-label={isEn ? 'Loading thought' : 'Cargando pensamiento'} className="space-y-4">
          <div className="h-48 rounded-3xl bg-slate-100 thinkit-card-surface dark:border dark:border-slate-700/70 motion-safe:animate-pulse" />
        </div>
      ) : post ? (
        <ThoughtCard
          post={post}
          onSpark={onSpark}
          onBounce={onBounce}
          onAddNeuron={onAddNeuron}
          onOpenProfile={onOpenProfile}
          onShareThought={onShareThought}
          onEditThought={onEditThought}
          onArchiveThought={onArchiveThought}
          onDeleteThought={onDeleteThought}
          onSparkNeuron={onSparkNeuron}
          onEditNeuron={onEditNeuron}
          onDeleteNeuron={onDeleteNeuron}
          onReportThought={onReportThought}
          onMuteUser={onMuteUser}
          onBlockUser={onBlockUser}
        />
      ) : (
        <div
          role="alert"
          className="rounded-3xl border border-slate-200 dark:border-slate-700/75 bg-white thinkit-card-surface p-8 text-center space-y-3"
        >
          <p className="font-heading font-black text-base text-slate-900 dark:text-white">
            {isEn ? 'Thought not available' : 'Pensamiento no disponible'}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {error || (isEn ? 'It may be private, archived, or removed.' : 'Puede ser privado, archivado o eliminado.')}
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isEn ? 'Try again' : 'Reintentar'}</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-slate-900/85 dark:border dark:border-slate-700/75 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition cursor-pointer"
            >
              {isEn ? 'Go to feed' : 'Ir al inicio'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
