import React, { useState, useEffect } from "react";
import {
  Settings,
  Key,
  Check,
  Eye,
  EyeOff,
  Trash2,
  ShieldCheck,
  Cpu,
  Sparkles,
  ExternalLink,
  Palette,
  Loader2,
  AlertCircle,
  X,
  Mic,
  Languages,
  Send,
  Edit3,
  Globe,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeSelector } from "@/components/ThemeSelector";
import {
  getStoredApiKeys,
  getStoredKeyStatuses,
  saveStoredApiKeys,
  clearStoredApiKeys,
  testApiKey,
  ApiKeys,
  KeyStatusMap,
} from "@/utils/apiKeyStore";
import {
  SUPPORTED_SPEECH_LANGUAGES,
  getInitialSpeechLanguage,
  saveSpeechLanguage,
  getStoredAutoSubmit,
  saveAutoSubmit,
  getLanguageInfo,
} from "@/utils/speechLanguages";
import { showSuccess, showError } from "@/utils/toast";
import { saveUserApiKeysToFirestore } from "@/lib/firebase";
import { getStoredUser } from "@/utils/userStore";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  brandName?: string;
  userEmail?: string;
  userId?: string;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  brandName = "Nexus Plex",
  userEmail,
  userId,
}) => {
  const [keys, setKeys] = useState<ApiKeys>({
    gemini: "",
    openai: "",
    anthropic: "",
    xai: "",
    groq: "",
    openrouter: "",
  });

  const [statuses, setStatuses] = useState<KeyStatusMap>({
    gemini: "",
    openai: "",
    anthropic: "",
    xai: "",
    groq: "",
    openrouter: "",
  });

  const [testingMap, setTestingMap] = useState<Record<string, boolean>>({});
  const [showKeyMap, setShowKeyMap] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<"keys" | "voice" | "theme" | "about">("keys");
  const [speechLang, setSpeechLang] = useState<string>(getInitialSpeechLanguage);
  const [autoSubmit, setAutoSubmit] = useState<boolean>(getStoredAutoSubmit);

  useEffect(() => {
    if (isOpen) {
      setKeys(getStoredApiKeys(userEmail));
      setStatuses(getStoredKeyStatuses(userEmail));
    }
  }, [isOpen, userEmail]);

  if (!isOpen) return null;

  const handleKeyChange = (provider: keyof ApiKeys, value: string) => {
    setKeys((prev) => ({ ...prev, [provider]: value.trim() }));
  };

  const handleTestAndSaveKey = async (provider: keyof ApiKeys) => {
    const rawVal = keys[provider]?.trim() || "";
    if (!rawVal) {
      showError("Please enter an API key before testing.");
      return;
    }

    setTestingMap((prev) => ({ ...prev, [provider]: true }));

    try {
      const res = await testApiKey(provider, rawVal);
      const activeUser = getStoredUser();
      const effectiveUserId = userId || (activeUser?.authProvider !== "guest" ? activeUser?.id : undefined);

      if (res.status === "Verified & Active") {
        saveStoredApiKeys({ [provider]: rawVal }, userEmail, {
          [provider]: "Verified & Active",
        });
        setStatuses((prev) => ({ ...prev, [provider]: "Verified & Active" }));
        if (effectiveUserId) {
          saveUserApiKeysToFirestore(
            effectiveUserId,
            { [provider]: rawVal },
            { [provider]: "Verified & Active" }
          );
        }
        showSuccess(`Verified & Active: ${provider.toUpperCase()} Key Connected & Synced to Firestore`);
      } else if (res.status === "Saved (Unverified)") {
        saveStoredApiKeys({ [provider]: rawVal }, userEmail, {
          [provider]: "Saved (Unverified)",
        });
        setStatuses((prev) => ({ ...prev, [provider]: "Saved (Unverified)" }));
        if (effectiveUserId) {
          saveUserApiKeysToFirestore(
            effectiveUserId,
            { [provider]: rawVal },
            { [provider]: "Saved (Unverified)" }
          );
        }
        showSuccess(`Saved & Synced to Profile`);
      } else {
        saveStoredApiKeys({ [provider]: rawVal }, userEmail, {
          [provider]: "Refused Connection",
        });
        setStatuses((prev) => ({ ...prev, [provider]: "Refused Connection" }));
        showError(res.message || "Invalid API Key or Provider Refused Connection");
      }
    } catch (err: any) {
      showError(err.message || "Invalid API Key or Provider Refused Connection");
    } finally {
      setTestingMap((prev) => ({ ...prev, [provider]: false }));
    }
  };

  const handleSave = () => {
    saveStoredApiKeys(keys, userEmail, statuses);
    const activeUser = getStoredUser();
    const effectiveUserId = userId || (activeUser?.authProvider !== "guest" ? activeUser?.id : undefined);
    if (effectiveUserId) {
      saveUserApiKeysToFirestore(effectiveUserId, keys, statuses);
    }
    showSuccess("API Keys saved securely to your isolated account profile");
    onClose();
  };

  const handleClearAll = () => {
    if (confirm("Are you sure you want to clear all stored API keys for this account?")) {
      clearStoredApiKeys(userEmail);
      const activeUser = getStoredUser();
      const effectiveUserId = userId || (activeUser?.authProvider !== "guest" ? activeUser?.id : undefined);
      if (effectiveUserId) {
        saveUserApiKeysToFirestore(effectiveUserId, {
          gemini: "",
          openai: "",
          anthropic: "",
          xai: "",
          groq: "",
          openrouter: "",
        });
      }
      setKeys({
        gemini: "",
        openai: "",
        anthropic: "",
        xai: "",
        groq: "",
        openrouter: "",
      });
      setStatuses({
        gemini: "",
        openai: "",
        anthropic: "",
        xai: "",
        groq: "",
        openrouter: "",
      });
      showSuccess("All API keys removed from user account");
    }
  };

  const toggleVisibility = (provider: string) => {
    setShowKeyMap((prev) => ({ ...prev, [provider]: !prev[provider] }));
  };

  const providers: Array<{
    id: keyof ApiKeys;
    name: string;
    description: string;
    docUrl: string;
    placeholder: string;
    accent: string;
  }> = [
    {
      id: "gemini",
      name: "Google Gemini API Key",
      description: "Unlocks Gemini 3.5 Flash, 3.1 Pro & Flash Lite multimodal models.",
      docUrl: "https://aistudio.google.com/app/apikey",
      placeholder: "AIzaSy...",
      accent: "text-[#06B6D4] border-[#06B6D4]/30",
    },
    {
      id: "groq",
      name: "Groq API Key",
      description: "Unlocks ultra-fast LPU inference for Llama 3.3 70B & Mixtral 8x7B.",
      docUrl: "https://console.groq.com/keys",
      placeholder: "gsk_...",
      accent: "text-orange-400 border-orange-500/30",
    },
    {
      id: "openrouter",
      name: "OpenRouter API Key",
      description: "Provides unified access to 100+ open-source LLMs & DeepSeek R1.",
      docUrl: "https://openrouter.ai/keys",
      placeholder: "sk-or-v1-...",
      accent: "text-[#8B5CF6] border-[#8B5CF6]/30",
    },
    {
      id: "openai",
      name: "OpenAI API Key",
      description: "Unlocks GPT-4o, GPT-4o-mini & reasoning models.",
      docUrl: "https://platform.openai.com/api-keys",
      placeholder: "sk-proj-...",
      accent: "text-emerald-400 border-emerald-500/30",
    },
    {
      id: "anthropic",
      name: "Anthropic Claude API Key",
      description: "Unlocks Claude 3.5 Sonnet & Claude 3 Opus reasoning models.",
      docUrl: "https://console.anthropic.com/settings/keys",
      placeholder: "sk-ant-...",
      accent: "text-amber-400 border-amber-500/30",
    },
    {
      id: "xai",
      name: "xAI Grok API Key",
      description: "Unlocks Grok 3 and real-time knowledge models.",
      docUrl: "https://console.x.ai",
      placeholder: "xai-...",
      accent: "text-sky-400 border-sky-500/30",
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
      {/* Click outside backdrop */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Re-architected Modal Box: w-full max-w-md md:max-w-xl mx-auto max-h-[85vh] */}
      <div
        className="relative z-10 w-[94vw] max-w-md md:max-w-xl mx-auto bg-[#111622] border border-[#1E2638] rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden max-h-[85vh] animate-in zoom-in-95 duration-200"
        style={{
          backgroundColor: "var(--app-panel, #111622)",
          borderColor: "var(--app-border, #1E2638)",
          color: "var(--app-text, #E2E8F0)",
        }}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between p-3.5 sm:p-4 border-b border-[#1E2638] bg-[#080B11]/70 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-[#06B6D4] to-[#8B5CF6] flex items-center justify-center shadow-md shadow-[#06B6D4]/20 shrink-0">
              <Key className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-sm sm:text-base text-white tracking-wide truncate">
                Universal Key Manager (BYOK)
              </h2>
              <p className="text-[11px] text-[#E2E8F0]/60 truncate">
                Custom API keys & environment settings
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#E2E8F0]/60 hover:text-white hover:bg-[#1E2638] transition-colors touch-manipulation shrink-0"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Navigation Tabs (Horizontal scrollable with touch-manipulation) */}
        <div className="flex items-center gap-1.5 px-3 sm:px-4 py-2 border-b border-[#1E2638] bg-[#0A0D14]/80 text-xs font-semibold shrink-0 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveTab("keys")}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shrink-0 touch-manipulation ${
              activeTab === "keys"
                ? "bg-[#1E2638] text-[#06B6D4] border border-[#06B6D4]/30"
                : "text-[#E2E8F0]/60 hover:text-white"
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>API Credentials</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("voice")}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shrink-0 touch-manipulation ${
              activeTab === "voice"
                ? "bg-[#1E2638] text-emerald-400 border border-emerald-500/30"
                : "text-[#E2E8F0]/60 hover:text-white"
            }`}
          >
            <Languages className="w-3.5 h-3.5" />
            <span>Voice & Languages</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("theme")}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shrink-0 touch-manipulation ${
              activeTab === "theme"
                ? "bg-[#1E2638] text-[#06B6D4] border border-[#06B6D4]/30"
                : "text-[#E2E8F0]/60 hover:text-white"
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Theme & Colors</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("about")}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 shrink-0 touch-manipulation ${
              activeTab === "about"
                ? "bg-[#1E2638] text-[#8B5CF6] border border-[#8B5CF6]/30"
                : "text-[#E2E8F0]/60 hover:text-white"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Security</span>
          </button>
        </div>

        {/* Modal Scrollable Body: max-h-[85vh] overflow-y-auto */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5 scrollbar-thin">
          {activeTab === "keys" ? (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#080B11]/90 border border-[#1E2638] flex items-center gap-2.5 text-xs text-[#E2E8F0]/80">
                <Sparkles className="w-4 h-4 text-[#06B6D4] shrink-0" />
                <span className="leading-relaxed">
                  Keys are stored safely in your browser. Default mode includes automatic zero-setup platform failover.
                </span>
              </div>

              {providers.map((p) => {
                const hasValue = Boolean(keys[p.id]);
                const isVisible = Boolean(showKeyMap[p.id]);
                const isTesting = Boolean(testingMap[p.id]);
                const status = statuses[p.id] || (hasValue ? "Connected - Active" : "");

                return (
                  <div
                    key={p.id}
                    className="p-3 sm:p-3.5 rounded-xl bg-[#080B11]/80 border border-[#1E2638] space-y-2 hover:border-[#1E2638]/80 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-xs sm:text-sm text-white">
                          {p.name}
                        </span>
                        {status === "Verified & Active" || status === "Connected - Active" ? (
                          <span className="px-2 py-0.5 text-[10px] rounded-full bg-emerald-500/20 text-emerald-400 font-mono font-medium border border-emerald-500/30 flex items-center gap-1">
                            <Check className="w-2.5 h-2.5" /> Active
                          </span>
                        ) : status === "Saved (Unverified)" ? (
                          <span className="px-2 py-0.5 text-[10px] rounded-full bg-amber-500/20 text-amber-300 font-mono font-medium border border-amber-500/30 flex items-center gap-1">
                            <AlertCircle className="w-2.5 h-2.5" /> Saved
                          </span>
                        ) : status === "Refused Connection" ? (
                          <span className="px-2 py-0.5 text-[10px] rounded-full bg-rose-500/20 text-rose-400 font-mono font-medium border border-rose-500/30 flex items-center gap-1">
                            <AlertCircle className="w-2.5 h-2.5" /> Refused
                          </span>
                        ) : hasValue ? (
                          <span className="px-2 py-0.5 text-[10px] rounded-full bg-emerald-500/20 text-emerald-400 font-mono font-medium border border-emerald-500/30 flex items-center gap-1">
                            <Check className="w-2.5 h-2.5" /> Active
                          </span>
                        ) : null}
                      </div>

                      <a
                        href={p.docUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-[#06B6D4] hover:underline flex items-center gap-1 shrink-0"
                      >
                        <span>Get Key</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>

                    <p className="text-[11px] sm:text-xs text-[#E2E8F0]/60 leading-normal">
                      {p.description}
                    </p>

                    {/* Responsive Input & Button Row (wraps on small mobile) */}
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                      <div className="relative flex-1 flex items-center min-w-0">
                        <input
                          type={isVisible ? "text" : "password"}
                          value={keys[p.id]}
                          onChange={(e) => handleKeyChange(p.id, e.target.value)}
                          placeholder={p.placeholder}
                          className="w-full bg-[#111622] border border-[#1E2638] focus:border-[#06B6D4] rounded-lg px-3 py-2 text-xs text-[#E2E8F0] placeholder-[#E2E8F0]/30 pr-9 font-mono focus:outline-none transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => toggleVisibility(p.id)}
                          className="absolute right-2 text-[#E2E8F0]/50 hover:text-white p-1 touch-manipulation"
                          title={isVisible ? "Hide Key" : "Show Key"}
                        >
                          {isVisible ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      <Button
                        type="button"
                        disabled={isTesting}
                        onClick={() => handleTestAndSaveKey(p.id)}
                        className="bg-[#1E2638] hover:bg-[#2A3650] text-[#06B6D4] border border-[#06B6D4]/30 text-xs px-3 py-2 font-semibold shrink-0 touch-manipulation"
                      >
                        {isTesting ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                            Testing...
                          </>
                        ) : (
                          "Save & Test"
                        )}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : activeTab === "voice" ? (
            <div className="space-y-3">
              {/* Voice Banner */}
              <div className="p-3.5 rounded-xl bg-[#080B11]/90 border border-[#1E2638] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Mic className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="font-bold text-xs sm:text-sm text-white">
                      Multilingual Speech Recognition
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-mono border border-emerald-500/30">
                    50+ Locales
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-[#E2E8F0]/70 leading-relaxed">
                  Direct prompt insertion types words into your prompt input box in real time, giving you 100% control to edit, format, or send manually.
                </p>
                <div className="pt-1 text-[11px] text-[#06B6D4] font-medium">
                  <strong>Supported:</strong> English, Hindi, French, Spanish, German, Japanese, Chinese, Arabic, Portuguese, Italian, Russian, and 50+ Web Speech locales.
                </div>
              </div>

              {/* Speech Target Language Selector */}
              <div className="p-3 sm:p-3.5 rounded-xl bg-[#080B11]/80 border border-[#1E2638] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs text-white flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#06B6D4]" />
                    <span>Target Recognition Language</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                    {speechLang}
                  </span>
                </div>

                <select
                  value={speechLang}
                  onChange={(e) => {
                    const code = e.target.value;
                    setSpeechLang(code);
                    saveSpeechLanguage(code);
                    showSuccess(`Default speech language set to ${code}`);
                  }}
                  className="w-full bg-[#0A0D14] border border-[#1E2638] focus:border-cyan-500/60 rounded-xl px-3 py-2.5 text-xs text-slate-100 outline-none transition-all cursor-pointer"
                >
                  <optgroup label="Popular Dialects">
                    {SUPPORTED_SPEECH_LANGUAGES.filter((l) => l.popular).map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.flag} {lang.name} ({lang.nativeName}) — {lang.code}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="All Global Locales">
                    {SUPPORTED_SPEECH_LANGUAGES.filter((l) => !l.popular).map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.flag} {lang.name} ({lang.nativeName}) — {lang.code}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              {/* Direct Insertion vs Auto Submit Toggle */}
              <div className="p-3 sm:p-3.5 rounded-xl bg-[#080B11]/80 border border-[#1E2638] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-slate-300 shrink-0">
                    {autoSubmit ? <Send className="w-3.5 h-3.5 text-cyan-400" /> : <Edit3 className="w-3.5 h-3.5 text-amber-400" />}
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-white block truncate">
                      {autoSubmit ? "Auto-Submit Mode" : "Direct Input Insertion (Editable)"}
                    </span>
                    <span className="text-[10px] text-slate-400 block truncate">
                      {autoSubmit
                        ? "Automatically submits message when silence is detected"
                        : "Appends speech into prompt box for manual review and editing"}
                    </span>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={autoSubmit}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setAutoSubmit(val);
                      saveAutoSubmit(val);
                      showSuccess(val ? "Auto-submit enabled" : "Direct input insertion enabled");
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#06B6D4]"></div>
                </label>
              </div>
            </div>
          ) : activeTab === "theme" ? (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#080B11]/90 border border-[#1E2638] flex items-center gap-2.5 text-xs text-[#E2E8F0]/80">
                <Palette className="w-4 h-4 text-[#06B6D4] shrink-0" />
                <span className="leading-relaxed">
                  Select your visual theme. Changes apply immediately across all modules.
                </span>
              </div>
              <ThemeSelector variant="full" />
            </div>
          ) : (
            <div className="space-y-3 text-xs text-[#E2E8F0]/80 leading-relaxed">
              <div className="p-3.5 rounded-xl bg-[#080B11]/90 border border-[#1E2638] space-y-1.5">
                <h4 className="font-bold text-xs sm:text-sm text-white flex items-center gap-2 text-[#06B6D4]">
                  <Sparkles className="w-4 h-4 text-[#06B6D4]" />
                  <span>How Nexus AI Works</span>
                </h4>
                <p className="text-[11px] sm:text-xs text-slate-300">
                  Nexus is an intelligent multi-modal workspace powered by synchronized multi-engine orchestration.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#080B11]/90 border border-[#1E2638] space-y-1.5">
                <h4 className="font-bold text-xs sm:text-sm text-white flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-[#06B6D4]" />
                  <span>Custom Assistant Persona</span>
                </h4>
                <p className="text-[11px] sm:text-xs text-slate-300">
                  <strong className="text-white">{brandName}</strong> is designed as your dedicated workspace assistant, tailored to manage project workflows, analyze code, and process multi-modal media seamlessly.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#080B11]/90 border border-[#1E2638] space-y-1.5">
                <h4 className="font-bold text-xs sm:text-sm text-white flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#8B5CF6]" />
                  <span>Multi-Engine Intelligence</span>
                </h4>
                <p className="text-[11px] sm:text-xs text-slate-300">
                  To deliver maximum speed and performance, Nexus connects to top-tier underlying AI engines—including Google Gemini and open-source models—depending on your selected mode.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-[#080B11]/90 border border-[#1E2638] space-y-1.5">
                <h4 className="font-bold text-xs sm:text-sm text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Privacy & Security</span>
                </h4>
                <p className="text-[11px] sm:text-xs text-slate-300">
                  Your prompts and interactions are processed securely through direct model APIs. Your private workspace configuration remains strictly your own.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls (Responsive stacking on small screens) */}
        <div className="p-3 sm:p-4 border-t border-[#1E2638] bg-[#080B11]/90 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
          <Button
            type="button"
            onClick={handleClearAll}
            className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-xs px-3 py-2 font-medium w-full sm:w-auto touch-manipulation"
          >
            <Trash2 className="w-3.5 h-3.5 mr-1.5" />
            Clear All Keys
          </Button>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              onClick={onClose}
              className="bg-[#1E2638] hover:bg-[#253046] text-[#E2E8F0] text-xs px-3 sm:px-4 py-2 flex-1 sm:flex-none touch-manipulation"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              className="bg-[#06B6D4] hover:bg-[#0891B2] text-slate-950 font-bold text-xs px-4 sm:px-5 py-2 shadow-md shadow-[#06B6D4]/20 flex-1 sm:flex-none touch-manipulation"
            >
              Save Credentials
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
