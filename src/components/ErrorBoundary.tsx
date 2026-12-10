import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    // Update state so the next render will show the fallback UI.
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error inside ErrorBoundary:', error, errorInfo);
  }

  private handleReset = () => {
    // Attempt to recover by resetting state and reloading the page
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, error: null });
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-stone-50 dark:bg-stone-950 flex flex-col items-center justify-center p-6 text-center font-sans" dir="rtl">
          <div className="max-w-md w-full bg-white dark:bg-stone-900 rounded-3xl p-8 shadow-xl border border-stone-100 dark:border-stone-800 space-y-6">
            <div className="w-16 h-16 bg-red-50 dark:bg-red-950/30 rounded-full flex items-center justify-center mx-auto text-red-600 dark:text-red-400">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-50 font-serif">عذراً، حدث خطأ غير متوقع</h1>
              <p className="text-stone-500 dark:text-stone-400 text-sm leading-relaxed">
                لقد واجه التطبيق مشكلة تقنية غير متوقعة. لا تقلق، لم تفقد بياناتك ويمكنك المحاولة مجدداً.
              </p>
            </div>

            {this.state.error && (
              <div className="bg-stone-50 dark:bg-stone-800/50 rounded-xl p-4 text-left font-mono text-xs text-stone-600 dark:text-stone-300 max-h-40 overflow-y-auto border border-stone-100 dark:border-stone-800">
                <span className="font-bold text-red-600 dark:text-red-400">Error:</span> {this.state.error.toString()}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={this.handleReset}
                className="flex-1 flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-white font-medium py-3 px-4 rounded-xl transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer shadow-lg shadow-primary/10 text-sm"
              >
                <RefreshCw className="w-4 h-4 animate-spin-reverse" />
                إعادة تحميل الصفحة
              </button>
              <button
                onClick={this.handleGoHome}
                className="flex-1 flex items-center justify-center gap-2 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 font-medium py-3 px-4 rounded-xl transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer text-sm"
              >
                <Home className="w-4 h-4" />
                العودة للرئيسية
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
