import React, { useState } from "react";
import { motion } from "motion/react";
import { Sparkles, ArrowRight, Shield, Zap, Code, Image as ImageIcon, Music, Presentation, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";

interface OnboardingScreenProps {
  onGoogleSignIn: () => void | Promise<void>;
  onNameSubmit: (name: string) => void;
  brandName?: string;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  onGoogleSignIn,
  onNameSubmit,
  brandName = "Nexus Plex",
}) => {
  const [guestName, setGuestName] = useState<string>("");
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);

  const handleGoogleClick = async () => {
    setIsSigningIn(true);
    try {
      await onGoogleSignIn();
    } finally {
      setIsSigningIn(false);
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
          className="text-center mb-8"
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
          className="w-full bg-[#111622]/90 border border-slate-800/80 rounded-2xl p-6 sm:p-7 shadow-2xl backdrop-blur-md"
        >
          {/* Primary Option: Google Sign-In with Automatic Failsafe */}
          <Button
            id="google-signin-btn"
            type="button"
            onClick={handleGoogleClick}
            disabled={isSigningIn}
            className="w-full h-12 bg-white hover:bg-slate-100 text-slate-900 font-semibold text-sm rounded-xl flex items-center justify-center gap-3 transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-70"
            style={{ touchAction: "manipulation" }}
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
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
            <span>{isSigningIn ? "Connecting..." : "Continue with Google"}</span>
          </Button>

          {/* Divider */}
          <div className="relative flex items-center justify-center my-5">
            <div className="w-full border-t border-slate-800" />
            <span className="absolute px-3 bg-[#111622] text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Or Enter As Guest
            </span>
          </div>

          {/* Manual Name Form */}
          <form onSubmit={handleGuestSubmit} className="space-y-3">
            <div>
              <label htmlFor="guest-name-input" className="block text-xs font-medium text-slate-400 mb-1.5">
                Your Preferred Name
              </label>
              <div className="relative">
                <input
                  id="guest-name-input"
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="e.g. Aarnav, Sarah, Alex"
                  className="w-full h-11 px-3.5 bg-slate-900/90 border border-slate-700/80 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 rounded-xl text-sm text-white placeholder-slate-500 outline-none transition-all"
                  style={{ touchAction: "manipulation" }}
                  maxLength={40}
                />
              </div>
            </div>

            <Button
              id="guest-continue-btn"
              type="submit"
              className="w-full h-11 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-all shadow-md hover:shadow-cyan-500/20"
              style={{ touchAction: "manipulation" }}
            >
              <span>{guestName.trim() ? `Continue as ${guestName.trim()}` : "Enter Workspace"}</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          {/* Feature Badges */}
          <div className="mt-6 pt-5 border-t border-slate-800/80">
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
        <p className="text-xs text-slate-500 text-center mt-6 flex items-center justify-center gap-1.5">
          <Shield className="w-3.5 h-3.5 text-slate-600" />
          <span>Failsafe auth enabled. Instant access with zero pop-up deadlocks.</span>
        </p>
      </div>
    </div>
  );
};
export default OnboardingScreen;
