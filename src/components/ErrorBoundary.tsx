import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let display = error.message || 'Unexpected application error.';
    try {
      const parsed = JSON.parse(display) as { error?: string; operationType?: string };
      if (parsed && parsed.error) {
        display = `Database ${parsed.operationType || 'operation'} failed: ${parsed.error}`;
      }
    } catch {
      // keep original message
    }
    return { hasError: true, message: display };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('DompicPARTY ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[#100d18] p-6 text-white">
          <div className="w-full max-w-md rounded-2xl border border-[#ff65ad]/35 bg-[#1b1525] p-6 text-center">
            <h1 className="font-display text-xl font-extrabold text-white">
              Something went wrong
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#cfc2db] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="mt-5 rounded-xl bg-gradient-to-r from-[#ff65ad] to-[#ff9acb] px-5 py-2.5 text-xs font-extrabold text-[#28101d] cursor-pointer"
            >
              Reload DompicPARTY
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
