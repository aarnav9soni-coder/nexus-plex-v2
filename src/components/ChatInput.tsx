/**
 * ChatInput Bar
 * Nexus Plex Architecture
 *
 * Implements:
 * 1. Modern ChatGPT & Gemini-style floating pill container
 * 2. Direct Speech-to-Text Prompt Insertion (No floating interim overlay; text streams directly into textarea)
 * 3. Multilingual Speech Recognition with 50+ Web Speech locales (English, Hindi, French, Spanish, German, Japanese, Chinese, Arabic, etc.)
 * 4. Language selector dropdown & modal with auto-submit / direct insertion toggle
 * 5. Full user control to edit, format, or manually send transcribed voice prompts
 * 6. Desktop UI cleanup with mobile expandable action menu (+) and multi-modal attachments
 */

import React, { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Send,
  Paperclip,
  Camera,
  Mic,
  Square,
  ArrowUp,
  X,
  FileText,
  Radio,
  Plus,
  Zap,
  Key,
  Sparkles,
  Globe,
  Languages,
  Check,
  ChevronDown,
  Info,
  Layout,
  Code2,
  Wand2,
  Music,
  Brain,
  CloudSun,
  Layers,
  Terminal,
  AudioLines,
  Lock,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import { MicPermissionModal } from "@/components/MicPermissionModal";
import { SpeechLanguageModal } from "@/components/SpeechLanguageModal";
import { CameraCaptureModal } from "@/components/CameraCaptureModal";
import { UserProfile } from "@/components/AuthModal";
import { getStoredUser, NEXUS_USER_NAME_KEY } from "@/utils/userStore";
import {
  getExecutionMode,
  setExecutionMode,
  hasValidKeyForModel,
  ExecutionMode,
} from "@/utils/executionStore";
import {
  getInitialSpeechLanguage,
  saveSpeechLanguage,
  getStoredAutoSubmit,
  saveAutoSubmit,
  getLanguageInfo,
  SUPPORTED_SPEECH_LANGUAGES,
} from "@/utils/speechLanguages";
import { showSuccess, showError } from "@/utils/toast";
import { analyzeFile } from "@/utils/fileAnalyzer";
import { unlockMobileAudioContext } from "@/utils/audioUnlock";

export interface AttachedFile {
  name: string;
  type: string;
  dataUrl: string;
  textContent?: string;
}

export interface SlashCommand {
  command: string;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  prefix: string;
}

export const SLASH_COMMANDS: SlashCommand[] = [
  {
    command: "/brief",
    name: "Executive Brief",
    description: "Generate structured executive summaries, key takeaways, and action items",
    icon: FileText,
    color: "text-amber-400 bg-amber-500/10 border-amber-500/30",
    prefix: "Draft a comprehensive executive brief on: ",
  },
  {
    command: "/ppt",
    name: "Slide Deck Preview",
    description: "Create an interactive presentation deck with slide controls & visual notes",
    icon: Layout,
    color: "text-indigo-400 bg-indigo-500/10 border-indigo-500/30",
    prefix: "/ppt Create a presentation on: ",
  },
  {
    command: "/weather",
    name: "Check Local Weather",
    description: "Inspect live temperature, atmospheric forecast, humidity, and weather radar",
    icon: CloudSun,
    color: "text-cyan-400 bg-cyan-500/10 border-cyan-500/30",
    prefix: "Check current local weather and forecast for: ",
  },
  {
    command: "/code",
    name: "Code & Architecture",
    description: "Write, review, or debug web application code with live syntax formatting",
    icon: Code2,
    color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
    prefix: "Write clean React & TypeScript code for: ",
  },
  {
    command: "/vision",
    name: "Vision & Artwork",
    description: "Synthesize high-fidelity visual artwork, diagrams, and digital graphics",
    icon: Wand2,
    color: "text-purple-400 bg-purple-500/10 border-purple-500/30",
    prefix: "/vision ",
  },
  {
    command: "/music",
    name: "Compose Audio & Beats",
    description: "Generate synthwave background tracks and ambient instrumental audio",
    icon: Music,
    color: "text-rose-400 bg-rose-500/10 border-rose-500/30",
    prefix: "/music ",
  },
  {
    command: "/reason",
    name: "Live Deep Reasoning",
    description: "Execute deep chain-of-thought analysis and system architecture reasoning",
    icon: Brain,
    color: "text-pink-400 bg-pink-500/10 border-pink-500/30",
    prefix: "/reason ",
  },
  {
    command: "/voice",
    name: "Nexus Live Voice",
    description: "Start real-time hands-free conversational voice mode",
    icon: Radio,
    color: "text-cyan-400 bg-cyan-500/10 border-cyan-500/30",
    prefix: "__voice__",
  },
  {
    command: "/workspace",
    name: "Google Workspace Tools",
    description: "Open integrated Google Docs, Sheets, Slides, Calendar, and Gmail",
    icon: Layers,
    color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
    prefix: "__workspace__",
  },
];

export interface ChatInputProps {
  onSendMessage: (text: string, files: AttachedFile[]) => void;
  isGenerating: boolean;
  onStopGeneration?: () => void;
  selectedModel: string;
  onSelectModel: (model: string) => void;
  onOpenLiveVoice?: () => void;
  onOpenWorkspaceTools?: () => void;
  user?: UserProfile | null;
  onOpenAuth?: () => void;
  onOpenSettings?: () => void;
  placeholder?: string;
}

const DYNAMIC_PLACEHOLDERS = [
  "Try: Generate a 3D cinematic video...",
  "Try: Compose an audio track & beats...",
  "Try: Analyze, review, and debug code...",
  "Try: Create an interactive presentation...",
  "Try: /vision Futuristic cyberpunk neon city...",
  "Try: Draft a high-impact executive brief...",
  "Try: Check real-time weather & forecast...",
  "Try: Deep chain-of-thought system reasoning...",
];

export const ChatInput: React.FC<ChatInputProps> = ({
  onSendMessage,
  isGenerating,
  onStopGeneration,
  selectedModel,
  onSelectModel,
  onOpenLiveVoice,
  onOpenWorkspaceTools,
  user,
  onOpenAuth,
  onOpenSettings,
  placeholder,
}) => {
  const [inputPrompt, setInputPrompt] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [executionMode, setExecModeState] = useState<ExecutionMode>(getExecutionMode);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(user || getStoredUser());
  const [hasValidName, setHasValidName] = useState<boolean>(() => {
    if (user?.name && user.name.trim()) return true;
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(NEXUS_USER_NAME_KEY);
      if (stored && stored.trim()) return true;
      const storedUser = getStoredUser();
      if (storedUser?.name && storedUser.name.trim()) return true;
    }
    return false;
  });
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [highlightedSlashIndex, setHighlightedSlashIndex] = useState(0);
  const [placeholderIndex, setPlaceholderIndex] = useState(0);

  // Dynamic rotating placeholder interval
  useEffect(() => {
    if (placeholder) return;
    const interval = setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % DYNAMIC_PLACEHOLDERS.length);
    }, 3200);
    return () => clearInterval(interval);
  }, [placeholder]);

  const activeDynamicPlaceholder = placeholder || DYNAMIC_PLACEHOLDERS[placeholderIndex];

  // Multilingual Speech Recognition State
  const [selectedLang, setSelectedLang] = useState<string>(getInitialSpeechLanguage);
  const [autoSubmitVoice, setAutoSubmitVoice] = useState<boolean>(getStoredAutoSubmit);
  const [isLangModalOpen, setIsLangModalOpen] = useState(false);
  const [showLangQuickPicker, setShowLangQuickPicker] = useState(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const attachMenuRef = useRef<HTMLDivElement>(null);
  const langPickerRef = useRef<HTMLDivElement>(null);
  const slashMenuRef = useRef<HTMLDivElement>(null);

  // Track the base text present in inputPrompt when the user hits the mic
  const basePromptRef = useRef<string>("");
  const currentLangInfo = useMemo(() => getLanguageInfo(selectedLang), [selectedLang]);

  // Compute filtered slash commands
  const isSlashActive = inputPrompt.startsWith("/") && !inputPrompt.includes("\n") && inputPrompt.length <= 25;
  const slashQuery = inputPrompt.startsWith("/") ? inputPrompt.slice(1).toLowerCase().trim() : "";

  const filteredSlashCommands = useMemo(() => {
    if (!isSlashActive) return [];
    if (!slashQuery) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (cmd) =>
        cmd.command.toLowerCase().includes(slashQuery) ||
        cmd.name.toLowerCase().includes(slashQuery) ||
        cmd.description.toLowerCase().includes(slashQuery)
    );
  }, [isSlashActive, slashQuery]);

  useEffect(() => {
    setHighlightedSlashIndex(0);
  }, [filteredSlashCommands.length]);

  useEffect(() => {
    if (user) {
      setCurrentUser(user);
    }
  }, [user]);

  // Synchronize global events
  useEffect(() => {
    const handleModeChange = (e: any) => {
      if (e.detail?.mode) setExecModeState(e.detail.mode);
    };
    const handleUserChange = (e: any) => {
      if (e.detail?.user !== undefined) setCurrentUser(e.detail.user);
    };
    const handlePopulatePrompt = (e: any) => {
      if (e.detail?.text) {
        setInputPrompt(e.detail.text);
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.focus();
            textareaRef.current.setSelectionRange(e.detail.text.length, e.detail.text.length);
          }
        }, 50);
      }
    };
    const handleLangChange = (e: any) => {
      if (e.detail?.language) setSelectedLang(e.detail.language);
    };
    const handleAutoSubmitChange = (e: any) => {
      if (e.detail?.autoSubmit !== undefined) setAutoSubmitVoice(e.detail.autoSubmit);
    };
    const handleNameSync = () => {
      const stored = localStorage.getItem(NEXUS_USER_NAME_KEY);
      const storedUser = getStoredUser();
      const isValid = Boolean(
        (stored && stored.trim()) ||
        (storedUser?.name && storedUser.name.trim()) ||
        (user?.name && user.name.trim())
      );
      setHasValidName(isValid);
    };

    window.addEventListener("nexus-execution-mode-change" as any, handleModeChange);
    window.addEventListener("nexus-user-auth-change" as any, handleUserChange);
    window.addEventListener("nexus-user-auth-change" as any, handleNameSync);
    window.addEventListener("nexus-user-name-updated" as any, handleNameSync);
    window.addEventListener("nexus-populate-prompt" as any, handlePopulatePrompt);
    window.addEventListener("nexus-speech-language-change" as any, handleLangChange);
    window.addEventListener("nexus-speech-auto-submit-change" as any, handleAutoSubmitChange);

    return () => {
      window.removeEventListener("nexus-execution-mode-change" as any, handleModeChange);
      window.removeEventListener("nexus-user-auth-change" as any, handleUserChange);
      window.removeEventListener("nexus-user-auth-change" as any, handleNameSync);
      window.removeEventListener("nexus-user-name-updated" as any, handleNameSync);
      window.removeEventListener("nexus-populate-prompt" as any, handlePopulatePrompt);
      window.removeEventListener("nexus-speech-language-change" as any, handleLangChange);
      window.removeEventListener("nexus-speech-auto-submit-change" as any, handleAutoSubmitChange);
    };
  }, []);

  // Close menus on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        attachMenuRef.current &&
        !attachMenuRef.current.contains(event.target as Node)
      ) {
        setShowAttachMenu(false);
      }
      if (
        langPickerRef.current &&
        !langPickerRef.current.contains(event.target as Node)
      ) {
        setShowLangQuickPicker(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(
        textareaRef.current.scrollHeight,
        140
      )}px`;
    }
  }, [inputPrompt]);

  const handleToggleMode = (mode: ExecutionMode) => {
    if (mode === "byok") {
      const hasKey = hasValidKeyForModel(selectedModel, user?.email);
      if (!hasKey) {
        showError("Please add a valid API key in Settings to use BYOK Mode.");
        if (onOpenSettings) onOpenSettings();
        return;
      }
      setExecutionMode("byok");
      setExecModeState("byok");
      showSuccess("BYOK Mode Active - Custom API keys");
    } else {
      setExecutionMode("standard");
      setExecModeState("standard");
      showSuccess("Standard Mode Active - Platform failover");
    }
  };

  const [isMicModalOpen, setIsMicModalOpen] = useState(false);
  const {
    isListening,
    isTranscribing,
    frequencyBands,
    permissionGranted,
    errorMessage: micError,
    requestMicAccess,
    startListening,
    stopListening,
    stopAndSubmit,
    cancelListening,
  } = useVoiceInput();

  // Start voice dictation with direct prompt insertion
  const startVoiceDictation = async (overrideLang?: string) => {
    const targetLang = overrideLang || selectedLang || "en-US";
    basePromptRef.current = inputPrompt;

    const success = await startListening({
      continuous: true,
      interimResults: false, // Maximum accuracy with clean final chunks
      userEmail: user?.email,
      lang: targetLang,
      onChunk: (chunkText: string, fullTranscript: string) => {
        // Direct insertion into the prompt input box in real-time
        const base = basePromptRef.current.trim();
        const combined = base ? `${base} ${fullTranscript}` : fullTranscript;
        setInputPrompt(combined);
      },
      onFinalTranscript: (fullTranscript: string) => {
        const base = basePromptRef.current.trim();
        const combined = base ? `${base} ${fullTranscript}` : fullTranscript;
        setInputPrompt(combined);
      },
      onError: (err) => {
        console.warn("[Voice Dictation] Speech recognition error:", err);
      },
    });

    if (success) {
      setIsMicModalOpen(false);
      // Auto-focus textarea so user can see direct typed insertions
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
        }
      }, 50);
    }
  };

  // Toggle voice recognition
  const toggleVoice = async () => {
    if (isListening) {
      await handleFinishVoice();
    } else {
      if (permissionGranted === false || permissionGranted === null) {
        setIsMicModalOpen(true);
      } else {
        await startVoiceDictation();
      }
    }
  };

  // Finish Voice Recording: Direct insertion with full user editing capability
  const handleFinishVoice = async () => {
    const finalSpeechPrompt = await stopListening();
    const cleanChunk = (finalSpeechPrompt || "").trim();

    if (cleanChunk) {
      const base = basePromptRef.current.trim();
      const combined = base ? `${base} ${cleanChunk}` : cleanChunk;
      setInputPrompt(combined);
    }

    // If auto-submit is enabled, send immediately
    if (autoSubmitVoice) {
      setTimeout(() => {
        const currentText = (inputPrompt || cleanChunk).trim();
        if (currentText || attachedFiles.length > 0) {
          onSendMessage(currentText, attachedFiles);
          setInputPrompt("");
          setAttachedFiles([]);
          showSuccess("Voice prompt auto-submitted");
        }
      }, 100);
      return;
    }

    // Default: give user 100% control to edit, review, or manually send
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        const len = textareaRef.current.value.length;
        textareaRef.current.setSelectionRange(len, len);
      }
    }, 60);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.size > 25 * 1024 * 1024) {
        showError(`File ${file.name} exceeds maximum 25MB limit.`);
        continue;
      }

      try {
        const processed = await analyzeFile(file);
        setAttachedFiles((prev) => [...prev, processed]);
      } catch (err: any) {
        showError(err.message || "Failed to process attached file.");
      }
    }

    if (e.target) {
      e.target.value = "";
    }
  };

  const removeAttachment = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSend = () => {
    if (isListening) {
      stopListening();
    }
    const trimmed = inputPrompt.trim();
    if (!trimmed && attachedFiles.length === 0) return;

    onSendMessage(trimmed, attachedFiles);
    setInputPrompt("");
    setAttachedFiles([]);
    basePromptRef.current = "";

    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleApplySlashCommand = (cmd: SlashCommand) => {
    if (cmd.prefix === "__voice__") {
      setInputPrompt("");
      onOpenLiveVoice?.();
      return;
    }
    if (cmd.prefix === "__workspace__") {
      setInputPrompt("");
      onOpenWorkspaceTools?.();
      return;
    }

    const nextText = cmd.prefix;
    setInputPrompt(nextText);
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextText.length, nextText.length);
      }
    }, 20);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (isSlashActive && filteredSlashCommands.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightedSlashIndex((prev) => (prev + 1) % filteredSlashCommands.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedSlashIndex((prev) => (prev - 1 + filteredSlashCommands.length) % filteredSlashCommands.length);
        return;
      }
      if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey && inputPrompt.trim().length <= 15)) {
        e.preventDefault();
        const selected = filteredSlashCommands[highlightedSlashIndex] || filteredSlashCommands[0];
        if (selected) {
          handleApplySlashCommand(selected);
          return;
        }
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setInputPrompt("");
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handlePaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData.items;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf("image") !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          try {
            const processed = await analyzeFile(file);
            setAttachedFiles((prev) => [...prev, processed]);
            showSuccess("Image attached from clipboard");
          } catch {
            showError("Failed to process pasted image");
          }
        }
      }
    }
  };

  const handleSelectLanguage = (langCode: string) => {
    setSelectedLang(langCode);
    saveSpeechLanguage(langCode);
    setShowLangQuickPicker(false);
    if (isListening) {
      // Restart speech recognition with the updated language locale immediately
      startVoiceDictation(langCode);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-2 sm:px-4 pb-2 pt-1 relative z-20">
      <div className="flex flex-col gap-1.5 w-full">
        {/* Attachment Previews */}
        <AnimatePresence>
          {attachedFiles.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, y: 10, height: 0 }}
              className="flex items-center gap-2 overflow-x-auto py-1.5 px-2 bg-[#111622]/90 border border-[#1E2638] rounded-2xl backdrop-blur-md scrollbar-none"
            >
              {attachedFiles.map((file, idx) => (
                <div
                  key={idx}
                  className="relative group flex items-center gap-2 p-1.5 pr-3 bg-slate-900/90 border border-slate-700/60 rounded-xl shrink-0 max-w-[200px]"
                >
                  {file.type.startsWith("image/") ? (
                    <img
                      src={file.dataUrl}
                      alt={file.name}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-lg object-cover border border-slate-700"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
                      <FileText className="w-4 h-4" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium text-slate-200 truncate">
                      {file.name}
                    </p>
                    <p className="text-[9px] text-slate-400">
                      {file.type.split("/")[1]?.toUpperCase() || "FILE"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeAttachment(idx)}
                    className="p-1 rounded-full text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Live Direct Listening Status Pill (Non-blocking, above input container) */}
        <AnimatePresence>
          {isListening && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-cyan-950/60 border border-cyan-500/40 text-cyan-200 text-xs backdrop-blur-md shadow-lg shadow-cyan-950/40"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#06B6D4]" />
                </span>
                <span className="font-semibold text-white truncate text-[11px] sm:text-xs">
                  Listening in {currentLangInfo.flag} {currentLangInfo.name} • Typing directly into prompt...
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsLangModalOpen(true)}
                  className="px-2 py-0.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 text-[10px] font-mono border border-cyan-500/30 transition-colors"
                >
                  Change Language
                </button>
                <button
                  type="button"
                  onClick={handleFinishVoice}
                  className="px-2.5 py-0.5 rounded-lg bg-cyan-500 text-slate-950 font-bold text-[11px] hover:bg-cyan-400 transition-colors flex items-center gap-1 shadow-sm"
                >
                  <Square className="w-2.5 h-2.5 fill-slate-950" />
                  <span>Done</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Interactive Slash Commands Menu Popup */}
        <AnimatePresence>
          {isSlashActive && filteredSlashCommands.length > 0 && (
            <motion.div
              ref={slashMenuRef}
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.15 }}
              className="bg-[#111622]/95 border border-[#1E2638] rounded-2xl shadow-2xl backdrop-blur-2xl p-2 z-40 max-h-64 overflow-y-auto scrollbar-thin flex flex-col gap-1"
            >
              <div className="flex items-center justify-between px-2.5 py-1 text-[11px] font-bold text-slate-400 border-b border-[#1E2638]">
                <div className="flex items-center gap-1.5 text-cyan-400">
                  <Terminal className="w-3.5 h-3.5" />
                  <span>Interactive Commands & Features</span>
                </div>
                <span className="text-[10px] text-slate-500 font-mono">
                  ↑↓ Navigate • ↵ or Tab Select
                </span>
              </div>
              <div className="space-y-0.5 pt-1">
                {filteredSlashCommands.map((cmd, idx) => {
                  const isSelected = idx === highlightedSlashIndex;
                  const Icon = cmd.icon;
                  return (
                    <button
                      key={cmd.command}
                      type="button"
                      onMouseEnter={() => setHighlightedSlashIndex(idx)}
                      onClick={() => handleApplySlashCommand(cmd)}
                      className={`flex items-center gap-3 w-full px-2.5 py-2 rounded-xl text-left transition-all cursor-pointer touch-manipulation ${
                        isSelected
                          ? "bg-slate-800/90 border border-cyan-500/30 text-white shadow-sm"
                          : "hover:bg-slate-800/50 text-slate-300 border border-transparent"
                      }`}
                    >
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${cmd.color}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-white">
                            {cmd.name}
                          </span>
                          <span className="font-mono text-[11px] text-cyan-400 font-semibold">
                            {cmd.command}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 truncate">
                          {cmd.description}
                        </p>
                      </div>
                      {isSelected && (
                        <div className="text-[10px] text-cyan-400 font-mono bg-cyan-500/10 px-1.5 py-0.5 rounded border border-cyan-500/20 shrink-0">
                          ↵ Select
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Live Voice Discovery Badge (Desktop / Tablet) */}
        {onOpenLiveVoice && !isListening && (
          <div className="hidden md:flex items-center justify-start px-1 pt-0.5">
            <button
              type="button"
              onClick={async (e) => {
                try {
                  await unlockMobileAudioContext();
                } catch (_) {}
                onOpenLiveVoice();
              }}
              onTouchStart={async () => {
                try {
                  await unlockMobileAudioContext();
                } catch (_) {}
              }}
              className="group inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-cyan-500/15 via-indigo-500/15 to-purple-500/15 hover:from-cyan-500/25 hover:via-indigo-500/25 hover:to-purple-500/25 border border-cyan-500/30 hover:border-cyan-400/80 text-xs font-semibold text-cyan-300 hover:text-white shadow-lg shadow-cyan-500/10 backdrop-blur-md transition-all cursor-pointer touch-manipulation"
              title="Launch instant real-time live voice dialogue"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-400" />
              </span>
              <Radio className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition-transform animate-pulse" />
              <span>Live Voice</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-cyan-500/20 text-cyan-200 border border-cyan-500/30 font-mono">
                Hands-free
              </span>
            </button>
          </div>
        )}

        {/* ChatGPT & Gemini Style Floating Pill Input Container */}
        <div
          className={`relative rounded-[26px] sm:rounded-[30px] border shadow-2xl transition-all backdrop-blur-2xl p-1.5 sm:p-2 flex flex-col gap-1 ${
            isListening
              ? "ring-2 ring-[#06B6D4] border-[#06B6D4]/80 shadow-cyan-500/20"
              : "focus-within:border-cyan-500/60 focus-within:ring-1 focus-within:ring-cyan-500/30"
          }`}
          style={{
            backgroundColor: "var(--app-panel)",
            borderColor: isListening ? "#06B6D4" : "var(--app-border)",
            willChange: "transform",
            transform: "translateZ(0)",
          }}
        >
          {!hasValidName ? (
            <div className="flex items-center justify-between gap-3 px-3 py-2 text-xs sm:text-sm min-h-[48px]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
                  <Lock className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-slate-200 truncate text-xs sm:text-sm">
                    Prompt Input Locked
                  </p>
                  <p className="text-[11px] text-slate-400 truncate hidden xs:block">
                    Sign in with Apple / GitHub or enter your name to unlock the workspace.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== "undefined") {
                      window.dispatchEvent(new CustomEvent("nexus-open-display-name-modal"));
                    }
                  }}
                  className="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-xs transition-all cursor-pointer touch-manipulation"
                >
                  Enter Name
                </button>
                {onOpenAuth && (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-xs shadow-md transition-all cursor-pointer touch-manipulation flex items-center gap-1.5"
                  >
                    <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24">
                      <path
                        fill="#ffffff"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#ffffff"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#ffffff"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#ffffff"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                    <span>Sign In</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* Main Input Row */
            <div className="relative flex items-end gap-1.5 sm:gap-2">
            {/* Left Action Menu Trigger (+) */}
            <div ref={attachMenuRef} className="relative shrink-0 self-end mb-0.5">
              <button
                type="button"
                onClick={() => setShowAttachMenu(!showAttachMenu)}
                className="h-11 w-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/60 transition-all cursor-pointer touch-manipulation"
                title="Add attachments, languages, or options"
              >
                <Plus
                  className={`w-5 h-5 transition-transform duration-200 ${
                    showAttachMenu ? "rotate-45 text-[#06B6D4]" : ""
                  }`}
                />
              </button>

              {/* Expandable Upward Action Popup Menu (ChatGPT/Gemini style) */}
              {showAttachMenu && (
                <div
                  className="absolute bottom-[calc(100%+8px)] left-0 w-64 bg-[#111622] border border-[#1E2638] rounded-2xl shadow-2xl p-2 z-50 flex flex-col gap-1 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 mb-2"
                  style={{
                    boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)",
                  }}
                >
                  {/* Upload Document / Photo */}
                  <button
                    type="button"
                    onClick={() => {
                      fileInputRef.current?.click();
                      setShowAttachMenu(false);
                    }}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs text-slate-200 hover:bg-slate-800/80 transition-colors w-full text-left touch-manipulation cursor-pointer"
                  >
                    <Paperclip className="w-4 h-4 text-[#06B6D4]" />
                    <span>Upload Document or Photo</span>
                  </button>

                  {/* Camera Live Capture / Vision */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsCameraModalOpen(true);
                      setShowAttachMenu(false);
                    }}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs text-slate-200 hover:bg-slate-800/80 transition-colors w-full text-left touch-manipulation cursor-pointer"
                  >
                    <Camera className="w-4 h-4 text-[#8B5CF6]" />
                    <span>Take Live Photo / Webcam</span>
                  </button>

                  {/* Voice Recognition Languages */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsLangModalOpen(true);
                      setShowAttachMenu(false);
                    }}
                    className="flex items-center justify-between px-3 py-2.5 rounded-xl text-xs text-slate-200 hover:bg-slate-800/80 transition-colors w-full text-left touch-manipulation cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5">
                      <Languages className="w-4 h-4 text-emerald-400" />
                      <span>Voice Language</span>
                    </div>
                    <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 px-1.5 py-0.5 rounded border border-cyan-500/20">
                      {currentLangInfo.flag} {currentLangInfo.code.split("-")[0].toUpperCase()}
                    </span>
                  </button>

                  {/* Nexus Realtime Live Voice Call */}
                  {onOpenLiveVoice && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenLiveVoice();
                        setShowAttachMenu(false);
                      }}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs text-cyan-300 hover:bg-cyan-950/40 border border-cyan-500/20 transition-colors w-full text-left touch-manipulation font-medium cursor-pointer"
                    >
                      <Radio className="w-4 h-4 text-[#06B6D4] animate-pulse" />
                      <span>Live Voice Call</span>
                    </button>
                  )}

                  <div className="h-[1px] bg-[#1E2638] my-1" />

                  {/* Execution Mode Toggle */}
                  <div className="px-3 py-1.5 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">Execution Mode</span>
                    <div className="flex items-center bg-[#0A0D14] p-0.5 rounded-lg border border-[#1E2638]">
                      <button
                        type="button"
                        onClick={() => {
                          handleToggleMode("standard");
                          setShowAttachMenu(false);
                        }}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold touch-manipulation ${
                          executionMode === "standard"
                            ? "bg-[#06B6D4] text-slate-950"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        Standard
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleToggleMode("byok");
                          setShowAttachMenu(false);
                        }}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold touch-manipulation ${
                          executionMode === "byok"
                            ? "bg-[#8B5CF6] text-white"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        BYOK
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Direct Paperclip Button (Desktop shortcut) */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="hidden md:flex h-11 w-11 min-w-[44px] min-h-[44px] rounded-full items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/60 transition-all self-end mb-0.5 shrink-0 touch-manipulation cursor-pointer"
              title="Upload File or Photo"
            >
              <Paperclip className="w-4 h-4 shrink-0" />
            </button>

            {/* Direct Camera Button (Desktop shortcut, accessible via + on mobile) */}
            <button
              type="button"
              onClick={() => setIsCameraModalOpen(true)}
              className="hidden md:flex h-11 w-11 min-w-[44px] min-h-[44px] rounded-full items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/60 transition-all self-end mb-0.5 shrink-0 touch-manipulation cursor-pointer"
              title="Take Photo with Camera / Webcam"
            >
              <Camera className="w-4 h-4 shrink-0" />
            </button>

            {/* Hidden File Input for Attachments */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              multiple
              className="hidden"
            />

            {/* Hidden File Input for Native Mobile Camera Direct Capture */}
            <input
              type="file"
              ref={cameraInputRef}
              onChange={handleFileUpload}
              accept="image/*"
              capture="environment"
              className="hidden"
            />

            {/* Prompt Input Container: flex: 1, min-width: 0, display: flex, align-items: center */}
            <div
              className="flex-1 min-w-0 flex items-center self-center py-0.5"
              style={{
                flex: "1 1 0%",
                minWidth: 0,
                display: "flex",
                alignItems: "center",
              }}
            >
              <textarea
                ref={textareaRef}
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                placeholder={
                  isListening
                    ? `Speaking in ${currentLangInfo.name}...`
                    : isTranscribing
                    ? "Transcribing voice..."
                    : activeDynamicPlaceholder
                }
                rows={1}
                disabled={isTranscribing}
                className="w-full bg-transparent text-xs sm:text-sm resize-none focus:outline-none py-2 px-1 max-h-36 scrollbar-none font-sans transition-opacity leading-[1.4] overflow-hidden placeholder:truncate placeholder:whitespace-nowrap"
                style={{
                  color: "var(--app-text)",
                  width: "100%",
                  resize: "none",
                  overflow: "hidden",
                  lineHeight: 1.4,
                }}
              />
            </div>

            {/* Right Action Icons: Multilingual Selector, Voice Dictation & Send/Stop */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 self-end mb-0.5">
              {/* Multilingual Selector Badge / Dropdown (Visible on md+ screens) */}
              <div ref={langPickerRef} className="relative hidden md:block shrink-0">
                <button
                  type="button"
                  onClick={() => setShowLangQuickPicker(!showLangQuickPicker)}
                  className="h-11 px-2.5 sm:px-3 min-h-[44px] rounded-full bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/60 flex items-center gap-1 text-[11px] font-medium transition-colors touch-manipulation cursor-pointer shrink-0"
                  title={`Voice Language: ${currentLangInfo.name} (${currentLangInfo.code}) • 50+ Locales`}
                >
                  <span className="text-xs shrink-0">{currentLangInfo.flag}</span>
                  <span className="font-mono text-[10px] text-cyan-400 shrink-0">
                    {currentLangInfo.code.split("-")[0].toUpperCase()}
                  </span>
                  <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                </button>

                {/* Quick Popular Languages Upward Popover */}
                {showLangQuickPicker && (
                  <div
                    className="absolute bottom-[calc(100%+8px)] right-0 w-64 bg-[#111622] border border-[#1E2638] rounded-2xl shadow-2xl p-2 z-50 flex flex-col gap-1 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 mb-2"
                    style={{
                      boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)",
                    }}
                  >
                    <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-[#1E2638] text-[11px] font-bold text-slate-300">
                      <span className="flex items-center gap-1.5">
                        <Languages className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        <span>Speech Language</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowLangQuickPicker(false);
                          setIsLangModalOpen(true);
                        }}
                        className="text-[10px] text-cyan-400 hover:underline font-semibold cursor-pointer shrink-0"
                      >
                        All 50+
                      </button>
                    </div>

                    <div className="max-h-48 overflow-y-auto space-y-0.5 py-1 scrollbar-thin">
                      {SUPPORTED_SPEECH_LANGUAGES.filter((l) => l.popular).map((lang) => {
                        const isSelected =
                          lang.code.toLowerCase() === selectedLang.toLowerCase();
                        return (
                          <button
                            key={lang.code}
                            type="button"
                            onClick={() => handleSelectLanguage(lang.code)}
                            className={`flex items-center justify-between w-full px-2 py-1.5 rounded-xl text-left text-xs transition-colors touch-manipulation cursor-pointer ${
                              isSelected
                                ? "bg-cyan-500/20 text-cyan-300 font-semibold"
                                : "text-slate-300 hover:bg-slate-800"
                            }`}
                          >
                            <span className="flex items-center gap-2 truncate">
                              <span className="shrink-0">{lang.flag}</span>
                              <span className="truncate">{lang.name}</span>
                            </span>
                            {isSelected && (
                              <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setShowLangQuickPicker(false);
                        setIsLangModalOpen(true);
                      }}
                      className="w-full py-1.5 text-center text-[11px] font-bold text-cyan-400 hover:bg-cyan-500/10 rounded-xl transition-colors border-t border-[#1E2638] mt-1 cursor-pointer shrink-0"
                    >
                      Browse All 50+ Locales...
                    </button>
                  </div>
                )}
              </div>

              {/* Dedicated Live Voice Mode Prompt Bar Action Button (Visible on md+ screens) */}
              {onOpenLiveVoice && (
                <button
                  type="button"
                  id="chat-input-live-voice-btn"
                  onClick={onOpenLiveVoice}
                  className="hidden md:flex h-11 px-2.5 sm:px-3 min-h-[44px] rounded-full bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 hover:text-cyan-300 border border-cyan-500/30 hover:border-cyan-500/50 items-center gap-1.5 transition-all shadow-sm shadow-cyan-500/10 active:scale-95 touch-manipulation cursor-pointer group shrink-0"
                  title="Launch Live Voice Mode (Full-Duplex Interactive Audio Call)"
                >
                  <div className="relative flex items-center justify-center shrink-0">
                    <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping absolute" />
                    <AudioLines className="w-4 h-4 text-cyan-400 group-hover:scale-110 transition-transform shrink-0" />
                  </div>
                  <span className="text-xs font-bold tracking-tight hidden lg:inline-block">Live Voice</span>
                </button>
              )}

              {/* Voice Dictation Button (Min 44x44px target) */}
              <button
                type="button"
                onClick={toggleVoice}
                disabled={isTranscribing}
                className={`h-11 w-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition-all touch-manipulation cursor-pointer shrink-0 ${
                  isListening
                    ? "bg-rose-500/20 text-rose-400 border border-rose-500/50 animate-pulse shadow-lg shadow-rose-500/20"
                    : isTranscribing
                    ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/50 opacity-70 animate-pulse"
                    : "text-slate-400 hover:text-white hover:bg-slate-800/60"
                }`}
                title={
                  isListening
                    ? "Click to finish voice input (inserts text directly into prompt for editing)"
                    : `Voice Dictation in ${currentLangInfo.name} (${currentLangInfo.code})`
                }
              >
                {isListening ? (
                  <Square className="w-4 h-4 fill-rose-400 text-rose-400 shrink-0" />
                ) : (
                  <Mic className="w-4 h-4 shrink-0" />
                )}
              </button>

              {/* Send or Stop Generation Button (Min 44x44px target) */}
              {isGenerating ? (
                <Button
                  type="button"
                  onClick={() => {
                    if (
                      typeof window !== "undefined" &&
                      window.speechSynthesis
                    ) {
                      window.speechSynthesis.cancel();
                    }
                    onStopGeneration?.();
                  }}
                  className="bg-rose-600 hover:bg-rose-500 text-white rounded-full p-2 h-11 w-11 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 shadow-lg shadow-rose-600/30 border border-rose-400/40 animate-pulse transition-all cursor-pointer touch-manipulation"
                  title="Stop generation"
                >
                  <Square className="w-4 h-4 fill-white shrink-0" />
                </Button>
              ) : (
                <Button
                  type="button"
                  onClick={handleSend}
                  disabled={!inputPrompt.trim() && attachedFiles.length === 0}
                  className="disabled:opacity-30 text-slate-950 font-bold rounded-full p-2 h-11 w-11 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 shadow-md transition-all bg-[#06B6D4] hover:bg-[#0891B2] cursor-pointer touch-manipulation"
                  title="Send Message"
                >
                  <ArrowUp className="w-4 h-4 stroke-[2.5] shrink-0" />
                </Button>
              )}
            </div>
          </div>
          )}
        </div>
      </div>

      {/* Smart Camera Direct Capture Modal (Desktop Webcam + Mobile Support) */}
      <CameraCaptureModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onPhotoCaptured={(file) => {
          setAttachedFiles((prev) => [
            ...prev,
            {
              name: file.name,
              type: file.type,
              dataUrl: file.content,
            },
          ]);
        }}
      />

      {/* Smart Onboarding Microphone Permission Modal */}
      <MicPermissionModal
        isOpen={isMicModalOpen}
        onClose={() => setIsMicModalOpen(false)}
        onAllow={async () => {
          const stream = await requestMicAccess();
          if (stream) {
            await startVoiceDictation();
          }
        }}
        errorMessage={micError}
      />

      {/* Multilingual Voice Recognition Modal (50+ Locales, Search, Auto-Submit Toggle) */}
      <SpeechLanguageModal
        isOpen={isLangModalOpen}
        onClose={() => setIsLangModalOpen(false)}
        selectedLanguage={selectedLang}
        onSelectLanguage={handleSelectLanguage}
        autoSubmit={autoSubmitVoice}
        onToggleAutoSubmit={setAutoSubmitVoice}
      />
    </div>
  );
};
