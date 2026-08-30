import React, { useState, useEffect } from "react";
import { Sparkles, Loader2, Shield, X, MessageSquare, AlertCircle, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "@/lib/firebase";
import { UserProfile, isPreviewEnvironment, createStandardPreviewUser, saveUser } from "@/utils/userStore";
import { showError, showSuccess } from "@/utils/toast";

export type { UserProfile };

interface AuthModalProps {
  isOpen: boolean;
  onClose?: () => void;
  onLogin: (profile: UserProfile) => void;
  brandName?: string;
  pendingPromptText?: string;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onLogin,
  brandName = "Nexus Plex",
  pendingPromptText = "",
}) => {
  const [isGoogleLoading, setIsGoogleLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>("");
  const [isUnauthorizedDomain, setIsUnauthorizedDomain] = useState<boolean>(false);

  const isPreview = isPreviewEnvironment();

  useEffect(() => {
    if (isOpen) {
      setIsGoogleLoading(false);
      setAuthError("");
      setIsUnauthorizedDomain(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleContinueAsGuest = () => {
    const previewUser = createStandardPreviewUser("Aarnav");
    saveUser(previewUser);
    showSuccess("Continuing as Aarnav (Preview Workspace)");
    onLogin(previewUser);
    onClose?.();
  };

  const handleGoogleSignIn = async () => {
    try {
      setIsGoogleLoading(true);
      setAuthError("");
      setIsUnauthorizedDomain(false);

      const { user, error, isUnauthorizedDomain: domainError } = await signInWithGoogle();

      if (!user && !error) {
        // Redirect flow initiated
        return;
      }

      if (domainError) {
        setIsUnauthorizedDomain(true);
        setIsGoogleLoading(false);
        // Graceful instant Guest mode auto-bypass in preview mode
        const previewUser = createStandardPreviewUser("Aarnav");
        saveUser(previewUser);
        showSuccess("Preview mode detected: Logged in as Guest (Aarnav)");
        onLogin(previewUser);
        onClose?.();
        return;
      }

      if (error || !user) {
        const errCode = (error as any)?.code || "";
        const errMsg = error?.message || "";
        if (
          errCode === "auth/unauthorized-domain" ||
          errMsg.includes("unauthorized-domain") ||
          errMsg.includes("unauthorized domain")
        ) {
          setIsUnauthorizedDomain(true);
          const previewUser = createStandardPreviewUser("Aarnav");
          saveUser(previewUser);
          showSuccess("Preview mode detected: Logged in as Guest (Aarnav)");
          onLogin(previewUser);
          onClose?.();
          return;
        } else if (
          errCode === "auth/popup-closed-by-user" ||
          errCode === "auth/cancelled-popup-request" ||
          errMsg.includes("closed-by-user") ||
          errMsg.includes("cancelled")
        ) {
          setAuthError("Sign-in was cancelled.");
        } else {
          setAuthError(errMsg || "Unable to authenticate with Google. Please try again.");
        }
        setIsGoogleLoading(false);
        return;
      }

      onLogin(user);
    } catch (err: any) {
      console.warn("[Google Auth] Error during sign in:", err);
      const errCode = err?.code || "";
      const errMsg = err?.message || String(err);
      if (
        errCode === "auth/unauthorized-domain" ||
        errMsg.includes("unauthorized-domain") ||
        errMsg.includes("unauthorized domain")
      ) {
        setIsUnauthorizedDomain(true);
        const previewUser = createStandardPreviewUser("Aarnav");
        saveUser(previewUser);
        showSuccess("Preview mode detected: Logged in as Guest (Aarnav)");
        onLogin(previewUser);
        onClose?.();
        return;
      } else if (
        errCode === "auth/popup-closed-by-user" ||
        errCode === "auth/cancelled-popup-request" ||
        errMsg.includes("closed-by-user") ||
        errMsg.includes("cancelled")
      ) {
        setAuthError("Sign-in was cancelled.");
      } else {
        const userMsg = "Unable to authenticate with Google. Please try again.";
        setAuthError(userMsg);
        showError(userMsg);
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-[#0e131f] border border-[#1e2638] rounded-3xl w-full max-w-md p-6 sm:p-8 shadow-2xl relative space-y-5 text-left overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Subtle background glow */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Close Button (if dismissible) */}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-800/60 transition-colors z-20 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Header Badge & Title */}
        <div className="space-y-2 relative z-10">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Sign In Required</span>
          </div>

          <h2 className="text-2xl font-extrabold text-white tracking-tight pt-1">
            Sign In to {brandName}
          </h2>

          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            Sign in with your Google Account to generate media, execute AI commands, and sync your workspace sessions.
          </p>
        </div>

        {/* Pending Prompt Preview Pill */}
        {pendingPromptText && (
          <div className="relative z-10 p-3 rounded-2xl bg-cyan-500/5 border border-cyan-500/20 text-xs text-slate-300 flex items-start gap-2.5">
            <MessageSquare className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-cyan-400 text-[11px] uppercase tracking-wider mb-0.5">
                Pending Prompt Ready to Execute
              </div>
              <p className="text-slate-300 line-clamp-2 italic font-mono text-[11px] leading-relaxed">
                "{pendingPromptText}"
              </p>
            </div>
          </div>
        )}

        {/* Unauthorized Domain / Preview Fallback Action */}
        {(isUnauthorizedDomain || isPreview) && (
          <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-xs space-y-2 relative z-10 animate-in fade-in">
            <div className="flex items-center gap-2 text-amber-400 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Preview Environment Detected</span>
            </div>
            <p className="text-slate-300 text-[12px] leading-relaxed">
              Running in preview mode?{" "}
              <button
                type="button"
                onClick={handleContinueAsGuest}
                className="text-cyan-400 hover:text-cyan-300 font-bold underline underline-offset-2 cursor-pointer transition-colors inline-flex items-center gap-1"
              >
                Click here to continue as guest <ArrowRight className="w-3 h-3 inline" />
              </button>
            </p>
          </div>
        )}

        {authError && !isUnauthorizedDomain && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-rose-300 text-xs flex items-start gap-2.5 relative z-10 animate-in fade-in">
            <Shield className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
            <span className="leading-relaxed">{authError}</span>
          </div>
        )}

        {/* Actions */}
        <div className="space-y-3 relative z-10 pt-1">
          <Button
            type="button"
            disabled={isGoogleLoading}
            onClick={handleGoogleSignIn}
            className="w-full bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm h-12 rounded-2xl shadow-xl shadow-white/5 flex items-center justify-center gap-3 transition-all cursor-pointer border border-slate-200"
          >
            {isGoogleLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-slate-700" />
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.15C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.25-.72-.38-1.49-.38-2.24s.13-1.52.38-2.24V6.61H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.39l3.99-3.15z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.61l3.99 3.15c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
            )}
            <span>{isGoogleLoading ? "Connecting to Google..." : "Sign in with Google"}</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            onClick={handleContinueAsGuest}
            className="w-full text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 text-xs h-9 rounded-xl transition-colors cursor-pointer"
          >
            Running in preview mode? Click here to continue as guest
          </Button>

          <p className="text-[11px] text-center text-slate-500 pt-0.5">
            Secure authentication powered directly by Google Identity.
          </p>
        </div>
      </div>
    </div>
  );
};
