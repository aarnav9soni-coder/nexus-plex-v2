import React, { useState, useEffect } from "react";
import {
  Sparkles,
  Loader2,
  Shield,
  X,
  MessageSquare,
  AlertCircle,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  UserPlus,
  LogIn,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  signInWithGoogle,
  registerWithPin,
  signInWithEmailAndPin,
  sendMagicLinkEmail,
} from "@/lib/firebase";
import { UserProfile } from "@/utils/userStore";
import { showSuccess, showError } from "@/utils/toast";

export type { UserProfile };

interface AuthModalProps {
  isOpen: boolean;
  onClose?: () => void;
  onLogin: (profile: UserProfile) => void;
  brandName?: string;
  pendingPromptText?: string;
  initialTab?: "signin" | "register";
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onLogin,
  brandName = "Nexus Plex",
  pendingPromptText = "",
  initialTab = "signin",
}) => {
  const [activeTab, setActiveTab] = useState<"signin" | "register">(initialTab);
  const [loadingProvider, setLoadingProvider] = useState<"google" | "credentials" | "magic_link" | null>(null);

  // Sign In fields
  const [signInEmail, setSignInEmail] = useState<string>("");
  const [signInPin, setSignInPin] = useState<string>("");

  // Register fields
  const [regName, setRegName] = useState<string>("");
  const [regEmail, setRegEmail] = useState<string>("");
  const [regPin, setRegPin] = useState<string>("");
  const [regConfirmPin, setRegConfirmPin] = useState<string>("");

  // Visibility toggle
  const [showPin, setShowPin] = useState<boolean>(false);

  // Status & error states
  const [authError, setAuthError] = useState<string>("");
  const [isUnauthorizedDomain, setIsUnauthorizedDomain] = useState<boolean>(false);
  const [notConfiguredProvider, setNotConfiguredProvider] = useState<"google" | "magic_link" | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setLoadingProvider(null);
      setAuthError("");
      setIsUnauthorizedDomain(false);
      setNotConfiguredProvider(null);
      setShowPin(false);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  // Clear errors when switching tabs
  const handleTabSwitch = (tab: "signin" | "register") => {
    setActiveTab(tab);
    setAuthError("");
    setIsUnauthorizedDomain(false);
    setNotConfiguredProvider(null);
  };

  // Google Sign-In Flow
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
        setAuthError("Current domain is not authorized in Firebase Console -> Authentication -> Settings.");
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
          setAuthError("Current domain is not authorized in Firebase Console -> Authentication -> Settings.");
          return;
        } else if (
          errCode === "auth/popup-closed-by-user" ||
          errCode === "auth/cancelled-popup-request"
        ) {
          setAuthError("Google sign-in was cancelled.");
        } else {
          setAuthError(errMsg || "Unable to authenticate with Google. Please try again.");
        }
        return;
      }

      showSuccess(`Signed in as ${user.displayName || user.email}`);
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

  // Sign In with Email & 6-Digit PIN
  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");

    const cleanEmail = signInEmail.trim().toLowerCase();
    const cleanPin = signInPin.trim();

    if (!cleanEmail || !cleanEmail.includes("@")) {
      setAuthError("Please enter a valid email address.");
      showError("Please enter a valid email address.");
      return;
    }

    if (!cleanPin || cleanPin.length !== 6 || !/^\d{6}$/.test(cleanPin)) {
      setAuthError("Security PIN must be exactly 6 numerical digits.");
      showError("Security PIN must be exactly 6 numerical digits.");
      return;
    }

    setLoadingProvider("credentials");
    try {
      const res = await signInWithEmailAndPin(cleanEmail, cleanPin);
      if (res.user) {
        showSuccess(`Welcome back, ${res.user.displayName || res.user.name}!`);
        onLogin(res.user);
        onClose?.();
      } else {
        const msg = res.error || "Invalid email or security PIN.";
        setAuthError(msg);
        showError(msg);
      }
    } catch (err: any) {
      const msg = err?.message || "Invalid email or security PIN.";
      setAuthError(msg);
      showError(msg);
    } finally {
      setLoadingProvider(null);
    }
  };

  // Create Account with Name, Email & 6-Digit PIN
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");

    const cleanName = regName.trim();
    const cleanEmail = regEmail.trim().toLowerCase();
    const cleanPin = regPin.trim();
    const cleanConfirmPin = regConfirmPin.trim();

    if (!cleanName || cleanName.length < 2) {
      setAuthError("Please enter a full name (minimum 2 characters).");
      showError("Please enter a full name (minimum 2 characters).");
      return;
    }

    if (!cleanEmail || !cleanEmail.includes("@")) {
      setAuthError("Please enter a valid email address.");
      showError("Please enter a valid email address.");
      return;
    }

    if (!cleanPin || cleanPin.length !== 6 || !/^\d{6}$/.test(cleanPin)) {
      setAuthError("Create a 6-digit numerical security PIN.");
      showError("Create a 6-digit numerical security PIN.");
      return;
    }

    if (cleanPin !== cleanConfirmPin) {
      setAuthError("Security PIN and confirmation PIN do not match.");
      showError("Security PIN and confirmation PIN do not match.");
      return;
    }

    setLoadingProvider("credentials");
    try {
      const res = await registerWithPin(cleanName, cleanEmail, cleanPin, cleanConfirmPin);
      if (res.user) {
        showSuccess(`Account registered! Welcome, ${res.user.displayName || res.user.name}!`);
        onLogin(res.user);
        onClose?.();
      } else {
        const msg = res.error || "Account already exists. Please sign in.";
        setAuthError(msg);
        showError(msg);
        if (msg.toLowerCase().includes("already exists")) {
          // Switch tab to sign in and populate email
          setSignInEmail(cleanEmail);
        }
      }
    } catch (err: any) {
      const msg = err?.message || "Failed to create account.";
      setAuthError(msg);
      showError(msg);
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
        className="bg-[#0e131f] border border-[#1e2638] rounded-3xl w-full max-w-md p-6 sm:p-8 shadow-2xl relative space-y-5 text-left overflow-hidden animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto"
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
            <span>{activeTab === "signin" ? "Account Sign In" : "Account Registration"}</span>
          </div>

          <h2 className="text-2xl font-extrabold text-white tracking-tight pt-1">
            {activeTab === "signin" ? `Sign In to ${brandName}` : `Create Your Account`}
          </h2>

          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            {activeTab === "signin"
              ? "Access your synced workspaces, conversations, and custom AI tools."
              : "Register your profile with a secure 6-digit PIN to synchronize your data."}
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

        {/* 1. Google Sign-In Header (Prominently Placed at Top of Both Tabs) */}
        <div className="relative z-10">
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
        </div>

        {/* Divider */}
        <div className="relative flex items-center justify-center my-2">
          <div className="w-full border-t border-slate-800" />
          <span className="absolute px-2.5 bg-[#0e131f] text-[10px] font-bold text-slate-500 uppercase tracking-wider">
            Or Use 6-Digit PIN
          </span>
        </div>

        {/* Dual-Tab Navigation Switcher */}
        <div className="relative z-10 flex p-1 bg-slate-900/90 border border-slate-800 rounded-2xl">
          <button
            id="auth-tab-signin"
            type="button"
            onClick={() => handleTabSwitch("signin")}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "signin"
                ? "bg-cyan-500 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-white"
            }`}
            style={{ touchAction: "manipulation" }}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
          <button
            id="auth-tab-register"
            type="button"
            onClick={() => handleTabSwitch("register")}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "register"
                ? "bg-cyan-500 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-white"
            }`}
            style={{ touchAction: "manipulation" }}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Create Account</span>
          </button>
        </div>

        {/* Error Messages */}
        {authError && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-rose-300 text-xs flex items-start gap-2.5 relative z-10 animate-in fade-in">
            <Shield className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
            <span className="leading-relaxed">{authError}</span>
          </div>
        )}

        {/* TAB 1: SIGN IN FLOW */}
        {activeTab === "signin" && (
          <form onSubmit={handleSignInSubmit} className="space-y-3 relative z-10 animate-in fade-in duration-150">
            {/* Email Address */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-cyan-400" />
                <span>Email Address</span>
              </label>
              <input
                id="signin-email-input"
                type="email"
                required
                value={signInEmail}
                onChange={(e) => setSignInEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full h-10 px-3.5 bg-slate-900/90 border border-slate-700/80 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded-xl text-xs text-white placeholder-slate-500 outline-none transition-all"
                style={{ touchAction: "manipulation" }}
              />
            </div>

            {/* 6-Digit Security PIN */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-cyan-400" />
                  <span>6-Digit Security PIN</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                  style={{ touchAction: "manipulation" }}
                >
                  {showPin ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  <span>{showPin ? "Hide PIN" : "Show PIN"}</span>
                </button>
              </div>
              <input
                id="signin-pin-input"
                type={showPin ? "text" : "password"}
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={signInPin}
                onChange={(e) => setSignInPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="••••••"
                className="w-full h-10 px-3.5 bg-slate-900/90 border border-slate-700/80 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded-xl text-xs tracking-widest font-mono text-white placeholder-slate-500 outline-none transition-all"
                style={{ touchAction: "manipulation" }}
              />
            </div>

            {/* Submit Button */}
            <Button
              id="signin-submit-btn"
              type="submit"
              disabled={loadingProvider !== null || !signInEmail.trim() || signInPin.length !== 6}
              className="w-full h-10 bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-md disabled:opacity-50 cursor-pointer pt-0.5 mt-2"
              style={{ touchAction: "manipulation" }}
            >
              {loadingProvider === "credentials" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogIn className="w-3.5 h-3.5" />
              )}
              <span>Sign In with PIN</span>
            </Button>

            {/* Bottom Trigger Link */}
            <div className="pt-2 text-center">
              <button
                id="goto-register-btn"
                type="button"
                onClick={() => handleTabSwitch("register")}
                className="text-xs text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer group inline-flex items-center gap-1"
                style={{ touchAction: "manipulation" }}
              >
                <span>Not registered yet?</span>
                <span className="font-bold text-cyan-400 group-hover:underline">Create an account</span>
                <ArrowRight className="w-3 h-3 text-cyan-400 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </form>
        )}

        {/* TAB 2: CREATE ACCOUNT FLOW */}
        {activeTab === "register" && (
          <form onSubmit={handleRegisterSubmit} className="space-y-3 relative z-10 animate-in fade-in duration-150">
            {/* Full Name */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-cyan-400" />
                <span>Full Name</span>
              </label>
              <input
                id="register-name-input"
                type="text"
                required
                maxLength={25}
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="e.g. Aarnav"
                className="w-full h-10 px-3.5 bg-slate-900/90 border border-slate-700/80 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded-xl text-xs text-white placeholder-slate-500 outline-none transition-all"
                style={{ touchAction: "manipulation" }}
              />
            </div>

            {/* Email Address */}
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-cyan-400" />
                <span>Email Address</span>
              </label>
              <input
                id="register-email-input"
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full h-10 px-3.5 bg-slate-900/90 border border-slate-700/80 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded-xl text-xs text-white placeholder-slate-500 outline-none transition-all"
                style={{ touchAction: "manipulation" }}
              />
            </div>

            {/* 6-Digit PIN Fields Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                  <Lock className="w-3 h-3 text-cyan-400" />
                  <span>Create 6-Digit PIN</span>
                </label>
                <input
                  id="register-pin-input"
                  type={showPin ? "text" : "password"}
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={regPin}
                  onChange={(e) => setRegPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="6 digits"
                  className="w-full h-10 px-3 bg-slate-900/90 border border-slate-700/80 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded-xl text-xs tracking-widest font-mono text-white placeholder-slate-500 outline-none transition-all"
                  style={{ touchAction: "manipulation" }}
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                  <Lock className="w-3 h-3 text-indigo-400" />
                  <span>Confirm PIN</span>
                </label>
                <input
                  id="register-confirm-pin-input"
                  type={showPin ? "text" : "password"}
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  value={regConfirmPin}
                  onChange={(e) => setRegConfirmPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Re-enter"
                  className="w-full h-10 px-3 bg-slate-900/90 border border-slate-700/80 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded-xl text-xs tracking-widest font-mono text-white placeholder-slate-500 outline-none transition-all"
                  style={{ touchAction: "manipulation" }}
                />
              </div>
            </div>

            {/* PIN Visibility Switch */}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowPin(!showPin)}
                className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                style={{ touchAction: "manipulation" }}
              >
                {showPin ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                <span>{showPin ? "Hide PINs" : "Show PINs"}</span>
              </button>
            </div>

            {/* Submit Button */}
            <Button
              id="register-submit-btn"
              type="submit"
              disabled={
                loadingProvider !== null ||
                !regName.trim() ||
                !regEmail.trim() ||
                regPin.length !== 6 ||
                regConfirmPin.length !== 6
              }
              className="w-full h-10 bg-gradient-to-r from-emerald-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-md disabled:opacity-50 cursor-pointer pt-0.5 mt-2"
              style={{ touchAction: "manipulation" }}
            >
              {loadingProvider === "credentials" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <UserPlus className="w-3.5 h-3.5" />
              )}
              <span>Create Account & Sign In</span>
            </Button>

            {/* Bottom Trigger Link */}
            <div className="pt-2 text-center">
              <button
                id="goto-signin-btn"
                type="button"
                onClick={() => handleTabSwitch("signin")}
                className="text-xs text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer group inline-flex items-center gap-1"
                style={{ touchAction: "manipulation" }}
              >
                <span>Already have an account?</span>
                <span className="font-bold text-cyan-400 group-hover:underline">Sign in</span>
                <ArrowRight className="w-3 h-3 text-cyan-400 transition-transform group-hover:translate-x-0.5" />
              </button>
            </div>
          </form>
        )}

        <p className="text-[10px] text-center text-slate-500 pt-1">
          Real-time cloud database synchronization powered by Firestore & Firebase Auth.
        </p>
      </div>
    </div>
  );
};

export default AuthModal;
