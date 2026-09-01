import React, { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { motion, AnimatePresence } from "motion/react";
import {
  Sparkles,
  Bot,
  User,
  Image as ImageIcon,
  FileText,
  Loader2,
  Zap,
  Brain,
  Code2,
  Wand2,
  Music,
  Video,
  Layout,
  Eye,
  Globe,
  Cpu,
  Copy,
  Check,
  RotateCcw,
  Pencil,
  Trash2,
  Volume2,
  VolumeX,
  ArrowDown,
  CloudSun,
  UserCheck,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { CodeBlock } from "./CodeBlock";
import { ChatMessageData } from "@/utils/GeminiClient";
import { SlideDeckViewer } from "./SlideDeckViewer";
import { VideoPlayerCard, AudioPlayerCard, ImageArtCard } from "./MediaGenerators";
import { sanitizeResponseText } from "@/utils/textSanitizer";
import { ChatHeader } from "./ChatHeader";
import { showSuccess, showError } from "@/utils/toast";
import { getModelConfig } from "@/utils/modelConfig";
import { validateAndSanitizeDisplayName } from "@/utils/profanityFilter";
import { NEXUS_USER_NAME_KEY, getStoredUser } from "@/utils/userStore";

export function MinimalInlineIndicator({ text }: { text?: string }) {
  return (
    <div className="inline-flex items-center gap-1.5 py-1 text-slate-400">
      <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse shrink-0" />
      <div className="flex items-center gap-1">
        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "0ms" }} />
        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "150ms" }} />
        <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-bounce" style={{ animationDelay: "300ms" }} />
      </div>
    </div>
  );
}

export function GenerationIndicatorBadge({
  commandType,
  text,
}: {
  commandType?: string;
  text?: string;
}) {
  return <MinimalInlineIndicator text={text} />;
}

export function GenerationSkeletonCard({ commandType }: { commandType?: string }) {
  return <MinimalInlineIndicator />;
}

const getModelBadgeLabel = (modelId?: string): string => {
  if (!modelId) return "Gemini 3.7 Flash";
  const config = getModelConfig(modelId);
  if (config && config.name) return config.name;
  const id = modelId.toLowerCase();
  if (id.includes("3.1-pro") || id.includes("pro-preview")) return "Gemini 3.1 Pro Preview";
  if (id.includes("2.5-pro")) return "Gemini 2.5 Pro";
  if (id.includes("1.5-pro")) return "Gemini 1.5 Pro";
  if (id.includes("2.5-flash")) return "Gemini 2.5 Flash";
  if (id.includes("3.1-flash-lite")) return "Gemini 3.1 Flash Lite";
  if (id.includes("3.6-flash")) return "Gemini 3.6 Flash";
  if (id.includes("gemini") || id.includes("3.7")) return "Gemini 3.7 Flash";
  if (id.includes("gpt-4o-mini")) return "GPT-4o Mini";
  if (id.includes("gpt-4o") || id.includes("openai")) return "GPT-4o";
  if (id.includes("claude-3-haiku")) return "Claude 3 Haiku";
  if (id.includes("claude") || id.includes("sonnet")) return "Claude 3.5 Sonnet";
  if (id.includes("deepseek-chat") || id.includes("v3")) return "DeepSeek V3";
  if (id.includes("deepseek") || id.includes("r1")) return "DeepSeek R1";
  if (id.includes("llama-3.1-8b")) return "Llama 3.1 8B";
  if (id.includes("llama")) return "Llama 3.3 70B";
  if (id.includes("grok-beta")) return "Grok Beta";
  if (id.includes("grok")) return "Grok 2";
  return modelId.includes("/") ? modelId.split("/")[1] : modelId;
};

interface ChatAreaProps {
  messages: ChatMessageData[];
  isGenerating: boolean;
  onSendPreset?: (prompt: string) => void;
  onSelectModel?: (modelId: string) => void;
  brandName?: string;
  sessionTitle?: string;
  selectedModel?: string;
  userEmail?: string;
  userName?: string;
  onUpdateUserName?: (name: string) => void;
  onOpenAuth?: () => void;
  onClearChat?: () => void;
  onRegenerateMessage?: (messageId: string) => void;
  onDeleteMessage?: (messageId: string) => void;
  onToggleArtifacts?: () => void;
  isArtifactsOpen?: boolean;
  artifactCount?: number;
}

