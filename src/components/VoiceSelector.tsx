import React from "react";
import { Sparkles, Volume2 } from "lucide-react";

export const GEMINI_LIVE_VOICES = [
  { id: "Zephyr", label: "Zephyr (Calm & Balanced)", style: "Adaptive / Natural" },
  { id: "Puck", label: "Puck (Energetic & Dynamic)", style: "Friendly / Playful" },
  { id: "Charon", label: "Charon (Deep & Resonant)", style: "Authoritative / Warm" },
  { id: "Kore", label: "Kore (Soft & Clear)", style: "Gentle / Soothing" },
  { id: "Fenrir", label: "Fenrir (Crisp & Direct)", style: "Fast / Technical" },
  { id: "Aoede", label: "Aoede (Expressive & Melodic)", style: "Storyteller / Fluid" },
];

export interface VoiceSelectorProps {
  value: string;
  onChange: (voiceId: string) => void;
  disabled?: boolean;
}

export const VoiceSelector: React.FC<VoiceSelectorProps> = ({
  value,
  onChange,
  disabled = false,
}) => {
  return (
    <div className="relative flex items-center">
      <div className="absolute left-2.5 pointer-events-none text-cyan-400">
        <Volume2 className="w-3.5 h-3.5" />
      </div>

      <select
        id="voice-persona-select"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className="bg-slate-900/90 border border-slate-800 hover:border-cyan-500/50 text-xs font-semibold text-slate-100 rounded-2xl pl-8 pr-7 py-2 focus:outline-none focus:ring-1 focus:ring-cyan-500 cursor-pointer transition-colors appearance-none shadow-sm"
      >
        {GEMINI_LIVE_VOICES.map((v) => (
          <option key={v.id} value={v.id} className="bg-slate-900 text-slate-100 py-1">
            {v.label}
          </option>
        ))}
      </select>

      <div className="absolute right-2.5 pointer-events-none text-slate-400">
        <Sparkles className="w-3 h-3 text-cyan-400" />
      </div>
    </div>
  );
};
