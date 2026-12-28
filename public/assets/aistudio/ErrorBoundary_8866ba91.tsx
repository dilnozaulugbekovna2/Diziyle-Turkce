import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('UI ErrorBoundary caught:', error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#090b12] text-[#f3f0ea] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#141a29] border border-white/10 rounded-xl p-8 text-center">
            <h1 className="font-display text-2xl font-semibold mb-3">Kutilmagan xatolik yuz berdi</h1>
            <p className="text-sm text-[#9da6b8] mb-6">
              Sahifani yangilab qayta urinib ko‘ring. Agar xatolik takrorlansa, tizimga qayta kiring.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#9b1d3a] hover:bg-[#b82447] text-white text-sm font-medium transition-colors"
            >
              Sahifani yangilash
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
