import React, { useState, useEffect } from "react";
import {
  Key,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  Check,
  Eye,
  EyeOff,
  Sparkles,
  Zap,
  RotateCcw,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { showSuccess, showError } from "@/utils/toast";
import {
  testApiKey,
  saveStoredApiKeys,
  getStoredApiKeys,
  ApiKeys,
  AI_PROVIDERS,
  validateKeyFormat,
  saveStoredSelectedProvider,
} from "@/utils/apiKeyStore";
import { saveUserApiKeysToFirestore } from "@/lib/firebase";
import { getStoredUser } from "@/utils/userStore";

export interface FallbackApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  provider?: string;
  failedPromptText?: string;
  onKeySavedAndRetry?: (savedKey: string, provider: string) => void;
  userId?: string;
  userEmail?: string;
}

export const FallbackApiKeyModal: React.FC<FallbackApiKeyModalProps> = ({
  isOpen,
  onClose,
  provider = "gemini",
  failedPromptText,
  onKeySavedAndRetry,
  userId,
  userEmail,
}) => {
  const [activeProvider, setActiveProvider] = useState<keyof ApiKeys>(
    (provider as keyof ApiKeys) || "gemini"
  );
  const [apiKey, setApiKey] = useState<string>("");
  const [showKey, setShowKey] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [testStatus, setTestStatus] = useState<"idle" | "valid" | "invalid">("idle");
  const [statusMessage, setStatusMessage] = useState<string>("");

  useEffect(() => {
    if (isOpen) {
      const currentProvider = (provider as keyof ApiKeys) || "gemini";
      setActiveProvider(currentProvider);
      const existingKeys = getStoredApiKeys(userEmail);
      const curKey = existingKeys[currentProvider] || "";
      setApiKey(curKey);
      setTestStatus("idle");
      setStatusMessage("");
    }
  }, [isOpen, provider, userEmail]);

  if (!isOpen) return null;

  const currentMeta =
    AI_PROVIDERS.find((p) => p.id === activeProvider) || AI_PROVIDERS[0];

  const handleTestKey = async () => {
    const cleanKey = apiKey.trim();
    if (!cleanKey) {
      showError("Please enter an API key to verify.");
      return;
    }

    setIsVerifying(true);
    setTestStatus("idle");
    setStatusMessage("");

    try {
      const res = await testApiKey(activeProvider, cleanKey);
      if (res.valid) {
        setTestStatus("valid");
        setStatusMessage(res.message || "Key verified and active!");
        showSuccess(`Key authenticated with ${currentMeta.name}!`);
      } else {
        setTestStatus("invalid");
        setStatusMessage(res.message || "API key refused by provider.");
        showError(res.message || "Invalid API key.");
      }
    } catch (err: any) {
      setTestStatus("invalid");
      setStatusMessage(err?.message || "Failed to verify key.");
      showError(err?.message || "Verification connection error.");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleSaveToAccount = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanKey = apiKey.trim();

    if (!cleanKey) {
      showError("Please enter your API key to continue.");
      return;
    }

    setIsSaving(true);

    try {
      // 1. Save to local storage cache & store
      saveStoredApiKeys({ [activeProvider]: cleanKey }, userEmail, {
        [activeProvider]: "Verified & Active",
      });
      saveStoredSelectedProvider(activeProvider);

      // 2. Persist to Firestore `/users/{userId}` if user is signed in
      const activeUser = getStoredUser();
      const effectiveUserId =
        userId || (activeUser && activeUser.authProvider !== "guest" ? activeUser.id : undefined);

      if (effectiveUserId) {
        await saveUserApiKeysToFirestore(
          effectiveUserId,
          { [activeProvider]: cleanKey },
          { [activeProvider]: "Verified & Active" }
        );
      }

      showSuccess(`API key saved to your account! Retrying your request...`);

      // 3. Immediately close modal and trigger prompt retry
      onClose();

      if (onKeySavedAndRetry) {
        onKeySavedAndRetry(cleanKey, activeProvider);
      }
    } catch (err: any) {
      console.error("[FallbackApiKeyModal] Save error:", err);
      showError("Failed to save API key to account. Retrying anyway...");
      onClose();
      if (onKeySavedAndRetry) {
        onKeySavedAndRetry(cleanKey, activeProvider);
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg bg-[#0e131f] border border-[#1e2638] text-slate-100 p-0 overflow-hidden rounded-3xl shadow-2xl">
        {/* Header with warning accent */}
        <div className="bg-gradient-to-r from-cyan-500/15 via-indigo-500/10 to-transparent p-6 pb-4 border-b border-[#1e2638]">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-2xl bg-cyan-500/20 border border-cyan-500/30 text-cyan-400 shrink-0">
              <Key className="w-5 h-5" />
            </div>
            <div className="space-y-1 pr-4">
              <div className="flex items-center gap-2">
                <DialogTitle className="text-base font-bold text-slate-100">
                  Select & Enter Your API Key (BYOK)
                </DialogTitle>
                <Badge
                  variant="outline"
                  className="bg-cyan-500/15 text-cyan-300 border-cyan-500/30 text-[10px] py-0 px-2 font-medium"
                >
                  Custom Key Required
                </Badge>
              </div>
              <DialogDescription className="text-xs text-slate-300 leading-relaxed">
                Connect your personal API key from any major AI provider to execute prompts with zero rate limits.
              </DialogDescription>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5">
          {/* Provider Selection Grid */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Select AI Provider ({AI_PROVIDERS.length} Supported)
              </label>
              <span className="text-[11px] text-cyan-400 font-mono">
                {currentMeta.brand}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {AI_PROVIDERS.map((info) => {
                const isSelected = activeProvider === info.id;
                return (
                  <button
                    key={info.id}
                    type="button"
                    onClick={() => {
                      setActiveProvider(info.id);
                      const currentKeys = getStoredApiKeys(userEmail);
                      setApiKey(currentKeys[info.id] || "");
                      setTestStatus("idle");
                      setStatusMessage("");
                    }}
                    className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border text-xs font-semibold transition-all cursor-pointer ${
                      isSelected
                        ? "bg-cyan-500/20 border-cyan-500 text-white shadow-sm shadow-cyan-500/20"
                        : "bg-[#141b29] border-[#1e2638] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                    }`}
                  >
                    <span className="truncate w-full text-center">{info.name.split(" ")[0]}</span>
                    <span className="text-[9px] font-normal text-slate-400 mt-0.5 truncate w-full text-center">
                      {info.id.toUpperCase()}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Key Input Section */}
          <form onSubmit={handleSaveToAccount} className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300">
                  {currentMeta.name} API Key:
                </label>
                <span className="text-[10px] text-slate-400">{currentMeta.keyFormat}</span>
              </div>

              <div className="relative">
                <Input
                  type={showKey ? "text" : "password"}
                  placeholder={currentMeta.placeholder}
                  value={apiKey}
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    if (testStatus !== "idle") setTestStatus("idle");
                  }}
                  className="bg-[#141b29] border-[#1e2638] focus:border-cyan-500 text-slate-100 placeholder:text-slate-600 text-xs rounded-xl h-11 pr-20 font-mono"
                  autoFocus
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowKey(!showKey)}
                    className="p-1.5 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-slate-800 transition cursor-pointer"
                    title={showKey ? "Hide key" : "Show key"}
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Status Message */}
              {testStatus !== "idle" && (
                <div
                  className={`p-2.5 rounded-xl text-xs flex items-center gap-2 ${
                    testStatus === "valid"
                      ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400"
                      : "bg-rose-500/10 border border-rose-500/20 text-rose-400"
                  }`}
                >
                  {testStatus === "valid" ? (
                    <Check className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{statusMessage}</span>
                </div>
              )}

              {/* Direct Dashboard Link */}
              <div className="flex items-center justify-between text-[11px] pt-1">
                <a
                  href={currentMeta.docUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-cyan-400 hover:text-cyan-300 hover:underline flex items-center gap-1"
                >
                  <span>Open {currentMeta.brand}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <span className="text-[10px] text-slate-500 font-mono truncate max-w-[200px]">
                  {currentMeta.baseUrl}
                </span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#1e2638]">
              <Button
                type="button"
                variant="ghost"
                onClick={onClose}
                className="text-slate-400 hover:text-slate-200 text-xs rounded-xl h-10 px-4 cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={handleTestKey}
                disabled={isVerifying || !apiKey.trim()}
                className="border-[#1e2638] bg-[#141b29] hover:bg-[#1e2638] text-slate-200 text-xs rounded-xl h-10 px-4 cursor-pointer"
              >
                {isVerifying ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    Testing...
                  </>
                ) : (
                  "Test Connection"
                )}
              </Button>
              <Button
                type="submit"
                disabled={isSaving || !apiKey.trim()}
                className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-xl h-10 px-5 cursor-pointer shadow-lg shadow-cyan-500/20"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save & Continue"
                )}
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
};
