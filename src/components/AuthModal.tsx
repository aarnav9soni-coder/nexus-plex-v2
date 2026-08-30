import React, { useState, useEffect } from "react";
import { Sparkles, Loader2, Shield, X, MessageSquare, AlertCircle, ArrowRight, Mail, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  signInWithApple,
  signInWithGitHub,
  sendMagicLinkEmail,
  createGuestProfile,
} from "@/lib/firebase";
import { UserProfile, isPreviewEnvironment, saveUser } from "@/utils/userStore";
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
  const [loadingProvider, setLoadingProvider] = useState<"apple" | "github" | "magic_link" | null>(null);
  const [emailInput, setEmailInput] = useState<string>("");
  const [magicLinkSent, setMagicLinkSent] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>("");
  const [isUnauthorizedDomain, setIsUnauthorizedDomain] = useState<boolean>(false);

  const isPreview = isPreviewEnvironment();

  useEffect(() => {
    if (isOpen) {
      setLoadingProvider(null);
      setAuthError("");
      setIsUnauthorizedDomain(false);
      setMagicLinkSent(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleContinueAsGuest = (guestName = "Guest User") => {
    const guest = createGuestProfile(guestName);
    saveUser(guest);
    showSuccess(`Continuing as ${guest.name}`);
    onLogin(guest);
    onClose?.();
  };

  const handleAppleSignIn = async () => {
    try {
      setLoadingProvider("apple");
      setAuthError("");
      setIsUnauthorizedDomain(false);

      const { user, error, isUnauthorizedDomain: domainError, isNotConfigured } = await signInWithApple();

      if (!user && !error) {
        // Redirect flow initiated
        return;
      }

      if (isNotConfigured) {
        showSuccess("Provider not configured. Logging in as Guest.");
        handleContinueAsGuest("Apple User");
        return;
      }

      if (domainError) {
        setIsUnauthorizedDomain(true);
        handleContinueAsGuest("Apple User");
        return;
      }

      if (error || !user) {
        const errCode = (error as any)?.code || "";
        const errMsg = error?.message || "";
        if (
          errCode === "auth/operation-not-allowed" ||
          errCode === "auth/configuration-not-found" ||
          errMsg.includes("operation-not-allowed")
        ) {
          showSuccess("Provider not configured. Logging in as Guest.");
          handleContinueAsGuest("Apple User");
          return;
        } else if (
          errCode === "auth/unauthorized-domain" ||
          errMsg.includes("unauthorized-domain") ||
          errMsg.includes("unauthorized domain")
        ) {
          setIsUnauthorizedDomain(true);
          handleContinueAsGuest("Apple User");
          return;
        } else if (
          errCode === "auth/popup-closed-by-user" ||
          errCode === "auth/cancelled-popup-request"
        ) {
          setAuthError("Apple sign-in was cancelled.");
        } else {
          setAuthError(errMsg || "Unable to authenticate with Apple. Please try again or use Guest Mode.");
        }
        return;
      }

      onLogin(user);
      onClose?.();
    } catch (err: any) {
      console.warn("[Apple Auth] Notice:", err);
      handleContinueAsGuest("Apple User");
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleGitHubSignIn = async () => {
    try {
      setLoadingProvider("github");
      setAuthError("");
      setIsUnauthorizedDomain(false);

      const { user, error, isUnauthorizedDomain: domainError, isNotConfigured } = await signInWithGitHub();

      if (!user && !error) {
        // Redirect flow initiated
        return;
      }

      if (isNotConfigured) {
        showSuccess("Provider not configured. Logging in as Guest.");
        handleContinueAsGuest("GitHub User");
        return;
      }

      if (domainError) {
        setIsUnauthorizedDomain(true);
        handleContinueAsGuest("GitHub User");
        return;
      }

      if (error || !user) {
        const errCode = (error as any)?.code || "";
        const errMsg = error?.message || "";
        if (
          errCode === "auth/operation-not-allowed" ||
          errCode === "auth/configuration-not-found" ||
          errMsg.includes("operation-not-allowed")
        ) {
          showSuccess("Provider not configured. Logging in as Guest.");
          handleContinueAsGuest("GitHub User");
          return;
        } else if (
          errCode === "auth/unauthorized-domain" ||
          errMsg.includes("unauthorized-domain") ||
          errMsg.includes("unauthorized domain")
        ) {
          setIsUnauthorizedDomain(true);
          handleContinueAsGuest("GitHub User");
          return;
        } else if (
          errCode === "auth/popup-closed-by-user" ||
          errCode === "auth/cancelled-popup-request"
        ) {
          setAuthError("GitHub sign-in was cancelled.");
        } else {
          setAuthError(errMsg || "Unable to authenticate with GitHub. Please try again or use Guest Mode.");
        }
        return;
      }

      onLogin(user);
      onClose?.();
    } catch (err: any) {
      console.warn("[GitHub Auth] Notice:", err);
      handleContinueAsGuest("GitHub User");
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleSendMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput || !emailInput.includes("@")) {
      setAuthError("Please enter a valid email address.");
      return;
    }

    try {
      setLoadingProvider("magic_link");
      setAuthError("");
      const result = await sendMagicLinkEmail(emailInput);
      if (result.success) {
        setMagicLinkSent(true);
        showSuccess("Magic link sent! Check your inbox to complete sign-in.");
      } else {
        setAuthError(result.error || "Failed to send magic link. Please try again.");
      }
    } catch (err: any) {
      setAuthError(err?.message || "Failed to send magic link.");
    } finally {
      setLoadingProvider(null);
    }
  };

  return (
    <div
      id="nexus-auth-modal-backdrop"
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200"
      style={{ touchAction: "manipulation" }}
    >
      <div
        id="nexus-auth-card"
        className="bg-[#0e131f] border border-[#1e2638] rounded-3xl w-full max-w-md p-6 sm:p-8 shadow-2xl relative space-y-5 text-left overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto"
        style={{ touchAction: "pan-y" }}
      >
        {/* Subtle background glow */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Close Button */}
        {onClose && (
          <button
            id="auth-modal-close-btn"
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-800/60 transition-colors z-20 cursor-pointer"
            aria-label="Close"
            style={{ touchAction: "manipulation" }}
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Header Badge & Title */}
        <div className="space-y-2 relative z-10">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Authentication</span>
          </div>

          <h2 className="text-2xl font-extrabold text-white tracking-tight pt-1">
            Sign In to {brandName}
          </h2>

          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            Connect with Apple ID, GitHub, or a passwordless Magic Link to sync your chats and unlock full multimodal capabilities.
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
              <span>Sandbox / Preview Environment</span>
            </div>
            <p className="text-slate-300 text-[12px] leading-relaxed">
              Domain restricted or iframe active?{" "}
              <button
                type="button"
                onClick={() => handleContinueAsGuest("Preview User")}
                className="text-cyan-400 hover:text-cyan-300 font-bold underline underline-offset-2 cursor-pointer transition-colors inline-flex items-center gap-1"
                style={{ touchAction: "manipulation" }}
              >
                Click here for instant guest access <ArrowRight className="w-3 h-3 inline" />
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

        {/* OAuth Buttons & Magic Link Form */}
        <div className="space-y-3 relative z-10 pt-1">
          {/* 1. Continue with Apple */}
          <Button
            id="apple-signin-btn"
            type="button"
            disabled={loadingProvider !== null}
            onClick={handleAppleSignIn}
            className="w-full bg-white hover:bg-slate-100 text-black font-bold text-sm h-11 rounded-xl shadow-md flex items-center justify-center gap-3 transition-all cursor-pointer border border-slate-200"
            style={{ touchAction: "manipulation" }}
          >
            {loadingProvider === "apple" ? (
              <Loader2 className="w-4 h-4 animate-spin text-black" />
            ) : (
              <svg className="w-5 h-5 fill-current shrink-0 mr-1" viewBox="0 0 170 170">
                <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-5.05.12-9.94-1.93-14.67-6.16-3.23-2.88-7.14-7.61-11.72-14.18-7.39-10.56-13.06-22.37-17.02-35.43-3.96-13.06-5.94-25.04-5.94-35.95 0-14.88 3.84-27.18 11.51-36.88 7.67-9.7 17.29-14.68 28.87-14.93 5.05 0 10.6 1.25 16.65 3.75 6.05 2.5 10.02 3.75 11.9 3.75 1.43 0 5.56-1.32 12.39-3.97 6.83-2.65 12.39-3.86 16.68-3.63 11.39.5 21.03 4.9 28.92 13.2-10.23 6.18-15.22 15.01-14.97 26.49.25 8.87 3.58 16.27 10 22.2 6.42 5.93 14.12 9.27 23.1 10.02-2.58 7.71-6.07 15.77-10.47 24.18zm-28.71-103.9c0 6.64-2.45 12.87-7.35 18.69-4.9 5.82-10.84 9.38-17.82 10.68-.37-1.12-.55-2.25-.55-3.38 0-6.64 2.56-12.98 7.68-19.02 5.12-6.04 11.23-9.66 18.33-10.86.13 1.13.2 2.42.2 3.89z" />
              </svg>
            )}
            <span>{loadingProvider === "apple" ? "Connecting to Apple..." : "Continue with Apple"}</span>
          </Button>

          {/* 2. Continue with GitHub */}
          <Button
            id="github-signin-btn"
            type="button"
            disabled={loadingProvider !== null}
            onClick={handleGitHubSignIn}
            className="w-full bg-[#24292e] hover:bg-[#2f363d] text-white font-bold text-sm h-11 rounded-xl shadow-md flex items-center justify-center gap-3 transition-all cursor-pointer border border-slate-700"
            style={{ touchAction: "manipulation" }}
          >
            {loadingProvider === "github" ? (
              <Loader2 className="w-4 h-4 animate-spin text-white" />
            ) : (
              <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
              </svg>
            )}
            <span>{loadingProvider === "github" ? "Connecting to GitHub..." : "Continue with GitHub"}</span>
          </Button>

          {/* Divider */}
          <div className="relative flex items-center justify-center my-3">
            <div className="w-full border-t border-slate-800" />
            <span className="absolute px-2.5 bg-[#0e131f] text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Or Passwordless Link
            </span>
          </div>

          {/* 3. Magic Link Form */}
          {magicLinkSent ? (
            <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs space-y-1.5 text-emerald-300">
              <div className="flex items-center gap-2 font-bold text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Magic Link Dispatched</span>
              </div>
              <p className="text-[11px] text-slate-300">
                We sent a secure single-click sign-in link to <strong className="text-white">{emailInput}</strong>. Open the link to instantly unlock your workspace.
              </p>
              <button
                type="button"
                onClick={() => setMagicLinkSent(false)}
                className="text-[11px] text-cyan-400 hover:underline pt-1 block cursor-pointer"
                style={{ touchAction: "manipulation" }}
              >
                Send to a different email
              </button>
            </div>
          ) : (
            <form onSubmit={handleSendMagicLink} className="space-y-2">
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="magic-link-email-input"
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-10 pl-9 pr-3 bg-slate-900/90 border border-slate-700 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded-xl text-xs text-white placeholder-slate-500 outline-none transition-all"
                  style={{ touchAction: "manipulation" }}
                />
              </div>
              <Button
                id="magic-link-submit-btn"
                type="submit"
                disabled={loadingProvider !== null || !emailInput.trim()}
                className="w-full h-10 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-md disabled:opacity-50 cursor-pointer"
                style={{ touchAction: "manipulation" }}
              >
                {loadingProvider === "magic_link" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Mail className="w-3.5 h-3.5" />
                )}
                <span>Send Magic Link to Email</span>
              </Button>
            </form>
          )}

          {/* 4. Guest Session Fallback */}
          <div className="pt-2">
            <Button
              id="guest-fallback-btn"
              type="button"
              variant="ghost"
              onClick={() => handleContinueAsGuest("Guest User")}
              className="w-full text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 text-xs h-8 rounded-xl transition-colors cursor-pointer"
              style={{ touchAction: "manipulation" }}
            >
              Continue without signing in (Guest Session)
            </Button>
          </div>

          <p className="text-[10px] text-center text-slate-500 pt-0.5">
            Zero pop-up deadlocks with seamless Firebase Auth session management.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthModal;

