import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    // Update state so the next render will show the fallback UI.
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
    // Burada Sentry veya Firebase Crashlytics'e hata gönderilebilir
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center h-full w-full bg-warm-200 dark:bg-slate-950 p-6 text-center">
          <div className="w-full max-w-sm bg-warm-50/95 dark:bg-slate-900/95 limestone-surface p-6 rounded-[10px] border border-limestone-200/10 dark:border-slate-800/80 arch-soft-shadow">
            <h1 className="font-display text-2xl font-medium text-slate-900 dark:text-slate-50 mb-3">
              Bir Hata Oluştu
            </h1>
            <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed mb-6">
              {this.state.error?.message || "Beklenmeyen bir hata meydana geldi."}
            </p>
            <button
              className="w-full min-h-[44px] px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-[8px] active:scale-[0.98] transition-all"
              onClick={() => window.location.reload()}
            >
              Uygulamayı Yeniden Başlat
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
