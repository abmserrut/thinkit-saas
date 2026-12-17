import { Component, Suspense, type ErrorInfo, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

interface Copy {
  loading: string;
  title: string;
  description: string;
  retry: string;
  close: string;
}

function getBoundaryCopy(): Copy {
  const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('thinkit_lang') : null;
  const lang = (stored || (typeof navigator !== 'undefined' ? navigator.language : 'es') || 'es').toLowerCase();
  if (lang.startsWith('en')) {
    return {
      loading: 'Loading section...',
      title: 'Could not load this view',
      description: 'Check your connection and try again.',
      retry: 'Try again',
      close: 'Close',
    };
  }
  return {
    loading: 'Cargando sección...',
    title: 'No pudimos cargar esta vista',
    description: 'Revisa tu conexión e inténtalo de nuevo.',
    retry: 'Reintentar',
    close: 'Cerrar',
  };
}

interface InnerProps {
  children: ReactNode;
  variant: 'page' | 'modal';
  resetKey?: string;
  onDismiss?: () => void;
}

interface InnerState {
  hasError: boolean;
}

class ChunkErrorBoundary extends Component<InnerProps, InnerState> {
  state: InnerState = { hasError: false };

  static getDerivedStateFromError(): InnerState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: InnerProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('Lazy chunk load error:', error, info);
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    const copy = getBoundaryCopy();
    const card = (
      <div
        role="alert"
        className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 text-center space-y-3 shadow-sm"
      >
        <h2 className="font-heading text-base font-black text-slate-900 dark:text-white">{copy.title}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{copy.description}</p>
        <div className="flex items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer"
          >
            {copy.retry}
          </button>
          {this.props.variant === 'modal' && this.props.onDismiss && (
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onDismiss?.();
              }}
              className="min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition cursor-pointer"
            >
              {copy.close}
            </button>
          )}
        </div>
      </div>
    );

    if (this.props.variant === 'modal') {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          {card}
        </div>
      );
    }

    return <div className="px-4 py-12 flex items-center justify-center">{card}</div>;
  }
}

interface LazyBoundaryProps {
  children: ReactNode;
  variant?: 'page' | 'modal';
  resetKey?: string;
  onDismiss?: () => void;
}

export function LazyBoundary({ children, variant = 'page', resetKey, onDismiss }: LazyBoundaryProps) {
  const copy = getBoundaryCopy();
  const fallback =
    variant === 'modal' ? (
      <div
        role="status"
        aria-label={copy.loading}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px]"
      >
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-5 py-3 shadow-xl flex items-center gap-2.5 text-xs font-bold text-slate-700 dark:text-slate-200">
          <Loader2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 motion-safe:animate-spin" aria-hidden="true" />
          <span>{copy.loading}</span>
        </div>
      </div>
    ) : (
      <div
        role="status"
        aria-label={copy.loading}
        className="px-3.5 py-6 sm:p-6 md:p-8 max-w-2xl mx-auto space-y-4"
      >
        <div className="h-9 w-44 rounded-2xl bg-slate-100 dark:bg-slate-800/70 motion-safe:animate-pulse" />
        <div className="h-40 rounded-3xl bg-slate-100 dark:bg-slate-800/70 motion-safe:animate-pulse" />
        <div className="h-40 rounded-3xl bg-slate-100 dark:bg-slate-800/70 motion-safe:animate-pulse" />
      </div>
    );

  return (
    <ChunkErrorBoundary variant={variant} resetKey={resetKey} onDismiss={onDismiss}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </ChunkErrorBoundary>
  );
}