const ROTATING_WELCOME_GREETINGS = [
  "How can I help you today?",
  "What would you like to create today?",
  "Ready to create something new?",
  "What's on your mind?",
  "What are we exploring today?",
  "Let's bring your ideas to life.",
];

export const ChatArea: React.FC<ChatAreaProps> = ({
  messages,
  isGenerating,
  onSendPreset,
  onSelectModel,
  brandName = "Nexus Plex",
  sessionTitle = "Active Agent Workspace",
  selectedModel = "gemini-3.7-flash",
  userEmail,
  userName,
  onUpdateUserName,
  onOpenAuth,
  onClearChat,
  onRegenerateMessage,
  onDeleteMessage,
  onToggleArtifacts,
  isArtifactsOpen = false,
  artifactCount = 0,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [greetingIndex, setGreetingIndex] = useState(0);

  // Check if custom user name is configured
  const [hasCustomName, setHasCustomName] = useState(() => {
    if (userName && userName.trim() && userName !== "User" && userName !== "Friend") return true;
    if (userEmail && userEmail.trim()) return true;
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(NEXUS_USER_NAME_KEY);
      if (stored && stored.trim() && stored !== "Friend" && stored !== "User") return true;
      const storedUser = getStoredUser();
      if (storedUser && (storedUser.name || storedUser.email)) return true;
    }
    return false;
  });

  const [inlineNameInput, setInlineNameInput] = useState("");
  const [inlineNameError, setInlineNameError] = useState("");

  useEffect(() => {
    if ((userName && userName.trim() && userName !== "User" && userName !== "Friend") || (userEmail && userEmail.trim())) {
      setHasCustomName(true);
    }
  }, [userName, userEmail]);

  useEffect(() => {
    const handleNameSync = () => {
      const stored = localStorage.getItem(NEXUS_USER_NAME_KEY);
      const storedUser = getStoredUser();
      const hasName = Boolean(
        (stored && stored.trim() && stored !== "Friend" && stored !== "User") ||
        (storedUser && (storedUser.name || storedUser.email)) ||
        (userName && userName.trim() && userName !== "User" && userName !== "Friend") ||
        (userEmail && userEmail.trim())
      );
      setHasCustomName(hasName);
    };
    window.addEventListener("nexus-user-name-updated", handleNameSync);
    window.addEventListener("nexus-user-auth-change", handleNameSync);
    return () => {
      window.removeEventListener("nexus-user-name-updated", handleNameSync);
      window.removeEventListener("nexus-user-auth-change", handleNameSync);
    };
  }, [userName, userEmail]);

  // Dynamic rotating greeting interval
  useEffect(() => {
    if (messages.length > 0) return;
    const timer = setInterval(() => {
      setGreetingIndex((prev) => (prev + 1) % ROTATING_WELCOME_GREETINGS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [messages.length]);

  const handleSaveInlineName = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setInlineNameError("");

    const validation = validateAndSanitizeDisplayName(inlineNameInput);
    if (!validation.isValid) {
      const err = validation.errorMessage || "Please enter a valid display name.";
      setInlineNameError(err);
      showError(err);
      return;
    }

    const clean = validation.sanitizedName;
    localStorage.setItem(NEXUS_USER_NAME_KEY, clean);
    setHasCustomName(true);
    if (onUpdateUserName) {
      onUpdateUserName(clean);
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("nexus-user-name-updated", { detail: { name: clean } }));
    }
    showSuccess(`Welcome, ${clean}!`);
  };

  const derivedFirstName = (userName && userName.trim() && userName !== "Guest Workspace User" ? userName.trim() : "there").split(" ")[0] || "there";
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const handleCopyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    showSuccess("Copied to clipboard!");
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleToggleSpeak = (id: string, text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      showError("Speech synthesis is not supported in this browser.");
      return;
    }
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
    } else {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(sanitizeResponseText(text));
      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);
      window.speechSynthesis.speak(utterance);
      setSpeakingId(id);
    }
  };

  const handleEditPrompt = (text: string) => {
    window.dispatchEvent(new CustomEvent("nexus-populate-prompt", { detail: { text } }));
    showSuccess("Prompt populated into editor");
  };

  const [isUserScrolledUp, setIsUserScrolledUp] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const prevMessagesLengthRef = useRef(messages.length);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const handleScroll = () => {
    if (!scrollRef.current) return;
    if (messages.length === 0) {
      setIsUserScrolledUp(false);
      setShowScrollButton(false);
      return;
    }
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    const distanceToBottom = scrollHeight - scrollTop - clientHeight;
    // Detect if user has manually scrolled up (more than 90px from bottom)
    const isScrolledUp = distanceToBottom > 90;
    setIsUserScrolledUp(isScrolledUp);
    setShowScrollButton(isScrolledUp);
  };

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior,
      });
      setIsUserScrolledUp(false);
      setShowScrollButton(false);
    }
  };

  // Auto-scroll on new message or stream chunk (pinned to bottom unless user scrolled up)
  useEffect(() => {
    if (!scrollRef.current) return;

    if (messages.length > prevMessagesLengthRef.current) {
      // New user message or AI response initiated: reset scroll lock & scroll to bottom
      setIsUserScrolledUp(false);
      setShowScrollButton(false);
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
      });
    } else if (isGenerating && !isUserScrolledUp) {
      // Real-time stream generation: pin to bottom seamlessly as new tokens stream in
      requestAnimationFrame(() => {
        if (scrollRef.current && !isUserScrolledUp) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
      });
    }

    prevMessagesLengthRef.current = messages.length;
  }, [messages, isGenerating, isUserScrolledUp]);

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden relative">
      {/* Subtle Top-Center Ambient Glow Aura */}
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[280px] bg-gradient-to-b from-indigo-500/10 via-purple-500/5 to-transparent blur-3xl -z-10 rounded-full" />

      {/* Top Workspace Action Header with Export Dropdown & Artifact Canvas Toggle */}
      <ChatHeader
        sessionTitle={sessionTitle}
        messages={messages}
        selectedModel={selectedModel}
        userEmail={userEmail}
        onClearChat={onClearChat}
        onToggleArtifacts={onToggleArtifacts}
        isArtifactsOpen={isArtifactsOpen}
        artifactCount={artifactCount}
      />

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-scroll overscroll-y-contain px-4 py-6 space-y-6 scrollbar-thin transition-colors chat-workspace-scroll"
        style={{
          flex: "1 1 0%",
          overflowY: "scroll",
          WebkitOverflowScrolling: "touch",
          overscrollBehaviorY: "contain",
          minHeight: 0,
          touchAction: "pan-y",
          paddingBottom: "calc(5rem + env(safe-area-inset-bottom, 0px))",
          backgroundColor: "var(--app-bg)",
          color: "var(--app-text)",
          willChange: "transform",
          transform: "translateZ(0)",
        }}
      >
        {/* Sleek Minimalist Gemini/Claude-Style Welcome Screen with Rotating Greetings & Inline Onboarding */}
        <AnimatePresence mode="wait">
          {messages.length === 0 && (
            <motion.div
              key="empty-state"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="max-w-xl mx-auto my-8 md:my-16 text-center space-y-6 px-4"
            >
              {/* Centered Glowing Hero Badge */}
              <div className="space-y-3">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-600 text-white shadow-xl shadow-cyan-500/20 mb-1 animate-in zoom-in-95">
                  <Sparkles className="w-7 h-7" />
                </div>
                <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight">
                  <span className="bg-gradient-to-r from-cyan-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">
                    Hello, {derivedFirstName}
                  </span>
                </h1>

                {/* Smooth Rotating Greeting Carousel */}
                <div className="h-10 flex items-center justify-center overflow-hidden">
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={greetingIndex}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.35, ease: "easeInOut" }}
                      className="text-lg md:text-2xl font-semibold text-slate-300 max-w-md mx-auto leading-relaxed"
                    >
                      {ROTATING_WELCOME_GREETINGS[greetingIndex]}
                    </motion.p>
                  </AnimatePresence>
                </div>
              </div>

              {/* Strict Centered Onboarding Gate Card */}
              {!hasCustomName && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.25 }}
                  className="max-w-md mx-auto p-5 sm:p-6 rounded-2xl border text-left shadow-2xl space-y-4 backdrop-blur-xl"
                  style={{
                    backgroundColor: "var(--app-panel)",
                    borderColor: "var(--app-accent-border)",
                  }}
                >
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                      Workspace Onboarding
                    </span>
                  </div>

                  <div>
                    <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                      Welcome! What should we call you before we start?
                    </h2>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      Enter your preferred display name or continue with Google to unlock prompt inputs and personalize your conversations.
                    </p>
                  </div>

                  <form onSubmit={handleSaveInlineName} className="space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          autoFocus
                          value={inlineNameInput}
                          onChange={(e) => {
                            setInlineNameInput(e.target.value);
                            if (inlineNameError) setInlineNameError("");
                          }}
                          placeholder="Enter your display name (e.g. Alex)..."
                          maxLength={32}
                          className="flex-1 px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border bg-slate-900/80 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-400 focus:border-cyan-400 transition-all touch-manipulation font-medium"
                          style={{ borderColor: inlineNameError ? "#f43f5e" : "var(--app-border)" }}
                        />
                        <button
                          type="submit"
                          disabled={!inlineNameInput.trim()}
                          className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white shadow-lg shadow-cyan-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-1.5 touch-manipulation shrink-0 cursor-pointer"
                        >
                          <span>Continue</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {inlineNameError && (
                        <div className="flex items-center gap-1.5 text-xs text-rose-400 pt-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{inlineNameError}</span>
                        </div>
                      )}
                    </div>
                  </form>

                  {onOpenAuth && (
                    <div className="pt-1">
                      <div className="relative flex items-center justify-center my-2">
                        <div className="border-t w-full border-slate-700/50" />
                        <span className="bg-[var(--app-panel)] px-2 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                          or
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={onOpenAuth}
                        className="w-full py-2.5 px-4 rounded-xl border border-slate-700/80 hover:border-slate-600 bg-slate-800/50 hover:bg-slate-800 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2.5 transition-all shadow-sm touch-manipulation cursor-pointer"
                      >
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                          <path
                            fill="#4285F4"
                            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                          />
                        </svg>
                        <span>Sign In with Google or Magic Link</span>
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Messages Stream Container (Max-Width Constrained like Gemini) */}
        <div className="max-w-3xl mx-auto space-y-6">
          <AnimatePresence initial={false}>
            {messages.filter(Boolean).map((msg, index) => {
              const isUser = msg?.sender === "user";
              const isCurrentlyGenerating = !isUser && (msg?.isStreaming || (isGenerating && index === messages.length - 1));
              const msgText = typeof msg?.text === "string" ? msg.text : "";
              const hasNoContentYet = !msgText.trim() && !msg?.generatedImage && !msg?.generatedVideo && !msg?.generatedAudio && !msg?.generatedSlideDeck;

              return (
                <motion.div
                  key={msg?.id || `msg_${index}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  className={`flex items-start gap-3.5 ${
                    isUser ? "flex-row-reverse" : "flex-row"
                  }`}
                >
                  {/* Avatar */}
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold text-xs shadow-md ${
                      isUser
                        ? "bg-[#1E2638] text-[#E2E8F0] border border-[#1E2638]"
                        : "bg-gradient-to-tr from-[#06B6D4] to-[#8B5CF6] text-white shadow-[#06B6D4]/20"
                    }`}
                  >
                    {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>

                  {/* Message Content Bubble */}
                  <div
                    className={`flex flex-col min-w-0 ${
                      isUser
                        ? "max-w-[88%] sm:max-w-[78%] bg-[#1E2638] text-white border border-[#1E2638] rounded-2xl rounded-tr-none p-3.5 sm:p-4 text-xs sm:text-sm leading-relaxed shadow-sm break-words"
                        : "w-full max-w-full bg-transparent text-[#E2E8F0] border-transparent p-0 shadow-none text-xs sm:text-sm leading-relaxed"
                    } ${isCurrentlyGenerating ? "border-[#06B6D4]/40" : ""}`}
                  >
                    {/* Sender Header */}
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 mb-1.5 gap-2">
                      <div className="flex items-center gap-2">
                        <span className={isUser ? "text-[#06B6D4]" : "text-[#8B5CF6]"}>
                          {isUser ? "You" : brandName}
                        </span>
                        {!isUser && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#131A2A] border border-[#1E2638] text-slate-300">
                            {getModelBadgeLabel(msg?.modelUsed || selectedModel)}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] opacity-70 shrink-0">{msg?.timestamp || ""}</span>
                    </div>

                    {/* Minimal Inline Indicator while generation starts or has no content yet */}
                    {isCurrentlyGenerating && hasNoContentYet && (
                      <MinimalInlineIndicator />
                    )}

                    {/* File Attachment Previews */}
                    {msg?.files && msg.files.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-3">
                        {msg.files.map((file, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-2 p-2 rounded-xl bg-[#080B11] border border-[#1E2638] max-w-xs"
                          >
                            {file?.type?.startsWith("image/") ? (
                              <img
                                src={file.dataUrl}
                                alt={file.name}
                                className="w-12 h-12 object-cover rounded-lg border border-[#1E2638]"
                              />
                            ) : (
                              <FileText className="w-8 h-8 text-[#06B6D4] shrink-0" />
                            )}
                            <span className="text-xs text-white truncate">{file?.name || "attachment"}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Markdown / Text Body or Universal Error Action Card */}
                    {(() => {
                      const trimmed = msgText.trim();
                      if (!trimmed) return null;

                      const isRawError =
                        msg?.isError ||
                        trimmed.startsWith("⚠️") ||
                        trimmed.startsWith('{ "error"') ||
                        trimmed.startsWith('{"error"') ||
                        trimmed.startsWith("Error: {") ||
                        trimmed.includes('"error":') ||
                        trimmed.includes("API key missing") ||
                        trimmed.includes("NOT_FOUND") ||
                        trimmed.includes("404") ||
                        trimmed.includes("503") ||
                        trimmed.includes("429") ||
                        trimmed.includes("RESOURCE_EXHAUSTED") ||
                        trimmed.includes("UNAVAILABLE");

                      if (isRawError) {
                        let statusTitle = "⚠️ AI Request Stream Interrupted";
                        let explanation = "The selected model endpoint encountered a temporary connection, key, or network issue.";

                        if (trimmed.includes("API key missing") || trimmed.includes("invalid")) {
                          statusTitle = "🔑 API Key Missing or Invalid";
                          explanation = "Please check your API key configuration in Settings or switch to a free model.";
                        } else if (trimmed.includes("404") || trimmed.includes("NOT_FOUND") || trimmed.includes("no longer available")) {
                          statusTitle = "⚠️ Model Endpoint Deprecated (404)";
                          explanation = "The requested model endpoint is unavailable. Please select Gemini 1.5 Flash or Pro.";
                        } else if (trimmed.includes("429") || trimmed.includes("RESOURCE_EXHAUSTED")) {
                          statusTitle = "⚡ Rate Limit Exceeded (429)";
                          explanation = "The model endpoint reached capacity. Switch to Gemini 1.5 Flash or Free Open Source.";
                        } else if (trimmed.includes("503") || trimmed.includes("UNAVAILABLE")) {
                          statusTitle = "⚡ Server Busy / Service Unavailable (503)";
                          explanation = "The upstream AI service is temporarily overloaded. Retry or switch models.";
                        }

                        try {
                          const cleanJson = trimmed.replace(/^Error:\s*/, "");
                          const parsed = JSON.parse(cleanJson);
                          if (parsed.error?.message) {
                            explanation = parsed.error.message;
                          } else if (typeof parsed.error === "string") {
                            explanation = parsed.error;
                          }
                        } catch {
                          if (trimmed.startsWith("⚠️")) {
                            explanation = trimmed.replace(/^⚠️\s*(Error:)?\s*/, "");
                          }
                        }

                        return (
                          <div className="p-4 my-2 rounded-2xl bg-[#16121D] border border-rose-500/40 text-rose-200 text-xs space-y-3 shadow-2xl">
                            <div className="flex items-center gap-2 font-extrabold text-rose-400 text-sm">
                              <Zap className="w-4 h-4 text-rose-400 shrink-0 animate-pulse" />
                              <span>{statusTitle}</span>
                            </div>
                            <p className="leading-relaxed opacity-90 text-xs text-rose-200/90">{explanation}</p>

                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              {onRegenerateMessage && (
                                <button
                                  type="button"
                                  onClick={() => onRegenerateMessage(msg.id)}
                                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs border border-indigo-400/40 transition-all flex items-center gap-1.5 shadow-md hover:shadow-indigo-500/20"
                                >
                                  <RotateCcw className="w-3.5 h-3.5 text-indigo-100" /> Retry Request
                                </button>
                              )}

                              {onSelectModel && onSendPreset && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectModel("gemini-3.7-flash");
                                    onSendPreset("Please retry with Gemini 3.7 Flash.");
                                  }}
                                  className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 font-bold text-xs border border-rose-500/40 transition-colors flex items-center gap-1.5 shadow-sm"
                                >
                                  <Zap className="w-3.5 h-3.5 text-rose-300" /> Retry with Gemini 3.7 Flash
                                </button>
                              )}

                              {onSelectModel && onSendPreset && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onSelectModel("llama-3.3-free");
                                    onSendPreset("Please process request using the 100% Free Open Source model.");
                                  }}
                                  className="px-3.5 py-2 rounded-xl bg-[#06B6D4]/20 hover:bg-[#06B6D4]/30 text-[#06B6D4] font-bold text-xs border border-[#06B6D4]/40 transition-colors flex items-center gap-1.5 shadow-sm"
                                >
                                  <Globe className="w-3.5 h-3.5 text-[#06B6D4]" /> Switch to Free Open Source
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div className="markdown-body prose prose-invert max-w-none text-sm text-[#E2E8F0] leading-relaxed">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              code({ inline, className, children, ...props }: { inline?: boolean; className?: string; children?: React.ReactNode }) {
                                const match = /language-(\w+)/.exec(className || "");
                                const codeString = String(children || "").replace(/\n$/, "");
                                if (!inline && match) {
                                  return <CodeBlock language={match[1]} code={codeString} />;
                                }

                                const isClickablePrompt =
                                  codeString.startsWith('"') &&
                                  codeString.endsWith('"') &&
                                  codeString.length > 8 &&
                                  onSendPreset;

                                if (isClickablePrompt) {
                                  const cleanPrompt = codeString.slice(1, -1);
                                  return (
                                    <button
                                      type="button"
                                      onClick={() => onSendPreset(cleanPrompt)}
                                      className="inline-flex items-center gap-1.5 my-1 px-2.5 py-1 rounded-lg bg-[#06B6D4]/10 hover:bg-[#06B6D4]/20 text-[#06B6D4] text-xs font-mono border border-[#06B6D4]/30 transition-all hover:scale-[1.02] cursor-pointer shadow-sm text-left group"
                                      title="Click to run this prompt immediately in Nexus Plex"
                                    >
                                      <span>{codeString}</span>
                                      <Zap className="w-3 h-3 text-[#06B6D4] opacity-70 group-hover:opacity-100 shrink-0" />
                                    </button>
                                  );
                                }

                                return (
                                  <code
                                    className="bg-[#080B11] text-[#06B6D4] px-1.5 py-0.5 rounded text-xs font-mono border border-[#1E2638]"
                                    {...props}
                                  >
                                    {children}
                                  </code>
                                );
                              },
                            }}
                          >
                            {sanitizeResponseText(msgText)}
                          </ReactMarkdown>
                        </div>
                      );
                    })()}

                    {/* Generated Slide Deck Presentation */}
                    {msg?.generatedSlideDeck && (
                      <SlideDeckViewer
                        title={msg.generatedSlideDeck.title}
                        description={msg.generatedSlideDeck.description}
                        slides={msg.generatedSlideDeck.slides}
                      />
                    )}

                    {/* Generated Video Player */}
                    {msg?.generatedVideo && (
                      <VideoPlayerCard
                        prompt={msg.generatedVideo.prompt}
                        videoUrl={msg.generatedVideo.videoUrl}
                        animatedUrl={msg.generatedVideo.animatedUrl}
                        seed={msg.generatedVideo.seed}
                        aspectRatio={msg.generatedVideo.aspectRatio}
                        durationSeconds={msg.generatedVideo.durationSeconds}
                        motion={msg.generatedVideo.motion}
                        fps={msg.generatedVideo.fps}
                        model={msg.generatedVideo.model}
                        status={msg.generatedVideo.status}
                        progress={msg.generatedVideo.progress}
                        stage={msg.generatedVideo.stage}
                      />
                    )}

                    {/* Generated Audio Synth Track */}
                    {msg?.generatedAudio && (
                      <AudioPlayerCard
                        prompt={msg.generatedAudio.prompt}
                        audioUrl={msg.generatedAudio.audioUrl || msg.generatedAudio.url}
                        genre={msg.generatedAudio.genre}
                        bpm={msg.generatedAudio.bpm || msg.generatedAudio.tempo}
                        tempo={msg.generatedAudio.tempo || msg.generatedAudio.bpm}
                        mood={msg.generatedAudio.mood}
                        keyScale={msg.generatedAudio.key}
                        durationSeconds={msg.generatedAudio.durationSeconds}
                        model={msg.generatedAudio.model}
                        seed={msg.generatedAudio.seed}
                      />
                    )}

                    {/* Generated Image Art Card */}
                    {msg?.generatedImage && (
                      <ImageArtCard
                        prompt={msg.generatedImage.prompt}
                        imageUrl={msg.generatedImage.url}
                        model={msg.generatedImage.model}
                      />
                    )}

                    {/* Message Action Toolbar */}
                    <div className="mt-3 pt-2 border-t border-slate-800/40 flex items-center justify-between text-[11px] text-slate-400">
                      <div className="flex items-center gap-2">
                        {msg?.commandType && (
                          <span className="px-2 py-0.5 rounded-full bg-[#06B6D4]/10 text-[#06B6D4] border border-[#06B6D4]/30 text-[10px] font-mono">
                            {msg.commandType}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {/* Speak / TTS Button */}
                        <button
                          type="button"
                          onClick={() => handleToggleSpeak(msg.id, msgText)}
                          className="p-1.5 rounded-lg hover:bg-slate-800/80 hover:text-white transition-colors flex items-center gap-1"
                          title={speakingId === msg.id ? "Stop reading" : "Read aloud"}
                        >
                          {speakingId === msg.id ? (
                            <VolumeX className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5 text-slate-400" />
                          )}
                        </button>

                        {/* Copy Button */}
                        <button
                          type="button"
                          onClick={() => handleCopyText(msg.id, msgText)}
                          className="p-1.5 rounded-lg hover:bg-slate-800/80 hover:text-white transition-colors flex items-center gap-1"
                          title="Copy message"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-slate-400" />
                          )}
                          {copiedId === msg.id && <span className="text-[10px] text-emerald-400 font-bold">Copied!</span>}
                        </button>

                        {/* Edit Prompt Button (User messages) */}
                        {isUser && (
                          <button
                            type="button"
                            onClick={() => handleEditPrompt(msgText)}
                            className="p-1.5 rounded-lg hover:bg-slate-800/80 hover:text-white transition-colors flex items-center gap-1"
                            title="Edit prompt in input editor"
                          >
                            <Pencil className="w-3.5 h-3.5 text-cyan-400" />
                          </button>
                        )}

                        {/* Regenerate / Retry Button (AI responses or latest user query) */}
                        {onRegenerateMessage && (!isUser || index === messages.length - 1) && (
                          <button
                            type="button"
                            onClick={() => onRegenerateMessage(msg.id)}
                            className="p-1.5 rounded-lg hover:bg-slate-800/80 hover:text-white transition-colors flex items-center gap-1 text-purple-400 hover:text-purple-300"
                            title="Regenerate AI response for this prompt"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Delete Message Button */}
                        {onDeleteMessage && (
                          <button
                            type="button"
                            onClick={() => onDeleteMessage(msg.id)}
                            className="p-1.5 rounded-lg hover:bg-slate-800/80 hover:text-rose-400 transition-colors"
                            title="Delete message from thread"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-rose-400/80" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {/* End of messages scroll anchor */}
          <div ref={messagesEndRef} className="h-2 shrink-0 pointer-events-none" />
        </div>
      </div>

      {/* Floating Scroll to Bottom Button */}
      <AnimatePresence>
        {showScrollButton && messages.length > 0 && (
          <motion.button
            initial={{ opacity: 0, y: 15, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.9 }}
            transition={{ duration: 0.2 }}
            type="button"
            onClick={() => scrollToBottom("smooth")}
            className="absolute bottom-24 right-4 sm:right-8 md:right-10 z-20 px-3.5 py-2 rounded-full bg-[#111622]/90 backdrop-blur-md border border-[#06B6D4]/50 text-[#06B6D4] hover:text-white hover:bg-[#06B6D4]/20 shadow-xl shadow-cyan-950/60 font-bold text-xs flex items-center gap-2 transition-all group cursor-pointer touch-manipulation"
            title="Scroll to bottom of conversation"
          >
            <ArrowDown className="w-4 h-4 text-[#06B6D4] group-hover:translate-y-0.5 transition-transform" />
            <span>Scroll to bottom</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};
