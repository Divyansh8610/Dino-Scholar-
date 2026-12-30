import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application Error:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something interrupted this screen. Reloading usually fixes it.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed.error && typeof parsed.error === 'string') {
          if (parsed.error.includes('Quota exceeded')) {
            friendly = 'Daily database quota reached. Please try again tomorrow after midnight Pacific.';
          } else if (parsed.error.includes('permissions')) {
            friendly = `Access denied for ${parsed.path || 'this record'}. Verify you are signed in with a verified Google account.`;
          } else {
            friendly = parsed.error;
          }
        }
      } catch {
        if (this.state.errorMessage.length < 220) {
          friendly = this.state.errorMessage;
        }
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F7F8FC] dark:bg-[#0F1117] px-6 py-12">
          <div className="max-w-md w-full bg-white dark:bg-[#171A24] border border-[#E7E9EF] dark:border-[#262B3A] rounded-2xl p-8 text-left">
            <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 text-[#D94848] flex items-center justify-center mb-4">
              <AlertCircle className="w-5 h-5" strokeWidth={1.75} />
            </div>
            <h1 className="text-xl font-semibold text-[#171923] dark:text-white mb-2">
              Unable to load view
            </h1>
            <p className="text-sm text-[#737987] dark:text-slate-400 leading-relaxed mb-6">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-medium transition-colors"
            >
              <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
              Reload application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
