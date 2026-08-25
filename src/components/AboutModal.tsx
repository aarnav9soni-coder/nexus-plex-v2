import React, { useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Info,
  Sparkles,
  Cpu,
  ShieldCheck,
  Zap,
  X,
  Layers,
  CheckCircle2,
  ExternalLink,
  Brain,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  brandName?: string;
  onOpenSettings?: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  isOpen,
  onClose,
  brandName = "Nexus Plex",
  onOpenSettings,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 bg-black/80 backdrop-blur-md"
          onClick={onClose}
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="relative z-10 w-full max-w-lg rounded-2xl sm:rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] my-auto"
          style={{
            backgroundColor: "var(--app-panel, #111622)",
            borderColor: "var(--app-border, #1E2638)",
            color: "var(--app-text, #E2E8F0)",
          }}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-5 py-4 border-b shrink-0"
            style={{
              borderColor: "var(--app-border, #1E2638)",
              backgroundColor: "rgba(0, 0, 0, 0.25)",
            }}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#06B6D4] to-[#8B5CF6] flex items-center justify-center shadow-lg shadow-[#06B6D4]/20 shrink-0">
                <Sparkles className="w-5 h-5 text-white animate-pulse" />
              </div>
              <div>
                <h2 className="font-extrabold text-base sm:text-lg tracking-tight text-white flex items-center gap-2">
                  <span>How Nexus AI Works</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Architecture & multi-engine intelligence breakdown
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
              title="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Scrollable Content Body */}
          <div className="p-5 sm:p-6 overflow-y-auto space-y-5 scrollbar-thin">
            {/* Feature 1: Custom Assistant Persona */}
            <div
              className="p-4 rounded-2xl border transition-all hover:border-cyan-500/40 bg-slate-900/40 space-y-2"
              style={{ borderColor: "var(--app-border, #1E2638)" }}
            >
              <div className="flex items-center gap-2.5 text-[#06B6D4]">
                <div className="w-7 h-7 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center shrink-0">
                  <Brain className="w-4 h-4 text-[#06B6D4]" />
                </div>
                <h3 className="font-bold text-sm tracking-tight text-white">
                  Custom Assistant Persona
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed pl-9">
                <strong className="text-cyan-300 font-semibold">{brandName}</strong> is designed as your dedicated workspace assistant, tailored to manage project workflows, analyze code, and process multi-modal media seamlessly.
              </p>
            </div>

            {/* Feature 2: Multi-Engine Intelligence */}
            <div
              className="p-4 rounded-2xl border transition-all hover:border-purple-500/40 bg-slate-900/40 space-y-2"
              style={{ borderColor: "var(--app-border, #1E2638)" }}
            >
              <div className="flex items-center gap-2.5 text-[#8B5CF6]">
                <div className="w-7 h-7 rounded-lg bg-purple-500/10 border border-purple-500/30 flex items-center justify-center shrink-0">
                  <Cpu className="w-4 h-4 text-[#8B5CF6]" />
                </div>
                <h3 className="font-bold text-sm tracking-tight text-white">
                  Multi-Engine Intelligence
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed pl-9">
                To deliver maximum speed and performance, Nexus connects to top-tier underlying AI engines—including Google Gemini and open-source models—depending on your selected mode.
              </p>

              {/* Supported Engines Chips */}
              <div className="pl-9 pt-1 flex flex-wrap gap-1.5">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
                  Gemini 3.1 Pro Preview
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-indigo-500/10 border border-indigo-500/30 text-indigo-300">
                  Gemini 3.7 Flash
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-purple-500/10 border border-purple-500/30 text-purple-300">
                  Gemini 2.5 Pro
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                  Groq & OpenRouter
                </span>
              </div>
            </div>

            {/* Feature 3: Privacy & Security */}
            <div
              className="p-4 rounded-2xl border transition-all hover:border-emerald-500/40 bg-slate-900/40 space-y-2"
              style={{ borderColor: "var(--app-border, #1E2638)" }}
            >
              <div className="flex items-center gap-2.5 text-emerald-400">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                </div>
                <h3 className="font-bold text-sm tracking-tight text-white">
                  Privacy & Security
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed pl-9">
                Your prompts and interactions are processed securely through direct model APIs. Your private workspace configuration remains strictly your own.
              </p>
            </div>
          </div>

          {/* Footer Actions */}
          <div
            className="flex items-center justify-between p-4 border-t shrink-0"
            style={{
              borderColor: "var(--app-border, #1E2638)",
              backgroundColor: "rgba(0, 0, 0, 0.25)",
            }}
          >
            {onOpenSettings ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="text-xs text-slate-400 hover:text-cyan-300 flex items-center gap-1 transition-colors"
              >
                <span>Manage API Keys (BYOK)</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            ) : (
              <div />
            )}

            <Button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#06B6D4] to-[#8B5CF6] hover:from-[#0891B2] hover:to-[#7C3AED] text-white font-bold text-xs shadow-lg shadow-cyan-500/20"
            >
              Got it
            </Button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
