import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Kutilmagan xatolik yuz berdi.' };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('UI ErrorBoundary caught:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#090b12] text-[#f3f0ea] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl bg-[#141a29] border border-white/10 p-6 space-y-4 text-center">
            <h1 className="font-display text-2xl">Sahifa yuklanishida xatolik</h1>
            <p className="text-sm text-[#9da6b8]">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#9b1d3a] hover:bg-[#b52346] px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Qayta yuklash
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
