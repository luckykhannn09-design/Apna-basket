import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Apna Basket ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF6F0] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 shadow-sm border border-[#E7DCD0] text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#6B1228]/10 text-[#6B1228] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#1F1215] mb-2">
              Something went wrong
            </h2>
            <p className="text-sm text-[#6B5A5E] mb-6 break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3B0A18] text-white text-sm font-semibold hover:bg-[#520F22] transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Apna Basket
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
