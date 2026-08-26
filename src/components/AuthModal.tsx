import React, { useState, useEffect } from "react";
import { Sparkles, Loader2, Shield, AlertCircle, X, MessageSquare, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signInWithGoogle, saveUserProfileToFirestore } from "@/lib/firebase";
import { UserProfile, createLocalUser, saveUser, NEXUS_USER_NAME_KEY } from "@/utils/userStore";
import { validateAndSanitizeDisplayName } from "@/utils/profanityFilter";
import { showSuccess, showInfo, showError } from "@/utils/toast";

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
  const [domainRestrictedNotice, setDomainRestrictedNotice] = useState<boolean>(false);
  const [showLocalFallback, setShowLocalFallback] = useState<boolean>(false);
  const [fallbackName, setFallbackName] = useState<string>("");
  const [fallbackError, setFallbackError] = useState<string>("");

  useEffect(() => {
    if (isOpen) {
      setIsGoogleLoading(false);
      setDomainRestrictedNotice(false);
      setShowLocalFallback(false);
      setFallbackName("");
      setFallbackError("");
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    try {
      setIsGoogleLoading(true);
      setDomainRestrictedNotice(false);

      const { user, error, isUnauthorizedDomain } = await signInWithGoogle();

      if (isUnauthorizedDomain) {
        setDomainRestrictedNotice(true);
        setShowLocalFallback(true);
        showInfo("Google Sign-In is domain-restricted on this preview URL. Enter your name below to continue seamlessly.");
        setIsGoogleLoading(false);
        return;
      }

      if (error || !user) {
        throw error || new Error("Unable to complete Google Sign-In");
      }

      // Check name validity for Google user name, fallback to sanitized
      const validName = validateAndSanitizeDisplayName(user.name);
      const finalName = validName.isValid ? validName.sanitizedName : "Friend";
      user.name = finalName;

      // Automatically persist display name so the AI system prompt addresses them by name
      try {
        localStorage.setItem(NEXUS_USER_NAME_KEY, finalName);
      } catch (_) {}

      saveUser(user);
      try {
        await saveUserProfileToFirestore(user);
      } catch (_) {}

      onLogin(user);
      showSuccess(`Signed in as ${user.name}`);
    } catch (err: any) {
      console.warn("Google Sign-In caught error:", err);
      const errMsg = err?.message || String(err);
      if (errMsg.includes("unauthorized-domain") || errMsg.includes("unauthorized domain")) {
        setDomainRestrictedNotice(true);
        setShowLocalFallback(true);
        showInfo("Google Sign-In is domain-restricted on this preview URL. Enter your name below to continue seamlessly.");
      } else {
        showError(errMsg || "Google Sign-In encountered an error.");
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleLocalFallbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFallbackError("");

    const validation = validateAndSanitizeDisplayName(fallbackName || "Explorer");
    if (!validation.isValid) {
      setFallbackError(validation.errorMessage || "Please enter a valid display name.");
      return;
    }

    const clean = validation.sanitizedName;
    try {
      localStorage.setItem(NEXUS_USER_NAME_KEY, clean);
    } catch (_) {}

    const localProfile = createLocalUser(clean);
    saveUser(localProfile);
    try {
      await saveUserProfileToFirestore(localProfile);
    } catch (_) {}

    onLogin(localProfile);
    showSuccess(`Welcome to ${brandName}, ${clean}!`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-[#0e131f] border border-[#1e2638] rounded-3xl w-full max-w-md p-6 sm:p-8 shadow-2xl relative space-y-6 text-left overflow-hidden">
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
            <span>{brandName} Authentication</span>
          </div>

          <h2 className="text-2xl font-extrabold text-white tracking-tight pt-1">
            Sign in with Google to Continue
          </h2>

          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            Sign in with your Google account to send prompts, generate slides, synthesize media, and synchronize your chat workspace.
          </p>
        </div>

        {/* Pending Prompt Preview Pill */}
        {pendingPromptText && (
          <div className="relative z-10 p-3 rounded-2xl bg-cyan-500/5 border border-cyan-500/20 text-xs text-slate-300 flex items-start gap-2.5">
            <MessageSquare className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-cyan-400 text-[11px] uppercase tracking-wider mb-0.5">
                Pending Prompt Ready to Send
              </div>
              <p className="text-slate-300 line-clamp-2 italic font-mono text-[11px] leading-relaxed">
                "{pendingPromptText}"
              </p>
            </div>
          </div>
        )}

        {domainRestrictedNotice && (
          <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-300 text-xs flex items-center gap-2 relative z-10">
            <Shield className="w-4 h-4 shrink-0 text-amber-400" />
            <span>Google Auth is domain-restricted on this preview URL. Enter your name below to continue locally.</span>
          </div>
        )}

        {/* Primary Action: Google Sign-In */}
        {!showLocalFallback ? (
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

            <p className="text-[11px] text-center text-slate-500 pt-1">
              Your Google display name will automatically personalize the AI persona.
            </p>
          </div>
        ) : (
          /* Seamless Fallback for Sandboxed Domains */
          <form onSubmit={handleLocalFallbackSubmit} className="space-y-3 relative z-10">
            <div className="space-y-1">
              <label htmlFor="fallback-display-name" className="text-xs font-semibold text-slate-300">
                Your Display Name:
              </label>
              <Input
                id="fallback-display-name"
                type="text"
                value={fallbackName}
                onChange={(e) => {
                  setFallbackName(e.target.value);
                  if (fallbackError) setFallbackError("");
                }}
                placeholder="e.g. Alex, Sarah, Dev"
                autoFocus
                maxLength={32}
                className="bg-[#141b29] border-[#222e42] text-white text-sm h-11 rounded-xl focus:border-cyan-400"
              />
              {fallbackError && (
                <div className="flex items-center gap-1.5 text-rose-400 text-xs pt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{fallbackError}</span>
                </div>
              )}
            </div>

            <Button
              type="submit"
              className="w-full bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-semibold text-xs h-11 rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
            >
              <span>Continue with Name</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </form>
        )}
      </div>
    </div>
  );
};
