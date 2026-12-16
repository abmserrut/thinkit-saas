import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

function getErrorCopy(): { title: string; description: string; action: string } {
  const storedLang = typeof localStorage !== 'undefined' ? localStorage.getItem('thinkit_lang') : null;
  const lang = (
    storedLang ||
    (typeof navigator !== 'undefined' ? navigator.language : 'es') ||
    'es'
  ).toLowerCase();

  if (lang.startsWith('en')) {
    return {
      title: 'Something went wrong',
      description: 'Think it hit an unexpected issue. Your data is safe — try reloading the page.',
      action: 'Reload page',
    };
  }

  return {
    title: 'Algo salió mal',
    description: 'Think it encontró un problema inesperado. Tus datos están a salvo: intenta recargar la página.',
    action: 'Recargar página',
  };
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('Unhandled UI error:', error, errorInfo);
    }
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const copy = getErrorCopy();

    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
            <span aria-hidden="true" className="text-xl font-bold">!</span>
          </div>
          <h1 className="font-heading text-lg font-black text-slate-900 dark:text-slate-100">
            {copy.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">{copy.description}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-5 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition cursor-pointer"
          >
            {copy.action}
          </button>
        </div>
      </div>
    );
  }
}
