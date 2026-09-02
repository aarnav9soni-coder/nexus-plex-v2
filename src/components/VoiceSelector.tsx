import React, { useState, useRef, useEffect } from "react";
import { Sparkles, Volume2, Check, ChevronDown, User, Mic } from "lucide-react";

export interface VoiceProfile {
  id: string;
  name: string;
  profile: string; // e.g. "Natural Female", "Warm Male", "Futuristic Fast"
  tone: string; // e.g. "Calm, conversational, balanced"
  gender: "Female" | "Male" | "Neutral";
  avatarColor: string;
}

export const GEMINI_LIVE_VOICES: VoiceProfile[] = [
  {
    id: "Zephyr",
    name: "Zephyr",
    profile: "Natural Female",
    tone: "Calm, conversational, balanced",
    gender: "Female",
    avatarColor: "#06B6D4",
  },
  {
    id: "Charon",
    name: "Charon",
    profile: "Warm & Deep Male",
    tone: "Authoritative, resonant, warm",
    gender: "Male",
    avatarColor: "#3B82F6",
  },
  {
    id: "Puck",
    name: "Puck",
    profile: "Energetic Male",
    tone: "Friendly, dynamic, playful",
    gender: "Male",
    avatarColor: "#F59E0B",
  },
  {
    id: "Kore",
    name: "Kore",
    profile: "Gentle Female",
    tone: "Soft, clear, soothing",
    gender: "Female",
    avatarColor: "#EC4899",
  },
  {
    id: "Fenrir",
    name: "Fenrir",
    profile: "Futuristic / Technical",
    tone: "Crisp, fast, precise",
    gender: "Male",
    avatarColor: "#8B5CF6",
  },
  {
    id: "Aoede",
    name: "Aoede",
    profile: "Expressive Female",
    tone: "Melodic, fluid, storyteller",
    gender: "Female",
    avatarColor: "#10B981",
  },
];

export interface VoiceSelectorProps {
  value: string;
  onChange: (voiceId: string) => void;
  disabled?: boolean;
  className?: string;
}

export const VoiceSelector: React.FC<VoiceSelectorProps> = ({
  value,
  onChange,
  disabled = false,
  className = "",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedVoice =
    GEMINI_LIVE_VOICES.find((v) => v.id.toLowerCase() === (value || "").toLowerCase()) ||
    GEMINI_LIVE_VOICES[0];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (voiceId: string) => {
    onChange(voiceId);
    setIsOpen(false);
  };

  return (
    <div className={`relative overflow-visible ${className}`} ref={menuRef}>
      <button
        id="btn-voice-switcher"
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.15] text-white rounded-full px-3.5 py-1.5 text-xs font-medium shadow-lg transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed touch-manipulation active:scale-95"
        title="Switch AI Voice Persona"
      >
        <div
          className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
          style={{ backgroundColor: selectedVoice.avatarColor }}
        />
        <div className="flex flex-col text-left">
          <span className="text-[11px] font-semibold text-white leading-tight flex items-center gap-1.5">
            {selectedVoice.name}
            <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-white/[0.08] text-cyan-300 font-normal">
              {selectedVoice.profile}
            </span>
          </span>
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 text-white/50 transition-transform ml-0.5 ${
            isOpen ? "rotate-180 text-cyan-300" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div
          id="voice-switcher-dropdown"
          className="absolute top-full mt-2 right-0 w-72 rounded-2xl bg-[#0F1118]/95 backdrop-blur-2xl border border-white/[0.1] shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 space-y-1"
        >
          <div className="px-2.5 py-1.5 border-b border-white/[0.06] flex items-center justify-between mb-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-white">
              <Mic className="w-3.5 h-3.5 text-cyan-400" />
              <span>Voice Persona</span>
            </div>
            <span className="text-[10px] font-mono text-white/40">6 Models</span>
          </div>

          <div className="space-y-1 max-h-64 overflow-y-auto scrollbar-thin">
            {GEMINI_LIVE_VOICES.map((v) => {
              const isSelected = v.id.toLowerCase() === selectedVoice.id.toLowerCase();
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => handleSelect(v.id)}
                  className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left text-xs transition-all cursor-pointer touch-manipulation border ${
                    isSelected
                      ? "bg-cyan-500/15 border-cyan-500/30 text-white shadow-md shadow-cyan-500/10"
                      : "bg-white/[0.02] hover:bg-white/[0.06] border-transparent text-white/70 hover:text-white"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-7 h-7 rounded-xl flex items-center justify-center font-bold text-[11px] text-white shrink-0 shadow-sm"
                      style={{ backgroundColor: `${v.avatarColor}33`, borderColor: v.avatarColor, borderWidth: 1 }}
                    >
                      {v.name[0]}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-xs text-white">{v.name}</span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-white/[0.08] text-white/80">
                          {v.profile}
                        </span>
                      </div>
                      <p className="text-[10px] text-white/40 truncate mt-0.5">{v.tone}</p>
                    </div>
                  </div>

                  {isSelected && (
                    <div className="w-4 h-4 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center shrink-0 ml-2">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
