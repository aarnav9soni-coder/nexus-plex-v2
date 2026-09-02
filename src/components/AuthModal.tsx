import React, { useState, useEffect } from "react";
import { Sparkles, Loader2, Shield, X, MessageSquare, AlertCircle, ArrowRight, Mail, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  signInWithGoogle,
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
  const [loadingProvider, setLoadingProvider] = useState<"google" | "magic_link" | null>(null);
  const [emailInput, setEmailInput] = useState<string>("");
  const [magicLinkSent, setMagicLinkSent] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>("");
  const [isUnauthorizedDomain, setIsUnauthorizedDomain] = useState<boolean>(false);

  const [notConfiguredProvider, setNotConfiguredProvider] = useState<"google" | "magic_link" | null>(null);

  const isPreview = isPreviewEnvironment();

  useEffect(() => {
    if (isOpen) {
      setLoadingProvider(null);
      setAuthError("");
      setIsUnauthorizedDomain(false);
      setNotConfiguredProvider(null);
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

  const handleGoogleSignIn = async () => {
    try {
      setLoadingProvider("google");
      setAuthError("");
      setIsUnauthorizedDomain(false);
      setNotConfiguredProvider(null);

      const { user, error, isUnauthorizedDomain: domainError, isNotConfigured } = await signInWithGoogle();

      if (!user && !error) {
        // Redirect flow initiated
        return;
      }

      if (isNotConfigured) {
        setNotConfiguredProvider("google");
        setAuthError("Sign-in method not enabled in Firebase Console.");
        return;
      }

      if (domainError) {
        setIsUnauthorizedDomain(true);
        handleContinueAsGuest("Google User");
        return;
      }

      if (error || !user) {
        const errCode = (error as any)?.code || "";
        const errMsg = error?.message || "";
        if (
          errCode === "auth/operation-not-allowed" ||
          errCode === "auth/configuration-not-found" ||
          errMsg.includes("operation-not-allowed") ||
          errMsg.includes("not enabled")
        ) {
          setNotConfiguredProvider("google");
          setAuthError("Sign-in method not enabled in Firebase Console.");
          return;
        } else if (
          errCode === "auth/unauthorized-domain" ||
          errMsg.includes("unauthorized-domain") ||
          errMsg.includes("unauthorized domain")
        ) {
          setIsUnauthorizedDomain(true);
          handleContinueAsGuest("Google User");
          return;
        } else if (
          errCode === "auth/popup-closed-by-user" ||
          errCode === "auth/cancelled-popup-request"
        ) {
          setAuthError("Google sign-in was cancelled.");
        } else {
          setAuthError(errMsg || "Unable to authenticate with Google. Please try again or use Guest Mode.");
        }
        return;
      }

      onLogin(user);
      onClose?.();
    } catch (err: any) {
      console.warn("[Google Auth] Notice:", err);
      const code = err?.code || "";
      if (code === "auth/operation-not-allowed" || String(err).includes("operation-not-allowed")) {
        setNotConfiguredProvider("google");
        setAuthError("Sign-in method not enabled in Firebase Console.");
      } else {
        setAuthError(err?.message || "Google authentication failed.");
      }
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
      setNotConfiguredProvider(null);

      const result = await sendMagicLinkEmail(emailInput);
      if (result.success) {
        setMagicLinkSent(true);
        showSuccess("Magic link sent! Check your inbox to complete sign-in.");
      } else {
        if (result.isNotConfigured) {
          setNotConfiguredProvider("magic_link");
          setAuthError("Sign-in method not enabled in Firebase Console.");
        } else if (result.isUnauthorizedDomain) {
          setIsUnauthorizedDomain(true);
          setAuthError(result.error || "Domain not authorized in Firebase.");
        } else {
          setAuthError(result.error || "Failed to send magic link. Please try again.");
        }
      }
    } catch (err: any) {
      console.warn("[Magic Link] Notice:", err);
      const code = err?.code || "";
      if (code === "auth/operation-not-allowed" || String(err).includes("operation-not-allowed")) {
        setNotConfiguredProvider("magic_link");
        setAuthError("Sign-in method not enabled in Firebase Console.");
      } else {
        setAuthError(err?.message || "Failed to send magic link.");
      }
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
            Sign in with Google or a passwordless Magic Link to sync your chats and unlock full multimodal capabilities.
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

        {/* Sign-in Method Not Enabled in Firebase Guidance */}
        {notConfiguredProvider && (
          <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl text-xs space-y-2.5 relative z-10 animate-in fade-in">
            <div className="flex items-center gap-2 text-amber-300 font-bold">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Sign-in method not enabled in Firebase Console</span>
            </div>
            <p className="text-slate-300 text-[11px] leading-relaxed">
              {notConfiguredProvider === "google"
                ? "Google Sign-In is not enabled in your Firebase Project."
                : "Email Link (passwordless sign-in) is not enabled in your Firebase Project."}
            </p>
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 text-[11px] text-slate-300 space-y-1 font-mono">
              <div className="text-amber-400 font-semibold font-sans">To enable in Firebase Console:</div>
              <div>1. Go to <strong>Authentication</strong> → <strong>Sign-in method</strong></div>
              <div>2. Enable <strong>{notConfiguredProvider === "google" ? "Google" : "Email/Password"}</strong></div>
              {notConfiguredProvider === "magic_link" && (
                <div>3. Check <strong>Email link (passwordless sign-in)</strong></div>
              )}
            </div>
            <div className="pt-1 flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleContinueAsGuest(notConfiguredProvider === "google" ? "Google User" : "Guest User")}
                className="text-cyan-400 hover:text-cyan-300 font-bold underline text-xs cursor-pointer inline-flex items-center gap-1"
                style={{ touchAction: "manipulation" }}
              >
                Continue in Guest Mode <ArrowRight className="w-3 h-3 inline" />
              </button>
            </div>
          </div>
        )}

        {/* Unauthorized Domain / Preview Fallback Action */}
        {(isUnauthorizedDomain || isPreview) && !notConfiguredProvider && (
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

        {authError && !isUnauthorizedDomain && !notConfiguredProvider && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-rose-300 text-xs flex items-start gap-2.5 relative z-10 animate-in fade-in">
            <Shield className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
            <span className="leading-relaxed">{authError}</span>
          </div>
        )}

        {/* Google Auth Button & Magic Link Form */}
        <div className="space-y-3 relative z-10 pt-1">
          {/* 1. Continue with Google */}
          <Button
            id="google-signin-btn"
            type="button"
            disabled={loadingProvider !== null}
            onClick={handleGoogleSignIn}
            className="w-full bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm h-11 rounded-xl shadow-md flex items-center justify-center gap-3 transition-all cursor-pointer border border-slate-200"
            style={{ touchAction: "manipulation" }}
          >
            {loadingProvider === "google" ? (
              <Loader2 className="w-4 h-4 animate-spin text-slate-900" />
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
            )}
            <span>{loadingProvider === "google" ? "Connecting to Google..." : "Continue with Google"}</span>
          </Button>

          {/* Divider */}
          <div className="relative flex items-center justify-center my-3">
            <div className="w-full border-t border-slate-800" />
            <span className="absolute px-2.5 bg-[#0e131f] text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Or Passwordless Link
            </span>
          </div>

          {/* 2. Magic Link Form */}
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

          {/* 3. Guest Session Fallback */}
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

