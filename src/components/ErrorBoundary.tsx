import React, { Component, type ReactNode } from "react";
import { AlertTriangle, RefreshCw, Trash2 } from "lucide-react";
import { LocalEatsLogo } from "./LocalEatsLogo";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error("[ErrorBoundary caught unhandled exception]:", error, errorInfo);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handleClearCacheAndReload = (): void => {
    try {
      localStorage.removeItem("localeats_cached_shops");
      localStorage.removeItem("localeats_cached_menu_items");
      localStorage.removeItem("localeats_cached_orders");
    } catch {
      // Ignore cache clearing errors
    }
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-surface flex flex-col items-center justify-center p-6 text-on-surface">
          <div className="w-full max-w-lg bg-surface-container rounded-2xl p-8 border border-outline-variant/20 shadow-xl flex flex-col items-center text-center">
            <div className="mb-6">
              <LocalEatsLogo />
            </div>

            <div className="w-14 h-14 rounded-2xl bg-error/10 text-error flex items-center justify-center mb-4">
              <AlertTriangle size={28} />
            </div>

            <h1 className="text-xl font-bold text-on-surface mb-2">
              Something went wrong
            </h1>
            <p className="text-sm text-on-surface-variant mb-6 leading-relaxed">
              Reload the app to continue. Check Orders before repeating an action if its result was not confirmed.
            </p>

            <details className="w-full text-left text-sm text-on-surface-variant mb-5">
              <summary className="min-h-11 flex items-center cursor-pointer font-semibold">Support details</summary>
              <p className="text-xs leading-relaxed">App display error. Reloading or refreshing saved views does not clear account details or pending action records. If it persists, contact LocalEats support.</p>
            </details>

            <div className="w-full flex flex-col sm:flex-row gap-3">
              <button
                onClick={this.handleReload}
                className="flex-1 py-3 px-4 rounded-xl bg-primary text-on-primary font-bold text-sm flex items-center justify-center gap-2 shadow hover:bg-primary-hover transition-colors"
              >
                <RefreshCw size={16} />
                <span>Reload app</span>
              </button>
              <button
                onClick={this.handleClearCacheAndReload}
                className="flex-1 py-3 px-4 rounded-xl bg-surface-container-high text-on-surface font-bold text-sm flex items-center justify-center gap-2 border border-outline-variant/20 hover:bg-surface-container-highest transition-colors"
              >
                <Trash2 size={16} />
                <span>Refresh saved views</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
