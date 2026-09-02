import React, { useState, useEffect } from "react";
import { Sparkles, Loader2, ArrowRight, AlertCircle, UserCheck, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserProfile, saveUser, NEXUS_USER_NAME_KEY } from "@/utils/userStore";
import { saveUserProfileToFirestore } from "@/lib/firebase";
import { validateAndSanitizeDisplayName } from "@/utils/profanityFilter";
import { showSuccess, showError } from "@/utils/toast";

interface DisplayNameModalProps {
  isOpen: boolean;
  user: UserProfile | null;
  onComplete: (updatedUser: UserProfile) => void;
  brandName?: string;
  pendingPromptText?: string;
}

export const DisplayNameModal: React.FC<DisplayNameModalProps> = ({
  isOpen,
  user,
  onComplete,
  brandName = "Nexus Plex",
  pendingPromptText = "",
}) => {
  const [displayName, setDisplayName] = useState<string>("");
  const [nameError, setNameError] = useState<string>("");
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen && user) {
      const initialName =
        user.name && user.name.trim() && user.name !== "Friend" && user.name !== "User"
          ? user.name.trim()
          : user.email
          ? user.email.split("@")[0]
          : "User";
      setDisplayName(initialName);
      setNameError("");
    }
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setNameError("");

    const fallbackAccountName = user?.name || user?.email?.split("@")[0] || "Creator";
    const validation = validateAndSanitizeDisplayName(displayName, fallbackAccountName);
    if (!validation.isValid) {
      setNameError(validation.errorMessage || "Please enter a appropriate name.");
      showError(validation.errorMessage || "Please enter a appropriate name.");
      return;
    }

    const sanitizedName = validation.sanitizedName;
    setIsSaving(true);

    try {
      localStorage.setItem(NEXUS_USER_NAME_KEY, sanitizedName);
      const updatedUser: UserProfile = {
        ...user,
        name: sanitizedName,
      };

      saveUser(updatedUser);

      try {
        await saveUserProfileToFirestore(updatedUser);
      } catch (firestoreErr) {
        console.warn("[Firestore] Could not sync display name:", firestoreErr);
      }

      showSuccess(`Welcome to ${brandName}, ${sanitizedName}!`);
      onComplete(updatedUser);
    } catch (err: any) {
      console.error("Error saving display name:", err);
      showError("Could not save display name. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
      <div className="bg-[#0e131f] border border-[#1e2638] rounded-3xl w-full max-w-md p-6 sm:p-8 shadow-2xl relative space-y-5 text-left overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Subtle background glow */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Header Badge & Title */}
        <div className="space-y-2 relative z-10">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Profile Personalization</span>
          </div>

          <h2 className="text-2xl font-extrabold text-white tracking-tight pt-1">
            Welcome! What should we call you?
          </h2>

          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            Confirm or customize how the AI assistant and workspace dialogues will address you.
          </p>
        </div>

        {/* Pending Prompt Preview (if available) */}
        {pendingPromptText && (
          <div className="relative z-10 p-3 rounded-2xl bg-cyan-500/5 border border-cyan-500/20 text-xs text-slate-300 flex items-start gap-2.5">
            <MessageSquare className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-cyan-400 text-[11px] uppercase tracking-wider mb-0.5">
                Ready to Execute Prompt
              </div>
              <p className="text-slate-300 line-clamp-2 italic font-mono text-[11px] leading-relaxed">
                "{pendingPromptText}"
              </p>
            </div>
          </div>
        )}

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="space-y-4 relative z-10">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
              <span>Your Preferred Name</span>
              <span className="text-[10px] text-slate-500 font-normal">Pre-filled from Google</span>
            </label>
            <div className="relative">
              <input
                type="text"
                autoFocus
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  if (nameError) setNameError("");
                }}
                placeholder="e.g. Alex, Sarah, Dev"
                maxLength={25}
                className="w-full bg-[#111726] border border-[#1e2638] focus:border-cyan-400 rounded-2xl px-4 py-3 text-sm text-white placeholder-slate-500 font-medium focus:outline-none transition-colors"
              />
              <UserCheck className="w-4 h-4 text-cyan-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {nameError && (
              <div className="flex items-center gap-1.5 text-rose-400 text-xs pt-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{nameError}</span>
              </div>
            )}
          </div>

          <Button
            type="submit"
            disabled={isSaving || !displayName.trim()}
            className="w-full bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-sm h-12 rounded-2xl shadow-xl shadow-cyan-500/20 flex items-center justify-center gap-2 cursor-pointer transition-all"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving Profile...</span>
              </>
            ) : (
              <>
                <span>Continue to Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </Button>
        </form>
      </div>
    </div>
  );
};
