import React, { useEffect, useCallback } from "react";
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
  Zap,
} from "lucide-react";
import { useLiveVoiceWebSocket } from "@/hooks/useLiveVoiceWebSocket";
import { FluidAudioCanvas } from "@/components/nexus/FluidAudioCanvas";
import { unlockMobileAudioContext } from "@/utils/audioUnlock";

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

  // Status Badge Configuration
  const getStatusBadge = () => {
    switch (voiceState) {
      case "connecting":
        return {
          label: "Connecting to Live Stream...",
          bg: "bg-cyan-500/10 text-cyan-400 border-cyan-500/30",
          icon: Loader2,
          spin: true,
        };
      case "listening":
        return {
          label: isMuted ? "Microphone Muted" : "Listening...",
          bg: isMuted
            ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
            : "bg-cyan-500/15 text-cyan-300 border-cyan-500/40 shadow-lg shadow-cyan-500/10",
          icon: isMuted ? MicOff : Radio,
          pulse: !isMuted,
        };
      case "thinking":
        return {
          label: "Thinking...",
          bg: "bg-amber-500/15 text-amber-300 border-amber-500/40 shadow-lg shadow-amber-500/10",
          icon: Loader2,
          spin: true,
        };
      case "speaking":
        return {
          label: "Nexus Live Speaking...",
          bg: "bg-purple-500/15 text-purple-300 border-purple-500/40 shadow-lg shadow-purple-500/10",
          icon: SpeakerIcon,
          pulse: true,
        };
      case "error":
        return {
          label: "Connection Issue",
          bg: "bg-rose-500/15 text-rose-300 border-rose-500/40",
          icon: AlertCircle,
          pulse: false,
        };
      default:
        return {
          label: "Ready",
          bg: "bg-slate-800/80 text-slate-300 border-slate-700/80",
          icon: Activity,
          pulse: false,
        };
    }
  };

  const status = getStatusBadge();
  const StatusIcon = status.icon;

  return (
    <div
      id="live-voice-overlay-container"
      className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-3xl flex flex-col justify-between p-4 sm:p-8 animate-in fade-in duration-300 text-white font-sans overflow-hidden select-none"
    >
      {/* Background Ambient Fluid Glow */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full blur-[140px] transition-all duration-1000 opacity-60 ${
            voiceState === "speaking"
              ? "bg-gradient-to-tr from-purple-600/30 via-indigo-600/30 to-fuchsia-600/25 scale-125"
              : voiceState === "listening"
              ? "bg-gradient-to-tr from-cyan-500/25 via-teal-500/25 to-indigo-600/25 scale-110"
              : voiceState === "thinking"
              ? "bg-gradient-to-tr from-amber-500/25 via-orange-500/25 to-purple-600/20 scale-110"
              : "bg-gradient-to-tr from-slate-800/20 to-indigo-950/20 scale-90"
          }`}
        />
      </div>

      {/* Top Header Bar */}
      <div className="relative z-10 flex items-center justify-between max-w-4xl mx-auto w-full pt-1">
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping absolute" />
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
          </div>
          <div className="flex flex-col">
            <span className="font-extrabold text-sm sm:text-base text-white tracking-wider flex items-center gap-2">
              NEXUS LIVE VOICE
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 font-mono tracking-normal flex items-center gap-1">
                <Zap className="w-2.5 h-2.5" /> Full-Duplex 16kHz
              </span>
            </span>
            <span className="text-[10px] text-slate-400 font-mono">
              Zero-Latency Bidirectional Audio Streaming
            </span>
          </div>
        </div>

        {/* Top Right Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Voice Command Control Badge */}
          <div
            id="live-voice-command-badge"
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-medium shadow-md backdrop-blur-md"
            title="Voice Command Control: Say 'Switch to a British accent' or 'Speak in French' anytime to dynamically change accents or language."
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
            <span className="hidden md:inline text-[11px] font-semibold text-cyan-200">
              Voice-Controlled Accent & Language
            </span>
            <span className="md:hidden text-[11px] font-semibold text-cyan-200">
              Voice Command
            </span>
          </div>

          {/* Status Badge */}
          <div
            id="live-voice-status-pill"
            className={`hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border backdrop-blur-md transition-all ${status.bg}`}
          >
            <StatusIcon
              className={`w-3.5 h-3.5 ${
                status.spin ? "animate-spin" : status.pulse ? "animate-pulse" : ""
              }`}
            />
            <span>{status.label}</span>
          </div>

          {/* Close / End Session */}
          <button
            id="btn-close-live-voice"
            type="button"
            onClick={handleClose}
            className="p-2.5 rounded-2xl bg-slate-900/80 border border-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors shadow-lg touch-manipulation cursor-pointer"
            title="End Session"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Central 3D / Fluid Canvas Visualizer */}
      <div className="relative z-10 flex flex-col items-center justify-center my-auto text-center max-w-3xl mx-auto w-full flex-1 py-4">
        {/* Mobile Status Indicator */}
        <div
          className={`sm:hidden mb-4 flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border backdrop-blur-md ${status.bg}`}
        >
          <StatusIcon
            className={`w-3.5 h-3.5 ${
              status.spin ? "animate-spin" : status.pulse ? "animate-pulse" : ""
            }`}
          />
          <span>{status.label}</span>
        </div>

        {/* Dynamic Fluid Canvas Orb */}
        <div
          id="fluid-canvas-container"
          className="relative w-72 h-72 sm:w-96 sm:h-96 flex items-center justify-center cursor-pointer transition-transform active:scale-98"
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
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-slate-950/80 border border-purple-500/30 text-purple-200 text-[11px] font-medium backdrop-blur-md pointer-events-none animate-in fade-in flex items-center gap-1.5 shadow-xl">
              <Square className="w-2.5 h-2.5 fill-purple-400 text-purple-400" />
              <span>Tap or speak to interrupt</span>
            </div>
          )}
        </div>

        {/* Voice Command Guidance Hint */}
        <div className="mt-4 flex items-center justify-center gap-2 text-center text-xs text-slate-400 bg-slate-900/60 border border-slate-800/80 rounded-full px-4 py-1.5 max-w-lg mx-auto backdrop-blur-md shadow-sm">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0 animate-pulse" />
          <span className="truncate">
            Say <span className="text-cyan-300 font-medium">"Switch to a British accent"</span>, <span className="text-purple-300 font-medium">"Speak in French"</span>, or any accent/language!
          </span>
        </div>
      </div>

      {/* Real-time Subtitles / Live Transcript Pill */}
      <div className="relative z-10 max-w-xl mx-auto w-full px-4 mb-3">
        {errorMessage && (
          <div
            id="live-voice-error-banner"
            className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-center gap-2 backdrop-blur-md animate-in fade-in"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* User Speech Subtitle */}
        {userTranscript && (
          <div
            id="live-voice-user-transcript"
            className="p-3.5 mb-2 rounded-2xl bg-slate-900/80 backdrop-blur-xl border border-slate-800/80 text-xs sm:text-sm text-slate-100 font-medium italic shadow-2xl text-center animate-in fade-in slide-in-from-bottom-2 duration-200"
          >
            <span className="text-cyan-400 font-bold not-italic mr-2">You:</span>
            "{userTranscript}"
          </div>
        )}

        {/* AI Response Subtitle */}
        {aiTranscript && (
          <div
            id="live-voice-ai-transcript"
            className="p-3.5 rounded-2xl bg-slate-900/80 backdrop-blur-xl border border-slate-800/80 text-xs sm:text-sm text-slate-200 leading-relaxed shadow-2xl text-left animate-in fade-in slide-in-from-bottom-2 duration-200 max-h-24 overflow-y-auto"
          >
            <div className="flex items-center gap-1.5 mb-1 text-[10px] text-purple-400 font-bold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" /> Live Response:
            </div>
            {aiTranscript}
          </div>
        )}
      </div>

      {/* Bottom Floating Control Bar */}
      <div
        id="live-voice-control-toolbar"
        className="relative z-10 flex items-center justify-between gap-3 max-w-md mx-auto w-full p-2.5 rounded-3xl bg-slate-900/85 backdrop-blur-2xl border border-slate-800/90 shadow-2xl"
      >
        {/* Microphone Mute / Unmute Toggle */}
        <button
          id="btn-toggle-mic-mute"
          type="button"
          onClick={toggleMute}
          className={`min-w-[48px] min-h-[48px] p-3 rounded-2xl transition-all flex items-center justify-center touch-manipulation cursor-pointer ${
            isMuted
              ? "bg-rose-500/20 text-rose-400 border border-rose-500/40 shadow-lg shadow-rose-500/10"
              : "bg-slate-800/80 border border-slate-700/80 text-slate-200 hover:bg-slate-700/80 hover:text-white"
          }`}
          title={isMuted ? "Unmute Microphone" : "Mute Microphone"}
        >
          {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5 text-cyan-400" />}
        </button>

        {/* Instant Interruption / Live Status Center Button */}
        {voiceState === "speaking" ? (
          <button
            id="btn-instant-interrupt"
            type="button"
            onClick={triggerInstantInterruption}
            className="min-h-[48px] flex-1 bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-200 font-semibold px-4 py-2.5 rounded-2xl text-xs flex items-center justify-center gap-2 transition-all active:scale-95 touch-manipulation shadow-lg shadow-purple-500/10 cursor-pointer"
            title="Interrupt AI and speak"
          >
            <Square className="w-3.5 h-3.5 fill-purple-400 text-purple-400" />
            <span>Interrupt</span>
          </button>
        ) : (
          <div className="flex-1 flex items-center justify-center px-4 py-2.5 rounded-2xl bg-slate-950/40 border border-slate-800/60 text-xs text-slate-400 font-mono select-none">
            {voiceState === "listening" && !isMuted ? (
              <span className="flex items-center gap-1.5 text-cyan-400">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                Mic Active • Ask to switch accent anytime
              </span>
            ) : isMuted ? (
              <span className="text-rose-400">Mic Muted</span>
            ) : voiceState === "thinking" ? (
              <span className="text-amber-400">Processing...</span>
            ) : (
              <span>Voice-Controlled Ready</span>
            )}
          </div>
        )}

        {/* End Call Floating Pill */}
        <button
          id="btn-end-live-call"
          type="button"
          onClick={handleClose}
          className="min-w-[48px] min-h-[48px] p-3 rounded-2xl bg-rose-500/20 border border-rose-500/30 text-rose-300 hover:bg-rose-500/30 hover:text-rose-200 transition-colors shadow-lg flex items-center justify-center shrink-0 touch-manipulation cursor-pointer"
          title="End Live Voice Call"
        >
          <PhoneOff className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
