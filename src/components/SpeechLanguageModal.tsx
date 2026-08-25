import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Globe,
  Search,
  Check,
  X,
  Sparkles,
  Mic,
  Send,
  Edit3,
  Languages,
  Info,
} from "lucide-react";
import {
  SUPPORTED_SPEECH_LANGUAGES,
  SpeechLanguage,
  saveSpeechLanguage,
  saveAutoSubmit,
} from "@/utils/speechLanguages";
import { showSuccess } from "@/utils/toast";

export interface SpeechLanguageModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedLanguage: string;
  onSelectLanguage: (langCode: string) => void;
  autoSubmit: boolean;
  onToggleAutoSubmit: (enabled: boolean) => void;
}

export const SpeechLanguageModal: React.FC<SpeechLanguageModalProps> = ({
  isOpen,
  onClose,
  selectedLanguage,
  onSelectLanguage,
  autoSubmit,
  onToggleAutoSubmit,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRegion, setSelectedRegion] = useState<string>("All");

  const regions = useMemo(() => {
    const list = Array.from(
      new Set(SUPPORTED_SPEECH_LANGUAGES.map((l) => l.region))
    );
    return ["All", "Popular", ...list];
  }, []);

  const filteredLanguages = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return SUPPORTED_SPEECH_LANGUAGES.filter((lang) => {
      const matchesSearch =
        !q ||
        lang.name.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.code.toLowerCase().includes(q) ||
        lang.region.toLowerCase().includes(q);

      if (!matchesSearch) return false;

      if (selectedRegion === "Popular") return !!lang.popular;
      if (selectedRegion !== "All") return lang.region === selectedRegion;

      return true;
    });
  }, [searchQuery, selectedRegion]);

  const handlePickLanguage = (code: string, name: string) => {
    onSelectLanguage(code);
    saveSpeechLanguage(code);
    showSuccess(`Voice language set to ${name} (${code})`);
  };

  const handleToggleSubmitMode = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.checked;
    onToggleAutoSubmit(val);
    saveAutoSubmit(val);
    showSuccess(
      val
        ? "Auto-submit enabled (Sends immediately on silence)"
        : "Direct insertion enabled (Inserts into box for manual editing)"
    );
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-xl">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ type: "spring", stiffness: 350, damping: 25 }}
          className="relative w-full max-w-lg md:max-w-xl max-h-[85vh] overflow-hidden rounded-3xl border bg-[#111622] text-slate-100 shadow-2xl flex flex-col scrollbar-thin"
          style={{
            borderColor: "var(--app-border, #1E2638)",
            backgroundColor: "var(--app-panel, #111622)",
          }}
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-[#1E2638] flex items-center justify-between shrink-0 bg-[#0A0D14]/80">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                <Languages className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-white flex items-center gap-2">
                  <span>Voice Recognition & Languages</span>
                  <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 text-[10px] font-mono border border-cyan-500/30">
                    50+ Locales
                  </span>
                </h2>
                <p className="text-[11px] text-slate-400">
                  Select target recognition dialect for direct prompt insertion
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors touch-manipulation"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Supported Languages Banner */}
          <div className="px-5 py-2.5 bg-[#080B11]/90 border-b border-[#1E2638] flex items-center gap-2 text-xs text-slate-300">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="text-[11px] leading-tight">
              <strong>Supported:</strong> English, Hindi, French, Spanish, German, Japanese, Chinese, Arabic, Portuguese, Italian, Russian, and 50+ Web Speech locales.
            </span>
          </div>

          {/* Controls Bar: Search & Region Filter */}
          <div className="p-4 space-y-3 shrink-0 border-b border-[#1E2638]">
            {/* Search input */}
            <div className="relative flex items-center">
              <Search className="w-4 h-4 absolute left-3 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search language or locale (e.g. Hindi, Spanish, ja-JP)..."
                className="w-full bg-[#080B11] border border-[#1E2638] focus:border-cyan-500/60 focus:ring-1 focus:ring-cyan-500/40 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 p-1 text-slate-400 hover:text-white text-xs"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Region pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-[11px]">
              {regions.map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setSelectedRegion(reg)}
                  className={`px-2.5 py-1 rounded-lg font-medium shrink-0 transition-colors touch-manipulation ${
                    selectedRegion === reg
                      ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                      : "bg-[#080B11] text-slate-400 hover:text-slate-200 border border-[#1E2638]"
                  }`}
                >
                  {reg}
                </button>
              ))}
            </div>
          </div>

          {/* Language Grid */}
          <div className="flex-1 overflow-y-auto p-4 max-h-64 sm:max-h-72 scrollbar-thin">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filteredLanguages.map((lang) => {
                const isSelected =
                  lang.code.toLowerCase() === selectedLanguage.toLowerCase();
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => handlePickLanguage(lang.code, lang.name)}
                    className={`flex items-center justify-between p-2.5 rounded-2xl border text-left transition-all cursor-pointer touch-manipulation ${
                      isSelected
                        ? "bg-cyan-500/15 border-cyan-500/50 text-white shadow-md shadow-cyan-500/10"
                        : "bg-[#080B11]/70 hover:bg-[#080B11] border-[#1E2638] text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-lg leading-none shrink-0">
                        {lang.flag}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold truncate">
                            {lang.name}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 px-1 py-0.2 rounded bg-slate-800/80">
                            {lang.code}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 block truncate">
                          {lang.nativeName}
                        </span>
                      </div>
                    </div>

                    {isSelected && (
                      <div className="w-5 h-5 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center shrink-0 ml-1">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                    )}
                  </button>
                );
              })}

              {filteredLanguages.length === 0 && (
                <div className="col-span-full py-8 text-center text-slate-400 space-y-1">
                  <p className="text-xs">No matching language found for "{searchQuery}"</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedRegion("All");
                    }}
                    className="text-xs text-cyan-400 hover:underline font-semibold"
                  >
                    Reset language filters
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Submission Mode Toggle & Info Footer */}
          <div className="px-5 py-3.5 bg-[#080B11]/95 border-t border-[#1E2638] space-y-2.5 shrink-0">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-slate-800 flex items-center justify-center text-slate-300">
                  {autoSubmit ? <Send className="w-3.5 h-3.5 text-cyan-400" /> : <Edit3 className="w-3.5 h-3.5 text-amber-400" />}
                </div>
                <div>
                  <span className="text-xs font-bold text-white block">
                    {autoSubmit ? "Auto-Submit on Pause" : "Direct Box Insertion (Editable)"}
                  </span>
                  <span className="text-[10px] text-slate-400 block">
                    {autoSubmit
                      ? "Automatically sends message when speech ends"
                      : "Transcribes text directly into prompt box for editing"}
                  </span>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSubmit}
                  onChange={handleToggleSubmitMode}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#06B6D4]"></div>
              </label>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-800/60">
              <span className="flex items-center gap-1">
                <Info className="w-3 h-3 text-cyan-400" />
                <span>Default: Direct prompt insertion without floating preview</span>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1 rounded-lg bg-[#06B6D4] hover:bg-[#0891B2] text-slate-950 font-bold text-xs transition-colors touch-manipulation"
              >
                Done
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
