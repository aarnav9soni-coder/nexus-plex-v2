import React, { useState, useEffect } from "react";
import {
  Key,
  X,
  ExternalLink,
  ShieldCheck,
  Check,
  Eye,
  EyeOff,
  Trash2,
  Sparkles,
  AlertCircle,
  Loader2,
  Globe,
  Mic,
  Send,
  Edit3,
  Languages,
  User,
  Palette,
  Cpu,
  Zap,
  Server,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { showSuccess, showError } from "@/utils/toast";
import {
  getStoredApiKeys,
  saveStoredApiKeys,
  clearStoredApiKeys,
  testApiKey,
  getStoredKeyStatuses,
  ApiKeys,
  KeyStatusMap,
  AI_PROVIDERS,
  ProviderMeta,
  getStoredSelectedProvider,
  saveStoredSelectedProvider,
} from "@/utils/apiKeyStore";
import { saveUserApiKeysToFirestore, saveUserProfileToFirestore } from "@/lib/firebase";
import {
  getStoredUser,
  saveUser,
  getStoredUserName,
  NEXUS_USER_NAME_KEY,
} from "@/utils/userStore";
import { validateAndSanitizeDisplayName } from "@/utils/profanityFilter";
import {
  SUPPORTED_SPEECH_LANGUAGES,
  getInitialSpeechLanguage,
  saveSpeechLanguage,
  getStoredAutoSubmit,
  saveAutoSubmit,
} from "@/utils/speechLanguages";
import { ThemeSelector } from "@/components/ThemeSelector";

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
  const [preferredName, setPreferredName] = useState<string>("");
  const [nameError, setNameError] = useState<string>("");
  const [isNameSaving, setIsNameSaving] = useState<boolean>(false);

  const [keys, setKeys] = useState<ApiKeys>({
    gemini: "",
    openai: "",
    anthropic: "",
    xai: "",
    groq: "",
    mistral: "",
    deepseek: "",
    openrouter: "",
  });

  const [statuses, setStatuses] = useState<KeyStatusMap>({
    gemini: "",
    openai: "",
    anthropic: "",
    xai: "",
    groq: "",
    mistral: "",
    deepseek: "",
    openrouter: "",
  });

  const [selectedProviderId, setSelectedProviderId] = useState<string>("gemini");
  const [testingMap, setTestingMap] = useState<Record<string, boolean>>({});
  const [showKeyMap, setShowKeyMap] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<"keys" | "profile" | "voice" | "theme" | "about">("keys");
  const [speechLang, setSpeechLang] = useState<string>(getInitialSpeechLanguage);
  const [autoSubmit, setAutoSubmit] = useState<boolean>(getStoredAutoSubmit);

  useEffect(() => {
    if (isOpen) {
      setKeys(getStoredApiKeys(userEmail));
      setStatuses(getStoredKeyStatuses(userEmail));
      setSelectedProviderId(getStoredSelectedProvider());
      const currentName = getStoredUserName() || "";
      setPreferredName(currentName);
      setNameError("");
    }
  }, [isOpen, userEmail]);

  if (!isOpen) return null;

  const handleSavePreferredName = async () => {
    setNameError("");
    const validation = validateAndSanitizeDisplayName(preferredName);
    if (!validation.isValid) {
      setNameError(validation.errorMessage || "Please enter a valid display name.");
      showError(validation.errorMessage || "Please enter a valid display name.");
      return;
    }

    const clean = validation.sanitizedName;
    setIsNameSaving(true);
    try {
      localStorage.setItem(NEXUS_USER_NAME_KEY, clean);
      const activeUser = getStoredUser();
      if (activeUser) {
        activeUser.name = clean;
        saveUser(activeUser);
        await saveUserProfileToFirestore(activeUser);
      }
      setPreferredName(clean);
      showSuccess(`Preferred name updated to "${clean}"`);
    } catch (err: any) {
      console.warn("Failed to persist name:", err);
      showSuccess(`Preferred name saved locally as "${clean}"`);
    } finally {
      setIsNameSaving(false);
    }
  };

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
        showSuccess(`Verified & Active: ${provider.toUpperCase()} Key Connected & Synced`);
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
    saveStoredSelectedProvider(selectedProviderId);
    const activeUser = getStoredUser();
    const effectiveUserId = userId || (activeUser?.authProvider !== "guest" ? activeUser?.id : undefined);
    if (effectiveUserId) {
      saveUserApiKeysToFirestore(effectiveUserId, keys, statuses);
    }
    showSuccess("API Keys saved securely to your account profile");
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
          mistral: "",
          deepseek: "",
          openrouter: "",
        });
      }
      setKeys({
        gemini: "",
        openai: "",
        anthropic: "",
        xai: "",
        groq: "",
        mistral: "",
        deepseek: "",
        openrouter: "",
      });
      setStatuses({
        gemini: "",
        openai: "",
        anthropic: "",
        xai: "",
        groq: "",
        mistral: "",
        deepseek: "",
        openrouter: "",
      });
      showSuccess("All API keys removed from user account");
    }
  };

  const toggleVisibility = (provider: string) => {
    setShowKeyMap((prev) => ({ ...prev, [provider]: !prev[provider] }));
  };

  const selectedMeta = AI_PROVIDERS.find((p) => p.id === selectedProviderId) || AI_PROVIDERS[0];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-200">
      {/* Click outside backdrop */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Modal Container */}
      <div
        className="relative z-10 w-[96vw] max-w-xl md:max-w-2xl mx-auto bg-[#0e131f] border border-[#1e2638] rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden max-h-[90vh] animate-in zoom-in-95 duration-200"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between p-3.5 sm:p-4 border-b border-[#1e2638] bg-[#090d16]/80 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-600 flex items-center justify-center shadow-md shadow-cyan-500/20 shrink-0">
              <Key className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-sm sm:text-base text-white tracking-wide truncate">
                Universal Key Manager & Settings
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Bring Your Own Key (BYOK) for xAI, Groq, Gemini, OpenAI, Claude, Mistral & DeepSeek
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-[#1e2638] transition-colors touch-manipulation shrink-0 cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Navigation Tabs */}
        <div className="flex items-center gap-1.5 px-3 sm:px-4 py-2 border-b border-[#1e2638] bg-[#0b0f19] text-xs font-semibold shrink-0 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveTab("keys")}
            className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 shrink-0 touch-manipulation cursor-pointer ${
              activeTab === "keys"
                ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 font-bold"
                : "text-slate-400 hover:text-white hover:bg-[#141b29]"
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            <span>AI Providers (BYOK)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 shrink-0 touch-manipulation cursor-pointer ${
              activeTab === "profile"
                ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 font-bold"
                : "text-slate-400 hover:text-white hover:bg-[#141b29]"
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Profile & Name</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("voice")}
            className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 shrink-0 touch-manipulation cursor-pointer ${
              activeTab === "voice"
                ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold"
                : "text-slate-400 hover:text-white hover:bg-[#141b29]"
            }`}
          >
            <Languages className="w-3.5 h-3.5" />
            <span>Voice & Languages</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("theme")}
            className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 shrink-0 touch-manipulation cursor-pointer ${
              activeTab === "theme"
                ? "bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 font-bold"
                : "text-slate-400 hover:text-white hover:bg-[#141b29]"
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Theme</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("about")}
            className={`px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 shrink-0 touch-manipulation cursor-pointer ${
              activeTab === "about"
                ? "bg-purple-500/20 text-purple-400 border border-purple-500/30 font-bold"
                : "text-slate-400 hover:text-white hover:bg-[#141b29]"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Security</span>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4 scrollbar-thin">
          {activeTab === "keys" ? (
            <div className="space-y-4">
              {/* Primary Active Provider Selection Card */}
              <div className="p-4 rounded-2xl bg-[#090d16] border border-[#1e2638] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span className="font-bold text-xs sm:text-sm text-white">
                      Preferred Primary Provider
                    </span>
                  </div>
                  <span className="px-2 py-0.5 text-[10px] rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-mono">
                    Active: {selectedMeta.name}
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Select which AI model provider to use for workspace completions, code generation, and prompt reasoning.
                </p>

                {/* Provider Selector Chips */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {AI_PROVIDERS.map((p) => {
                    const isSelected = selectedProviderId === p.id;
                    const hasKey = Boolean(keys[p.id]);
                    const isVerified = statuses[p.id] === "Verified & Active";

                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setSelectedProviderId(p.id);
                          saveStoredSelectedProvider(p.id);
                        }}
                        className={`flex flex-col items-start p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? "bg-cyan-500/15 border-cyan-500/60 shadow-sm shadow-cyan-500/10"
                            : "bg-[#111726] border-[#1e2638] hover:border-slate-700"
                        }`}
                      >
                        <div className="flex items-center justify-between w-full mb-1">
                          <span className={`font-semibold text-xs truncate ${isSelected ? "text-white" : "text-slate-300"}`}>
                            {p.name.split(" ")[0]}
                          </span>
                          {isVerified ? (
                            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400" />
                          ) : hasKey ? (
                            <span className="w-2 h-2 rounded-full bg-amber-400" />
                          ) : null}
                        </div>
                        <span className="text-[10px] text-slate-400 truncate w-full">
                          {p.brand}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Provider Key Entries */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                  <span className="font-semibold uppercase tracking-wider text-[11px] text-slate-300">
                    Provider API Credentials
                  </span>
                  <span className="text-[10px] text-slate-500">
                    Account-isolated & Firestore synced
                  </span>
                </div>

                {AI_PROVIDERS.map((p) => {
                  const hasValue = Boolean(keys[p.id]);
                  const isVisible = Boolean(showKeyMap[p.id]);
                  const isTesting = Boolean(testingMap[p.id]);
                  const status = statuses[p.id] || (hasValue ? "Connected - Active" : "");

                  return (
                    <div
                      key={p.id}
                      className={`p-3.5 sm:p-4 rounded-2xl border transition-all ${
                        selectedProviderId === p.id
                          ? "bg-[#0b101c] border-cyan-500/40 shadow-md shadow-cyan-500/5"
                          : "bg-[#090d16] border-[#1e2638] hover:border-[#27324a]"
                      }`}
                    >
                      {/* Provider Row Header */}
                      <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-xs sm:text-sm text-white">
                            {p.name}
                          </span>
                          <span className={`px-2 py-0.5 text-[10px] rounded-full border font-mono ${p.badgeBg}`}>
                            {p.id.toUpperCase()}
                          </span>

                          {status === "Verified & Active" || status === "Connected - Active" ? (
                            <span className="px-2 py-0.5 text-[10px] rounded-full bg-emerald-500/10 text-emerald-400 font-mono font-medium border border-emerald-500/30 flex items-center gap-1">
                              <Check className="w-2.5 h-2.5" /> Verified
                            </span>
                          ) : status === "Saved (Unverified)" ? (
                            <span className="px-2 py-0.5 text-[10px] rounded-full bg-amber-500/10 text-amber-300 font-mono font-medium border border-amber-500/30 flex items-center gap-1">
                              <AlertCircle className="w-2.5 h-2.5" /> Saved
                            </span>
                          ) : status === "Refused Connection" ? (
                            <span className="px-2 py-0.5 text-[10px] rounded-full bg-rose-500/10 text-rose-400 font-mono font-medium border border-rose-500/30 flex items-center gap-1">
                              <AlertCircle className="w-2.5 h-2.5" /> Refused
                            </span>
                          ) : null}
                        </div>

                        <a
                          href={p.docUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-cyan-400 hover:text-cyan-300 hover:underline flex items-center gap-1 shrink-0"
                        >
                          <span>Get API Key</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>

                      <p className="text-[11px] text-slate-400 leading-relaxed mb-2.5">
                        {p.description}
                      </p>

                      {/* Base URL & Format info */}
                      <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono mb-2">
                        <span className="truncate">Base: {p.baseUrl}</span>
                        <span className="truncate">{p.keyFormat}</span>
                      </div>

                      {/* Input & Test Button */}
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <div className="relative flex-1 flex items-center min-w-0">
                          <input
                            type={isVisible ? "text" : "password"}
                            value={keys[p.id]}
                            onChange={(e) => handleKeyChange(p.id, e.target.value)}
                            placeholder={p.placeholder}
                            className="w-full bg-[#111726] border border-[#1e2638] focus:border-cyan-500 rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-600 pr-9 font-mono focus:outline-none transition-colors"
                          />
                          <button
                            type="button"
                            onClick={() => toggleVisibility(p.id)}
                            className="absolute right-2.5 text-slate-400 hover:text-white p-1 cursor-pointer"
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
                          disabled={isTesting || !keys[p.id]}
                          onClick={() => handleTestAndSaveKey(p.id)}
                          className="bg-[#1e2638] hover:bg-[#28334b] text-cyan-400 border border-cyan-500/30 text-xs px-3.5 py-2 font-semibold shrink-0 cursor-pointer rounded-xl h-9"
                        >
                          {isTesting ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                              Testing...
                            </>
                          ) : (
                            "Test & Save"
                          )}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : activeTab === "profile" ? (
            <div className="space-y-4">
              {/* Preferred Name Card */}
              <div className="p-4 rounded-2xl bg-[#090d16] border border-[#1e2638] space-y-3">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span className="font-bold text-xs sm:text-sm text-white">
                    Preferred Display Name
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                  Customize what the AI assistant calls you in workspace dialogues and briefings.
                </p>

                <div className="space-y-2 pt-1">
                  <label className="text-[11px] font-semibold text-slate-300 block">
                    What should the AI call you?
                  </label>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      type="text"
                      value={preferredName}
                      onChange={(e) => {
                        setPreferredName(e.target.value);
                        if (nameError) setNameError("");
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleSavePreferredName();
                        }
                      }}
                      placeholder="e.g. Alex, Sarah, Dev"
                      maxLength={32}
                      className="flex-1 bg-[#111726] border border-[#1e2638] focus:border-cyan-400 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 font-medium focus:outline-none transition-colors"
                    />
                    <Button
                      type="button"
                      disabled={isNameSaving || !preferredName.trim()}
                      onClick={handleSavePreferredName}
                      className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs px-4 py-2.5 rounded-xl shrink-0 cursor-pointer transition-all"
                    >
                      {isNameSaving ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        "Update Name"
                      )}
                    </Button>
                  </div>

                  {nameError && (
                    <div className="flex items-center gap-1.5 text-rose-400 text-xs pt-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{nameError}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Account Status Card */}
              <div className="p-4 rounded-2xl bg-[#090d16] border border-[#1e2638] space-y-2.5 text-xs">
                <span className="font-bold text-white block">Active Profile Connection</span>
                <div className="flex items-center justify-between text-slate-400 text-[11px] py-1 border-b border-[#1e2638]">
                  <span>Connected Email:</span>
                  <span className="text-slate-200 font-mono">{userEmail || "Local Session"}</span>
                </div>
                <div className="flex items-center justify-between text-slate-400 text-[11px] py-1">
                  <span>Current AI Persona Name:</span>
                  <span className="text-cyan-400 font-medium">{getStoredUserName() || "Friend"}</span>
                </div>
              </div>
            </div>
          ) : activeTab === "voice" ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#090d16] border border-[#1e2638] space-y-2">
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
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Real-time prompt typing directly into the input bar, with support for over 50 global languages and dialects.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#090d16] border border-[#1e2638] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-xs text-white flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-cyan-400" />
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
                  className="w-full bg-[#111726] border border-[#1e2638] focus:border-cyan-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 outline-none transition-all cursor-pointer"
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

              <div className="p-4 rounded-2xl bg-[#090d16] border border-[#1e2638] flex items-center justify-between gap-3">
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
                        ? "Automatically submits message when speech pauses"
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
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
                </label>
              </div>
            </div>
          ) : activeTab === "theme" ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#090d16] border border-[#1e2638] flex items-center gap-2.5 text-xs text-slate-300">
                <Palette className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>Select your visual theme. Changes apply immediately across all modules.</span>
              </div>
              <ThemeSelector variant="full" />
            </div>
          ) : (
            <div className="space-y-3.5 text-xs text-slate-300 leading-relaxed">
              <div className="p-4 rounded-2xl bg-[#090d16] border border-[#1e2638] space-y-1.5">
                <h4 className="font-bold text-xs sm:text-sm text-white flex items-center gap-2 text-cyan-400">
                  <Sparkles className="w-4 h-4" />
                  <span>BYOK & Multi-Provider Architecture</span>
                </h4>
                <p className="text-[11px] text-slate-400">
                  Nexus Plex seamlessly dispatches queries to xAI (Grok), Groq Cloud, Google Gemini, OpenAI, Claude, Mistral, or DeepSeek based on your credentials.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#090d16] border border-[#1e2638] space-y-1.5">
                <h4 className="font-bold text-xs sm:text-sm text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Isolated & Secure Storage</span>
                </h4>
                <p className="text-[11px] text-slate-400">
                  Your custom API keys are saved in your account profile, kept confidential, and transmitted directly to the authorized LLM endpoints.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3.5 sm:p-4 border-t border-[#1e2638] bg-[#090d16] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
          <Button
            type="button"
            onClick={handleClearAll}
            className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-xs px-3 py-2 font-medium w-full sm:w-auto cursor-pointer rounded-xl h-10"
          >
            <Trash2 className="w-3.5 h-3.5 mr-1.5" />
            Clear All Keys
          </Button>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              type="button"
              onClick={onClose}
              className="bg-[#1e2638] hover:bg-[#28334b] text-slate-300 text-xs px-4 py-2 flex-1 sm:flex-none cursor-pointer rounded-xl h-10"
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs px-5 py-2 shadow-md shadow-cyan-500/20 flex-1 sm:flex-none cursor-pointer rounded-xl h-10"
            >
              Save Credentials
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
