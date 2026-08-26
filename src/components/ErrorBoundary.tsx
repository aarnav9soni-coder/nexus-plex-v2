import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RotateCcw, Home, Sparkles } from "lucide-react";
import { showError } from "@/utils/toast";

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      errorInfo: null,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[Nexus ErrorBoundary] Uncaught rendering exception:", error, errorInfo);
    this.setState({ errorInfo });
    try {
      showError(
        error.message ? `Rendering notice: ${error.message.slice(0, 80)}` : "UI encountered a display glitch. Recovering..."
      );
    } catch {
      // Ignore toast failure during hard crash
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (this.props.onReset) {
      try {
        this.props.onReset();
      } catch (e) {
        console.warn("ErrorBoundary onReset handler error:", e);
      }
    }
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center min-h-[250px] w-full bg-[#0B0F17]/90 backdrop-blur-md rounded-2xl border border-rose-500/30 shadow-2xl my-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center mb-4 text-rose-400 shadow-lg shadow-rose-500/10">
            <AlertTriangle className="w-6 h-6 animate-pulse" />
          </div>

          <h3 className="text-base sm:text-lg font-bold text-white mb-2">
            {this.props.fallbackTitle || "Chat View Recovered"}
          </h3>

          <p className="text-xs sm:text-sm text-slate-300 max-w-md mb-5 leading-relaxed">
            {this.props.fallbackMessage ||
              "An unexpected interface rendering issue was caught safely to prevent a black screen. Your message history is preserved."}
          </p>

          {this.state.error?.message && (
            <div className="w-full max-w-lg p-2.5 mb-5 rounded-xl bg-black/50 border border-rose-500/20 text-left font-mono text-[11px] text-rose-300/90 overflow-x-auto truncate">
              {this.state.error.message}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleReset}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#06B6D4] to-[#3B82F6] hover:from-[#06B6D4]/90 hover:to-[#3B82F6]/90 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-cyan-500/20 transition-transform active:scale-95"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Conversation</span>
            </button>

            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-2 border border-slate-700 transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Reload Workspace</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
