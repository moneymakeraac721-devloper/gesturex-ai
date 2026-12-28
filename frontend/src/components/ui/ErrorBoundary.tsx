import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error: Error) {
    // Error captured for display in fallback UI
    void error;
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="glass-panel rounded-2xl p-6 border border-red-500/40 max-w-xl mx-auto my-10">
          <h2 className="font-display text-lg font-semibold text-red-300">Component Error</h2>
          <p className="mt-2 text-sm text-slate-300">{this.state.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-4 rounded-xl bg-slate-800 px-4 py-2 text-sm text-white hover:bg-slate-700"
          >
            Try Again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
