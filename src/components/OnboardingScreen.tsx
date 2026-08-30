import React, { useState } from "react";
import { motion } from "motion/react";
import { Sparkles, ArrowRight, Shield, Code, Image as ImageIcon, Music, Presentation, Mail, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signInWithApple, signInWithGitHub, sendMagicLinkEmail } from "@/lib/firebase";
import { showSuccess, showError } from "@/utils/toast";

interface OnboardingScreenProps {
  onAppleSignIn: () => void | Promise<void>;
  onGitHubSignIn: () => void | Promise<void>;
  onNameSubmit: (name: string) => void;
  brandName?: string;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  onAppleSignIn,
  onGitHubSignIn,
  onNameSubmit,
  brandName = "Nexus Plex",
}) => {
  const [guestName, setGuestName] = useState<string>("");
  const [loadingProvider, setLoadingProvider] = useState<"apple" | "github" | "magic_link" | null>(null);
  const [emailInput, setEmailInput] = useState<string>("");
  const [magicLinkSent, setMagicLinkSent] = useState<boolean>(false);

  const handleAppleClick = async () => {
    setLoadingProvider("apple");
    try {
      await onAppleSignIn();
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleGitHubClick = async () => {
    setLoadingProvider("github");
    try {
      await onGitHubSignIn();
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleMagicLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput || !emailInput.includes("@")) {
      showError("Please enter a valid email address.");
      return;
    }

    setLoadingProvider("magic_link");
    try {
      const res = await sendMagicLinkEmail(emailInput);
      if (res.success) {
        setMagicLinkSent(true);
        showSuccess("Magic link dispatched! Check your inbox to sign in.");
      } else {
        showError(res.error || "Failed to send magic link.");
      }
    } catch (err: any) {
      showError(err?.message || "Failed to send magic link.");
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNameSubmit(guestName.trim() || "Guest User");
  };

  const capabilities = [
    { icon: <Code className="w-4 h-4 text-cyan-400" />, label: "Full-Stack Code" },
    { icon: <ImageIcon className="w-4 h-4 text-pink-400" />, label: "Imagen 3 Visuals" },
    { icon: <Presentation className="w-4 h-4 text-amber-400" />, label: "Interactive Slides" },
    { icon: <Music className="w-4 h-4 text-purple-400" />, label: "Dynamic Audio" },
  ];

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
      <div className="w-full max-w-md mx-auto my-auto flex flex-col items-center">
        {/* Brand Emblem */}
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="relative flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-tr from-cyan-600 via-indigo-600 to-pink-500 p-[2px] shadow-2xl mb-6"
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
          className="text-center mb-6"
        >
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white mb-2 font-sans">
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
          className="w-full bg-[#111622]/95 border border-slate-800/80 rounded-3xl p-6 sm:p-7 shadow-2xl backdrop-blur-md space-y-3.5"
        >
          {/* Apple Sign-In */}
          <Button
            id="onboarding-apple-signin-btn"
            type="button"
            onClick={handleAppleClick}
            disabled={loadingProvider !== null}
            className="w-full h-11 bg-white hover:bg-slate-100 text-black font-bold text-sm rounded-xl flex items-center justify-center gap-3 transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-70 cursor-pointer border border-slate-200"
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

          {/* GitHub Sign-In */}
          <Button
            id="onboarding-github-signin-btn"
            type="button"
            onClick={handleGitHubClick}
            disabled={loadingProvider !== null}
            className="w-full h-11 bg-[#24292e] hover:bg-[#2f363d] text-white font-bold text-sm rounded-xl flex items-center justify-center gap-3 transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-70 cursor-pointer border border-slate-700"
            style={{ touchAction: "manipulation" }}
          >
            {loadingProvider === "github" ? (
              <Loader2 className="w-4 h-4 animate-spin text-white" />
            ) : (
              <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
              </svg>
            )}
            <span>{loadingProvider === "github" ? "Connecting to GitHub..." : "Continue with GitHub"}</span>
          </Button>

          {/* Divider */}
          <div className="relative flex items-center justify-center my-3">
            <div className="w-full border-t border-slate-800" />
            <span className="absolute px-2.5 bg-[#111622] text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Or Passwordless Link
            </span>
          </div>

          {/* Magic Link */}
          {magicLinkSent ? (
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs space-y-1 text-emerald-300">
              <div className="font-bold text-emerald-400">Link Dispatched!</div>
              <p className="text-[11px] text-slate-300">
                Check inbox for <strong className="text-white">{emailInput}</strong> to complete sign-in.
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
            <form onSubmit={handleMagicLinkSubmit} className="space-y-2">
              <div className="relative">
                <Mail className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="onboarding-email-input"
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-9 pl-8 pr-3 bg-slate-900/90 border border-slate-700/80 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded-xl text-xs text-white placeholder-slate-500 outline-none transition-all"
                  style={{ touchAction: "manipulation" }}
                />
              </div>
              <Button
                id="onboarding-magiclink-btn"
                type="submit"
                disabled={loadingProvider !== null || !emailInput.trim()}
                className="w-full h-9 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition-all shadow-md disabled:opacity-50 cursor-pointer"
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

          {/* Divider */}
          <div className="relative flex items-center justify-center my-3">
            <div className="w-full border-t border-slate-800" />
            <span className="absolute px-2.5 bg-[#111622] text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              Or Enter As Guest
            </span>
          </div>

          {/* Manual Name Form */}
          <form onSubmit={handleGuestSubmit} className="space-y-2">
            <input
              id="guest-name-input"
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Your Name (e.g. Aarnav, Sarah)"
              className="w-full h-9 px-3 bg-slate-900/90 border border-slate-700/80 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded-xl text-xs text-white placeholder-slate-500 outline-none transition-all"
              style={{ touchAction: "manipulation" }}
              maxLength={40}
            />

            <Button
              id="guest-continue-btn"
              type="submit"
              variant="outline"
              className="w-full h-9 border-slate-700 bg-slate-800/40 hover:bg-slate-800 text-slate-200 font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
              style={{ touchAction: "manipulation" }}
            >
              <span>{guestName.trim() ? `Continue as ${guestName.trim()}` : "Enter as Guest"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </form>

          {/* Feature Badges */}
          <div className="pt-3 border-t border-slate-800/80">
            <div className="grid grid-cols-2 gap-2">
              {capabilities.map((cap, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-slate-900/60 border border-slate-800/60 text-[11px] text-slate-300 font-medium"
                >
                  {cap.icon}
                  <span className="truncate">{cap.label}</span>
                </div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Footer Disclaimer */}
        <p className="text-xs text-slate-500 text-center mt-4 flex items-center justify-center gap-1.5">
          <Shield className="w-3.5 h-3.5 text-slate-600" />
          <span>Pure Firebase Auth with zero popup deadlocks & guest fallback.</span>
        </p>
      </div>
    </div>
  );
};

export default OnboardingScreen;
