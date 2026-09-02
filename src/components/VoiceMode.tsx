import React, { useEffect, useCallback, useState } from "react";
import {
  Mic,
  MicOff,
  X,
  Radio,
  Loader2,
  Volume2 as SpeakerIcon,
  Sparkles,
  AlertCircle,
  PhoneOff,
  Square,
  Activity,
  MessageSquare,
} from "lucide-react";
import { useLiveVoiceWebSocket } from "@/hooks/useLiveVoiceWebSocket";
import { FluidAudioCanvas } from "@/components/nexus/FluidAudioCanvas";
import { unlockMobileAudioContext } from "@/utils/audioUnlock";
import { VoiceSelector } from "@/components/VoiceSelector";

export interface VoiceModeProps {
  isOpen?: boolean;
  onClose?: () => void;
  selectedModel?: string;
  userEmail?: string;
}

export const VoiceMode: React.FC<VoiceModeProps> = ({
  isOpen = true,
  onClose,
  userEmail = "",
}) => {
  const {
    voiceState,
    isMuted,
    toggleMute,
    activeVoice,
    changeVoice,
    startSession,
    endSession,
    triggerInstantInterruption,
    inputAnalyser,
    outputAnalyser,
    audioLevel,
    userTranscript,
    aiTranscript,
    errorMessage,
  } = useLiveVoiceWebSocket({
    selectedVoice: "Zephyr",
    userEmail,
  });

  const [showCaptions, setShowCaptions] = useState<boolean>(true);

  // Automatically start full-duplex WebSocket session when opened
  useEffect(() => {
    if (isOpen) {
      unlockMobileAudioContext()
        .then(() => startSession())
        .catch(() => startSession());
    } else {
      endSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleClose = useCallback(() => {
    endSession();
    if (onClose) onClose();
  }, [endSession, onClose]);

  if (!isOpen) return null;

  // Status Configuration for minimalist top pill
  const getStatusInfo = () => {
    switch (voiceState) {
      case "connecting":
        return {
          label: "Connecting...",
          dotColor: "bg-cyan-400 animate-ping",
          textColor: "text-cyan-300",
          icon: Loader2,
          spin: true,
        };
      case "listening":
        return {
          label: isMuted ? "Microphone Muted" : "Listening...",
          dotColor: isMuted ? "bg-rose-500" : "bg-cyan-400 animate-pulse",
          textColor: isMuted ? "text-rose-300" : "text-cyan-300",
          icon: isMuted ? MicOff : Radio,
          spin: false,
        };
      case "thinking":
        return {
          label: "Thinking...",
          dotColor: "bg-amber-400 animate-pulse",
          textColor: "text-amber-300",
          icon: Loader2,
          spin: true,
        };
      case "speaking":
        return {
          label: "Speaking...",
          dotColor: "bg-purple-400 animate-pulse",
          textColor: "text-purple-300",
          icon: SpeakerIcon,
          spin: false,
        };
      case "error":
        return {
          label: "Offline",
          dotColor: "bg-rose-500",
          textColor: "text-rose-400",
          icon: AlertCircle,
          spin: false,
        };
      default:
        return {
          label: "Connected",
          dotColor: "bg-emerald-400",
          textColor: "text-emerald-300",
          icon: Activity,
          spin: false,
        };
    }
  };

  const status = getStatusInfo();
  const StatusIcon = status.icon;

  return (
    <div
      id="live-voice-overlay-container"
      className="fixed inset-0 z-50 bg-[#090A0F] flex flex-col justify-between p-4 sm:p-8 animate-in fade-in duration-300 text-white font-sans overflow-hidden select-none will-change-[transform,opacity]"
      style={{ touchAction: "manipulation" }}
    >
      {/* ChatGPT-style Deep Obsidian Ambient Radial Glow */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] sm:w-[800px] sm:h-[800px] rounded-full blur-[140px] transition-all duration-1000 opacity-40 will-change-transform ${
            voiceState === "speaking"
              ? "bg-gradient-to-tr from-purple-700/30 via-indigo-600/25 to-pink-600/20 scale-125"
              : voiceState === "listening"
              ? "bg-gradient-to-tr from-cyan-600/25 via-teal-600/20 to-blue-600/20 scale-110"
              : voiceState === "thinking"
              ? "bg-gradient-to-tr from-amber-600/25 via-orange-600/20 to-purple-700/20 scale-105"
              : "bg-gradient-to-tr from-slate-800/20 to-indigo-950/20 scale-95"
          }`}
        />
      </div>

      {/* Top Header Bar */}
      <header className="relative z-30 flex items-center justify-between max-w-4xl mx-auto w-full pt-1 sm:pt-2 gap-3 overflow-visible">
        {/* Left Status Indicator */}
        <div className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] backdrop-blur-xl shadow-lg">
          <div className="relative flex items-center justify-center w-2 h-2">
            <span className={`w-2 h-2 rounded-full absolute ${status.dotColor}`} />
          </div>
          <span className={`text-xs font-medium tracking-wide ${status.textColor}`}>
            {status.label}
          </span>
        </div>

        {/* Right Action Pill Controls */}
        <div className="flex items-center gap-2 sm:gap-3 overflow-visible relative">
          {/* Captions Toggle Button */}
          <button
            type="button"
            onClick={() => setShowCaptions(!showCaptions)}
            className={`p-2.5 rounded-full border transition-all cursor-pointer touch-manipulation ${
              showCaptions
                ? "bg-white/[0.08] border-white/[0.15] text-white"
                : "bg-white/[0.03] border-white/[0.06] text-white/50 hover:text-white"
            }`}
            title={showCaptions ? "Hide Captions" : "Show Captions"}
          >
            <MessageSquare className="w-4 h-4" />
          </button>

          {/* Live Voice Profile Selector Dropdown (opens downward: top-full mt-2) */}
          <VoiceSelector
            value={activeVoice}
            onChange={(newVoice) => changeVoice(newVoice)}
            className="z-50 relative overflow-visible"
          />

          {/* Sleek Top-Right Close Button (X) */}
          <button
            id="btn-close-live-voice"
            type="button"
            onClick={handleClose}
            className="p-2.5 rounded-full bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-white/80 hover:text-white transition-all shadow-lg touch-manipulation cursor-pointer active:scale-95"
            title="Close Live Voice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Central Viewport: ChatGPT-Style Fluid Voice Orb */}
      <main className="relative z-10 flex flex-col items-center justify-center my-auto text-center max-w-2xl mx-auto w-full flex-1 py-6">
        {/* Dynamic Fluid Canvas Orb */}
        <div
          id="fluid-canvas-container"
          className="relative w-64 h-64 sm:w-80 sm:h-80 md:w-96 md:h-96 flex items-center justify-center cursor-pointer transition-transform active:scale-98"
          onClick={() => {
            if (voiceState === "speaking") {
              triggerInstantInterruption();
            }
          }}
          title={voiceState === "speaking" ? "Tap to interrupt speech" : "Nexus Live Active"}
        >
          <FluidAudioCanvas
            voiceState={voiceState}
            inputAnalyser={inputAnalyser}
            outputAnalyser={outputAnalyser}
            audioLevel={audioLevel}
            isMuted={isMuted}
            className="w-full h-full"
          />

          {/* Center Interruption Prompt if Model Speaking */}
          {voiceState === "speaking" && (
            <div className="absolute bottom-2 sm:bottom-4 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-black/60 border border-purple-500/30 text-purple-200 text-[11px] font-medium backdrop-blur-md pointer-events-none animate-in fade-in flex items-center gap-1.5 shadow-2xl">
              <Square className="w-2.5 h-2.5 fill-purple-400 text-purple-400" />
              <span>Tap to interrupt</span>
            </div>
          )}
        </div>

        {/* Minimalist Subtitles / Live Transcript (Collapsible) */}
        {showCaptions && (userTranscript || aiTranscript || errorMessage) && (
          <div className="mt-4 max-w-md w-full px-4 space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
            {errorMessage && (
              <div
                id="live-voice-error-banner"
                className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center justify-center gap-2 backdrop-blur-md shadow-lg"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {userTranscript && (
              <div
                id="live-voice-user-transcript"
                className="px-4 py-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] backdrop-blur-xl text-xs sm:text-sm text-white/90 font-medium italic shadow-xl text-center"
              >
                "{userTranscript}"
              </div>
            )}

            {aiTranscript && (
              <div
                id="live-voice-ai-transcript"
                className="px-4 py-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] backdrop-blur-xl text-xs sm:text-sm text-white/90 leading-relaxed shadow-xl text-left max-h-24 overflow-y-auto"
              >
                <div className="flex items-center gap-1.5 mb-1 text-[10px] text-purple-400 font-bold uppercase tracking-wider">
                  <Sparkles className="w-3 h-3" /> Live:
                </div>
                {aiTranscript}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer: Streamlined ChatGPT-Style Glassmorphism Control Bar */}
      <footer className="relative z-20 flex items-center justify-center max-w-sm mx-auto w-full pb-2 sm:pb-4">
        <div
          id="live-voice-control-toolbar"
          className="flex items-center justify-between gap-4 w-full px-5 py-3 rounded-full bg-white/[0.05] hover:bg-white/[0.07] backdrop-blur-2xl border border-white/[0.1] shadow-2xl transition-all"
        >
          {/* Microphone Mute / Unmute Pill */}
          <button
            id="btn-toggle-mic-mute"
            type="button"
            onClick={toggleMute}
            className={`w-12 h-12 rounded-full transition-all flex items-center justify-center touch-manipulation cursor-pointer active:scale-95 ${
              isMuted
                ? "bg-rose-500/20 text-rose-400 border border-rose-500/40 shadow-lg shadow-rose-500/10"
                : "bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] text-white"
            }`}
            title={isMuted ? "Unmute Microphone" : "Mute Microphone"}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5 text-cyan-300" />}
          </button>

          {/* Center Dynamic Audio Visualizer / Interrupt Indicator */}
          {voiceState === "speaking" ? (
            <button
              id="btn-instant-interrupt"
              type="button"
              onClick={triggerInstantInterruption}
              className="flex-1 min-h-[44px] px-4 rounded-full bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-200 font-medium text-xs flex items-center justify-center gap-2 transition-all active:scale-95 touch-manipulation cursor-pointer shadow-lg shadow-purple-500/10"
              title="Interrupt AI and speak"
            >
              <Square className="w-3.5 h-3.5 fill-purple-400 text-purple-400" />
              <span>Interrupt</span>
            </button>
          ) : (
            <div className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs text-white/50 font-mono select-none">
              {/* Dynamic Waveform Bars */}
              <div className="flex items-center gap-1 h-4">
                <span
                  className={`w-1 rounded-full bg-cyan-400 transition-all duration-150 ${
                    !isMuted && voiceState === "listening" ? "h-3 animate-pulse" : "h-1 bg-white/20"
                  }`}
                />
                <span
                  className={`w-1 rounded-full bg-cyan-400 transition-all duration-150 ${
                    !isMuted && voiceState === "listening" ? "h-4 animate-bounce" : "h-1 bg-white/20"
                  }`}
                />
                <span
                  className={`w-1 rounded-full bg-cyan-400 transition-all duration-150 ${
                    !isMuted && voiceState === "listening" ? "h-2 animate-pulse" : "h-1 bg-white/20"
                  }`}
                />
              </div>
              <span className="text-[11px] text-white/60 ml-1.5">
                {isMuted ? "Muted" : voiceState === "thinking" ? "Thinking" : "Live"}
              </span>
            </div>
          )}

          {/* End Session Red Glassmorphic Button */}
          <button
            id="btn-end-live-call"
            type="button"
            onClick={handleClose}
            className="w-12 h-12 rounded-full bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 hover:text-rose-200 transition-all shadow-lg flex items-center justify-center shrink-0 touch-manipulation cursor-pointer active:scale-95"
            title="End Session"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        </div>
      </footer>
    </div>
  );
};
