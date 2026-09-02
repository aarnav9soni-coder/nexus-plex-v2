import React, { useState } from "react";
import { motion } from "motion/react";
import {
  Sparkles,
  Shield,
  Mail,
  Loader2,
  Lock,
  User,
  Eye,
  EyeOff,
  ArrowRight,
  LogIn,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  signInWithGoogle,
  registerWithPin,
  signInWithEmailAndPin,
} from "@/lib/firebase";
import { UserProfile } from "@/utils/userStore";
import { showSuccess, showError } from "@/utils/toast";

interface OnboardingScreenProps {
  onGoogleSignIn?: () => void | Promise<void>;
  onLogin?: (profile: UserProfile) => void;
  brandName?: string;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  onGoogleSignIn,
  onLogin,
  brandName = "Nexus Plex",
}) => {
  const [activeTab, setActiveTab] = useState<"signin" | "register">("signin");
  const [loadingProvider, setLoadingProvider] = useState<"google" | "credentials" | null>(null);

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
  const [authError, setAuthError] = useState<string>("");

  const handleTabSwitch = (tab: "signin" | "register") => {
    setActiveTab(tab);
    setAuthError("");
  };

  const handleGoogleClick = async () => {
    setLoadingProvider("google");
    setAuthError("");
    try {
      if (onGoogleSignIn) {
        await onGoogleSignIn();
      } else {
        const res = await signInWithGoogle();
        if (res.error) {
          showError(res.error.message);
          setAuthError(res.error.message);
        } else if (res.user) {
          showSuccess(`Welcome, ${res.user.displayName || res.user.name}!`);
          onLogin?.(res.user);
        }
      }
    } catch (err: any) {
      const msg = err?.message || "Google Sign-In failed.";
      showError(msg);
      setAuthError(msg);
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");

    const cleanEmail = signInEmail.trim().toLowerCase();
    const cleanPin = signInPin.trim();

    if (!cleanEmail || !cleanEmail.includes("@")) {
      showError("Please enter a valid email address.");
      setAuthError("Please enter a valid email address.");
      return;
    }

    if (!cleanPin || cleanPin.length !== 6 || !/^\d{6}$/.test(cleanPin)) {
      showError("Security PIN must be exactly 6 numerical digits.");
      setAuthError("Security PIN must be exactly 6 numerical digits.");
      return;
    }

    setLoadingProvider("credentials");
    try {
      const res = await signInWithEmailAndPin(cleanEmail, cleanPin);
      if (res.user) {
        showSuccess(`Welcome back, ${res.user.displayName || res.user.name}!`);
        onLogin?.(res.user);
      } else {
        const msg = res.error || "Invalid email or security PIN.";
        showError(msg);
        setAuthError(msg);
      }
    } catch (err: any) {
      const msg = err?.message || "Invalid email or security PIN.";
      showError(msg);
      setAuthError(msg);
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");

    const cleanName = regName.trim();
    const cleanEmail = regEmail.trim().toLowerCase();
    const cleanPin = regPin.trim();
    const cleanConfirmPin = regConfirmPin.trim();

    if (!cleanName || cleanName.length < 2) {
      showError("Please enter a full name (minimum 2 characters).");
      setAuthError("Please enter a full name (minimum 2 characters).");
      return;
    }

    if (!cleanEmail || !cleanEmail.includes("@")) {
      showError("Please enter a valid email address.");
      setAuthError("Please enter a valid email address.");
      return;
    }

    if (!cleanPin || cleanPin.length !== 6 || !/^\d{6}$/.test(cleanPin)) {
      showError("Create a 6-digit numerical security PIN.");
      setAuthError("Create a 6-digit numerical security PIN.");
      return;
    }

    if (cleanPin !== cleanConfirmPin) {
      showError("Security PIN and confirmation PIN do not match.");
      setAuthError("Security PIN and confirmation PIN do not match.");
      return;
    }

    setLoadingProvider("credentials");
    try {
      const res = await registerWithPin(cleanName, cleanEmail, cleanPin, cleanConfirmPin);
      if (res.user) {
        showSuccess(`Account registered! Welcome, ${res.user.displayName || res.user.name}!`);
        onLogin?.(res.user);
      } else {
        const msg = res.error || "Account already exists. Please sign in.";
        showError(msg);
        setAuthError(msg);
        if (msg.toLowerCase().includes("already exists")) {
          setSignInEmail(cleanEmail);
        }
      }
    } catch (err: any) {
      const msg = err?.message || "Failed to create account.";
      showError(msg);
      setAuthError(msg);
    } finally {
      setLoadingProvider(null);
    }
  };

  return (
    <div
      id="onboarding-gateway"
      className="flex-1 flex flex-col items-center justify-center min-h-[100dvh] w-full p-4 sm:p-6 overflow-y-auto"
      style={{
        backgroundColor: "var(--app-bg, #080B11)",
        color: "var(--app-text, #E2E8F0)",
        touchAction: "manipulation",
      }}
    >
      <div className="w-full max-w-md mx-auto my-auto flex flex-col items-center py-6">
        {/* Brand Emblem */}
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="relative flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-600 via-indigo-600 to-pink-500 p-[2px] shadow-2xl mb-4"
        >
          <div className="w-full h-full bg-[#0b0f19] rounded-[14px] flex items-center justify-center">
            <Sparkles className="w-8 h-8 text-cyan-400 animate-pulse" />
          </div>
          <div className="absolute -inset-2 bg-gradient-to-r from-cyan-500/20 to-pink-500/20 blur-xl rounded-full -z-10" />
        </motion.div>

        {/* Title & Tagline */}
        <motion.div
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1, duration: 0.4 }}
          className="text-center mb-5"
        >
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white mb-1.5 font-sans">
            {brandName}
          </h1>
          <p className="text-sm sm:text-base text-slate-400 font-medium">
            Advanced AI Workspace created by <span className="text-cyan-400 font-semibold">Aarnav</span>
          </p>
        </motion.div>

        {/* Action Card */}
        <motion.div
          initial={{ y: 15, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className="w-full bg-[#111622]/95 border border-slate-800/80 rounded-3xl p-6 sm:p-7 shadow-2xl backdrop-blur-md space-y-4"
        >
          {/* Google Sign-In Header (Prominent on Both Tabs) */}
          <Button
            id="onboarding-google-signin-btn"
            type="button"
            onClick={handleGoogleClick}
            disabled={loadingProvider !== null}
            className="w-full h-11 bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm rounded-xl flex items-center justify-center gap-3 transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-70 cursor-pointer border border-slate-200"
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
          <div className="relative flex items-center justify-center my-2">
            <div className="w-full border-t border-slate-800" />
            <span className="absolute px-2.5 bg-[#111622] text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Or Use 6-Digit PIN
            </span>
          </div>

          {/* Dual-Tab Navigation Switcher */}
          <div className="flex p-1 bg-slate-900/90 border border-slate-800 rounded-2xl">
            <button
              id="onboarding-tab-signin"
              type="button"
              onClick={() => handleTabSwitch("signin")}
              className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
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
              id="onboarding-tab-register"
              type="button"
              onClick={() => handleTabSwitch("register")}
              className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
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

          {/* Error Message */}
          {authError && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-rose-300 text-xs flex items-start gap-2.5">
              <Shield className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span className="leading-relaxed">{authError}</span>
            </div>
          )}

          {/* TAB 1: SIGN IN */}
          {activeTab === "signin" && (
            <form onSubmit={handleSignInSubmit} className="space-y-3 pt-1">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Email Address</span>
                </label>
                <input
                  id="onboarding-signin-email"
                  type="email"
                  required
                  value={signInEmail}
                  onChange={(e) => setSignInEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-10 px-3.5 bg-slate-900/90 border border-slate-700/80 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded-xl text-xs text-white placeholder-slate-500 outline-none transition-all"
                  style={{ touchAction: "manipulation" }}
                />
              </div>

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
                    <span>{showPin ? "Hide" : "Show"}</span>
                  </button>
                </div>
                <input
                  id="onboarding-signin-pin"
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

              <Button
                id="onboarding-signin-submit-btn"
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

              <div className="pt-2 text-center">
                <button
                  id="onboarding-goto-register-btn"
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

          {/* TAB 2: CREATE ACCOUNT */}
          {activeTab === "register" && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3 pt-1">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Full Name</span>
                </label>
                <input
                  id="onboarding-register-name"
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

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Email Address</span>
                </label>
                <input
                  id="onboarding-register-email"
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-10 px-3.5 bg-slate-900/90 border border-slate-700/80 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded-xl text-xs text-white placeholder-slate-500 outline-none transition-all"
                  style={{ touchAction: "manipulation" }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-300 flex items-center gap-1">
                    <Lock className="w-3 h-3 text-cyan-400" />
                    <span>Create PIN</span>
                  </label>
                  <input
                    id="onboarding-register-pin"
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
                    id="onboarding-register-confirm-pin"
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

              <Button
                id="onboarding-register-submit-btn"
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

              <div className="pt-2 text-center">
                <button
                  id="onboarding-goto-signin-btn"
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
        </motion.div>
      </div>
    </div>
  );
};

export default OnboardingScreen;
