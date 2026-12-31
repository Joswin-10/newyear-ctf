import { Component, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="velvet-sky flex min-h-screen items-center justify-center p-6 text-[#faf5ee]">
          <div className="ivory-card max-w-md rounded-3xl p-8 text-center">
            <AlertTriangle className="mx-auto h-9 w-9 text-[#590c1c]" aria-hidden="true" />
            <h1 className="font-display mt-4 text-3xl font-semibold text-[#260910]">
              Something went awry
            </h1>
            <p className="mt-2 text-sm text-[#5d3039]">
              An unexpected display error occurred. Please reload to return safely to the event
              portal.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#590c1c] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#faf5ee] transition hover:bg-[#3d0611]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reload Page
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
