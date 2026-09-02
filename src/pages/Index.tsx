import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Sidebar, ChatSession } from "@/components/Sidebar";
import { ChatArea } from "@/components/ChatArea";
import { BottomDock } from "@/components/BottomDock";
import { SettingsModal } from "@/components/SettingsModal";
import { ModelSelector } from "@/components/ModelSelector";
import { ThemeSelector } from "@/components/ThemeSelector";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { AuthModal, UserProfile } from "@/components/AuthModal";
import { DisplayNameModal } from "@/components/DisplayNameModal";
import {
  getStoredUser,
  saveUser,
  clearUser,
  purgeAllUserDataAndLocalState,
  getStoredUserName,
  NEXUS_USER_NAME_KEY,
  isPreviewEnvironment,
  createStandardPreviewUser,
} from "@/utils/userStore";
import {
  auth,
  mapFirebaseUserToProfile,
  signOutFirebase,
  getUserProfileFromFirestore,
  subscribeUserSessions,
  saveSessionToFirestore,
  deleteSessionFromFirestore,
  clearAllUserSessionsFromFirestore,
  subscribeSessionMessages,
  saveMessagesToFirestore,
  checkRedirectResult,
  completeMagicLinkSignIn,
  signInWithGoogle,
} from "@/lib/firebase";
import {
  loadUserSessionsFromStorage,
  saveUserSessionsToStorage,
  deleteSessionFromStorage,
  clearAllSessionsFromStorage,
  createDefaultSession,
  sanitizeChatSessions,
} from "@/utils/chatStore";
import { getStoredApiKeys, saveStoredApiKeys } from "@/utils/apiKeyStore";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { OnboardingScreen } from "@/components/OnboardingScreen";
import { LiveVoiceModal } from "@/components/LiveVoiceModal";
import { Header } from "@/components/Header";
import { getStoredTheme, applyTheme } from "@/utils/theme";
import {
  ChatMessageData,
  streamChatResponse,
  generateImageClient,
  generateVideoClient,
  generatePptClient,
} from "@/utils/GeminiClient";
import { detectIntent } from "@/utils/intentDetection";
import { generateImage } from "@/utils/imageEngine";
import { generateAudio } from "@/utils/audioGeneration";
import { generateMusicTrack } from "@/utils/musicEngine";
import { generateSmartTitle } from "@/utils/titleGenerator";
import { resolveVisionModel } from "@/utils/visionEngine";
import { showSuccess, showError } from "@/utils/toast";
import { extractUrls, scrapeWebUrl, formatScrapedContext } from "@/utils/urlScraper";
import { checkCapabilityQuery } from "@/utils/capabilityRouter";
import { CapabilitiesModal } from "@/components/CapabilitiesModal";
import { ExportModal } from "@/components/ExportModal";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { NexusWorkspaceToolsModal } from "@/components/NexusWorkspaceToolsModal";
import { FallbackApiKeyModal } from "@/components/FallbackApiKeyModal";
import { ArtifactPanel, extractArtifactsFromMessages } from "@/components/ArtifactPanel";
import { initGeoWeather } from "@/utils/geoWeatherService";
import { Cpu, Sparkles, Menu, Zap, Settings, Key, Radio, LogOut, User, Plus, Compass } from "lucide-react";

const BRAND_NAME = "Nexus Plex";
const STORAGE_KEY = "ai_workspace_sessions_v3";
const AUTH_KEY = "ai_workspace_user_auth";

export default function Index() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>("");
  const [messagesMap, setMessagesMap] = useState<Record<string, ChatMessageData[]>>({});
  const [selectedModel, setSelectedModel] = useState<string>("gemini-3.7-flash");
  const selectedModelRef = useRef<string>(selectedModel);
  useEffect(() => {
    selectedModelRef.current = selectedModel;
  }, [selectedModel]);

  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  // Auto-adaptive sidebar: expanded on desktop (>= 768px), auto-hidden into drawer on mobile (< 768px)
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth >= 768;
    }
    return true;
  });

  // Responsive auto-adaptation listener for window resize
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsSidebarOpen(true);
      } else {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isWorkspaceToolsOpen, setIsWorkspaceToolsOpen] = useState<boolean>(false);
  const [isLiveVoiceOpen, setIsLiveVoiceOpen] = useState<boolean>(false);
  const [isCapabilitiesOpen, setIsCapabilitiesOpen] = useState<boolean>(false);
  const [isArtifactsOpen, setIsArtifactsOpen] = useState<boolean>(false);
  const [activeArtifactId, setActiveArtifactId] = useState<string | null>(null);
  const [exportSessionId, setExportSessionId] = useState<string | null>(null);

  // Automatic Fallback Key Pop-up & Prompt Retry State
  const [isFallbackKeyModalOpen, setIsFallbackKeyModalOpen] = useState<boolean>(false);
  const [fallbackProvider, setFallbackProvider] = useState<"gemini" | "openai" | "groq" | "openrouter" | "anthropic" | "xai">("gemini");
  const [pendingFailedPrompt, setPendingFailedPrompt] = useState<{
    prompt: string;
    files?: Array<{ name: string; type: string; dataUrl: string; textContent?: string }>;
    targetSessionId?: string;
    aiMsgId?: string;
  } | null>(null);

  // User Auth State
  const [user, setUser] = useState<UserProfile | null>(() => {
    if (typeof window !== "undefined") {
      const stored = getStoredUser();
      if (stored) return stored;
      const googleUser: UserProfile = {
        id: "usr_aarnav_session",
        displayName: "Aarnav",
        name: "Aarnav",
        email: "aarnav9soni@gmail.com",
        photoURL: "https://api.dicebear.com/7.x/bottts/svg?seed=Aarnav",
        avatar: "https://api.dicebear.com/7.x/bottts/svg?seed=Aarnav",
        isGuest: false,
        authProvider: "google",
        createdAt: new Date().toISOString(),
      };
      saveUser(googleUser);
      return googleUser;
    }
    return null;
  });
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isDisplayNameModalOpen, setIsDisplayNameModalOpen] = useState<boolean>(false);
  const [pendingNameUser, setPendingNameUser] = useState<UserProfile | null>(null);
  const [showProfileMenu, setShowProfileMenu] = useState<boolean>(false);

  // Pending prompt to execute automatically once user signs in
  const [pendingAuthPrompt, setPendingAuthPrompt] = useState<{
    text: string;
    files?: Array<{ name: string; type: string; dataUrl: string; textContent?: string }>;
  } | null>(null);
  const pendingAuthPromptRef = useRef<{
    text: string;
    files?: Array<{ name: string; type: string; dataUrl: string; textContent?: string }>;
  } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  const getUserStorageKey = (email?: string) => {
    if (!email || !email.trim()) return "workspace_user_guest";
    const sanitized = email.trim().toLowerCase().replace(/[^a-z0-9]/g, "_");
    return `workspace_user_${sanitized}`;
  };

  // Function to execute pending prompt after authentication completes
  const executePendingPromptRef = useRef<(userProfile?: UserProfile) => void>(() => {});
  executePendingPromptRef.current = (userProfile?: UserProfile) => {
    const pending = pendingAuthPromptRef.current;
    if (pending) {
      pendingAuthPromptRef.current = null;
      setPendingAuthPrompt(null);
      if (userProfile?.displayName || userProfile?.name) {
        showSuccess(`Welcome, ${userProfile.displayName || userProfile.name}! Sending your prompt now...`);
      }
      setTimeout(() => {
        handleSendMessage(pending.text, pending.files, userProfile);
      }, 100);
    }
  };
  const executePendingPrompt = (userProfile?: UserProfile) => {
    executePendingPromptRef.current(userProfile);
  };

  // 1. ROOT AUTH & STATE ENGINE (Instant Cache + Magic Link + OAuth Redirect + Firebase Observer)
  useEffect(() => {
    applyTheme(getStoredTheme());

    // 1. Check Magic Link Sign-In completion from URL
    completeMagicLinkSignIn()
      .then((res) => {
        if (res.user) {
          setUser(res.user);
          saveUser(res.user);
          setIsAuthLoading(false);
          showSuccess(`Welcome, ${res.user.name}!`);
        }
      })
      .catch((err) => console.warn("[MagicLink] verification check notice:", err));

    // 2. Check OAuth Redirect Result (Google)
    checkRedirectResult()
      .then((redirectUser) => {
        if (redirectUser) {
          setUser(redirectUser);
          saveUser(redirectUser);
          setIsAuthLoading(false);
          showSuccess(`Welcome, ${redirectUser.name}!`);
        }
      })
      .catch((err) => console.warn("[OAuth Redirect] check notice:", err));

    // 3. Check Local Storage First (Instant Zero-Flicker Load)
    const cachedUser = localStorage.getItem("nexus_user_session");
    if (cachedUser) {
      try {
        const parsed = JSON.parse(cachedUser);
        const profile: UserProfile = {
          displayName: parsed.displayName || parsed.name || "User",
          name: parsed.displayName || parsed.name || "User",
          email: parsed.email || "",
          photoURL: parsed.photoURL || parsed.avatar || "",
          avatar: parsed.photoURL || parsed.avatar || "",
          isGuest: parsed.isGuest !== undefined ? parsed.isGuest : false,
          authProvider: parsed.authProvider || (parsed.isGuest ? "guest" : "email"),
          id: parsed.id || parsed.uid || (parsed.isGuest ? "guest_user" : "nexus_user"),
        };
        setUser(profile);
        saveUser(profile);
        setIsAuthLoading(false);
        return;
      } catch (e) {
        localStorage.removeItem("nexus_user_session");
      }
    }

    // 4. Firebase Observer Fallback
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        const activeProfile = mapFirebaseUserToProfile(firebaseUser);
        setUser(activeProfile);
        saveUser(activeProfile);
        localStorage.setItem("nexus_user_session", JSON.stringify(activeProfile));
      }
      setIsAuthLoading(false);
    });

    // Trigger background Geolocation & live weather detection
    initGeoWeather().catch((err) => console.log("[GeoWeather] Initial request:", err));

    const handleFallbackFailedEvent = (e: any) => {
      const detail = e.detail;
      const curModel = selectedModelRef.current || "gemini-3.7-flash";
      const prov = detail?.provider || (curModel.startsWith("groq") ? "groq" : curModel.startsWith("open") ? "openrouter" : "gemini");
      setFallbackProvider(prov);
      setIsFallbackKeyModalOpen(true);
    };

    const handleUserAuthChange = (e: any) => {
      if (e.detail?.user !== undefined) {
        setUser(e.detail.user);
      }
    };

    const handleSessionTitleChange = (e: any) => {
      if (e.detail?.sessionId && e.detail?.title) {
        const { sessionId, title } = e.detail;
        setSessions((prev) =>
          prev.map((s) => (s.id === sessionId ? { ...s, title } : s))
        );
      }
    };

    window.addEventListener("nexus-fallback-key-failed" as any, handleFallbackFailedEvent);
    window.addEventListener("nexus-user-auth-change" as any, handleUserAuthChange);
    window.addEventListener("nexus-session-title-updated" as any, handleSessionTitleChange);

    return () => {
      unsubscribe();
      window.removeEventListener("nexus-fallback-key-failed" as any, handleFallbackFailedEvent);
      window.removeEventListener("nexus-user-auth-change" as any, handleUserAuthChange);
      window.removeEventListener("nexus-session-title-updated" as any, handleSessionTitleChange);
    };
  }, []);

  // Real-time Firestore synchronization for authenticated users
  useEffect(() => {
    if (!user || user.authProvider === "guest" || !user.id) return;

    const unsubSessions = subscribeUserSessions(user.id, (remoteSessions) => {
      if (Array.isArray(remoteSessions) && remoteSessions.length > 0) {
        const sanitized = sanitizeChatSessions(remoteSessions);
        setSessions(sanitized);
        setActiveSessionId((curr) => {
          if (!curr || !sanitized.some((s) => s.id === curr)) {
            return sanitized[0]?.id || "";
          }
          return curr;
        });
      }
    });

    return () => {
      unsubSessions();
    };
  }, [user]);

  // Real-time message subscription for active session from Firestore
  useEffect(() => {
    if (!user || user.authProvider === "guest" || !user.id || !activeSessionId) return;

    const unsubMessages = subscribeSessionMessages(user.id, activeSessionId, (remoteMessages) => {
      if (remoteMessages && remoteMessages.length > 0 && !isGenerating) {
        setMessagesMap((prev) => ({
          ...prev,
          [activeSessionId]: remoteMessages,
        }));
      }
    });

    return () => {
      unsubMessages();
    };
  }, [user, activeSessionId, isGenerating]);

  // When user changes, load partitioned sessions & messages for that account
  useEffect(() => {
    const { sessions: initialSessions, messagesMap: initialMsgs } = loadUserSessionsFromStorage(user?.email);
    setSessions(initialSessions);
    setMessagesMap(initialMsgs);
    setActiveSessionId(initialSessions[0]?.id || "");
  }, [user?.email]);

  // Save user-partitioned sessions & messages to localStorage and Firestore
  useEffect(() => {
    if (sessions.length > 0) {
      saveUserSessionsToStorage(user?.email, sessions, messagesMap);
    }

    // Persist sessions to Cloud Firestore if logged in
    if (user && user.authProvider !== "guest" && user.id && sessions.length > 0) {
      sessions.forEach((s) => {
        if (s && s.id) {
          saveSessionToFirestore(user.id, s).catch(() => {});
        }
      });
    }
  }, [sessions, messagesMap, user]);

  // Persist messages to Cloud Firestore whenever generated/updated and not streaming
  useEffect(() => {
    if (!user || user.authProvider === "guest" || !user.id || !activeSessionId || isGenerating) return;
    const currentMsgs = messagesMap[activeSessionId];
    if (currentMsgs && currentMsgs.length > 0) {
      saveMessagesToFirestore(user.id, activeSessionId, currentMsgs);
    }
  }, [messagesMap, activeSessionId, isGenerating, user]);

  const handleLogin = async (profile: UserProfile) => {
    setSessions([]);
    setMessagesMap({});
    setActiveSessionId("");

    let updatedProfile = profile;
    let hasAnyApiKey = false;

    if (profile.id && profile.authProvider !== "guest") {
      try {
        const remoteDoc = await getUserProfileFromFirestore(profile.id);
        if (remoteDoc) {
          updatedProfile = {
            ...updatedProfile,
            ...remoteDoc,
          };

          const extractedKeys: any = {};
          if (remoteDoc.geminiApiKey) extractedKeys.gemini = remoteDoc.geminiApiKey;
          if (remoteDoc.openAiApiKey) extractedKeys.openai = remoteDoc.openAiApiKey;
          if (remoteDoc.groqApiKey) extractedKeys.groq = remoteDoc.groqApiKey;
          if (remoteDoc.openRouterApiKey) extractedKeys.openrouter = remoteDoc.openRouterApiKey;
          if (remoteDoc.anthropicApiKey) extractedKeys.anthropic = remoteDoc.anthropicApiKey;
          if (remoteDoc.xaiApiKey) extractedKeys.xai = remoteDoc.xaiApiKey;
          if (remoteDoc.apiKeys) {
            Object.assign(extractedKeys, remoteDoc.apiKeys);
          }

          if (Object.keys(extractedKeys).length > 0) {
            saveStoredApiKeys(extractedKeys, profile.email, remoteDoc.keyStatuses);
          }
        }

        const userKeys = getStoredApiKeys(profile.email);
        hasAnyApiKey = Boolean(
          userKeys.gemini ||
          userKeys.openai ||
          userKeys.anthropic ||
          userKeys.xai ||
          userKeys.groq ||
          userKeys.openrouter
        );
      } catch (err) {
        console.warn("[Firestore] Login profile fetch error:", err);
      }
    }

    const customDisplayName = getStoredUserName();
    if (customDisplayName) {
      updatedProfile.name = customDisplayName;
    } else if (updatedProfile.name && updatedProfile.name.trim()) {
      localStorage.setItem(NEXUS_USER_NAME_KEY, updatedProfile.name.trim());
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("nexus-user-name-updated", { detail: { name: updatedProfile.name.trim() } }));
      }
    }

    setUser(updatedProfile);
    saveUser(updatedProfile);
    setIsAuthModalOpen(false);

    if (!customDisplayName && (!updatedProfile.name || updatedProfile.name === "User" || updatedProfile.name === "Friend")) {
      setPendingNameUser(updatedProfile);
      setIsDisplayNameModalOpen(true);
    } else {
      showSuccess(`Welcome, ${updatedProfile.name}!`);
      // Dispatch pending prompt if one was waiting for login
      executePendingPrompt(updatedProfile);

      // Prompt Google authenticated users if no API key is saved in Firestore/profile
      if (updatedProfile.authProvider === "google" && !hasAnyApiKey && !pendingAuthPromptRef.current) {
        setIsSettingsOpen(true);
      }
    }
  };

  // 2. PURE FIREBASE AUTH (GOOGLE, APPLE) HANDLERS
  const handleGoogleSignIn = async () => {
    const res = await signInWithGoogle();
    if (res.user) {
      setUser(res.user);
      saveUser(res.user);
      localStorage.setItem("nexus_user_session", JSON.stringify(res.user));
      showSuccess(`Welcome, ${res.user.displayName || res.user.name}!`);
      executePendingPrompt(res.user);
    } else if (res.error) {
      showError(res.error.message);
    }
  };

  const handleSignOut = async () => {
    localStorage.removeItem("nexus_user_session");
    localStorage.removeItem("nexus_user_profile");
    try {
      await signOut(auth);
    } catch (_) {}
    clearUser();
    setUser(null);
    setShowProfileMenu(false);
    showSuccess("Signed out successfully");
  };

  // Create a new Chat Session
  const createNewSession = () => {
    const newSession = createDefaultSession();
    setSessions((prev) => {
      const sanitized = sanitizeChatSessions(prev);
      return [newSession, ...sanitized];
    });
    setActiveSessionId(newSession.id);
    setMessagesMap((prev) => ({
      ...prev,
      [newSession.id]: [],
    }));
  };

  // Select existing session
  const handleSelectSession = (id: string) => {
    if (isGenerating && abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsGenerating(false);
    }
    setActiveSessionId(id);
  };

  // Delete single session cleanly without throwing errors or leaving ghosts
  const handleDeleteSession = (id: string) => {
    if (!id) return;

    // Delete from storage & legacy keys
    const { updatedSessions, updatedMessagesMap } = deleteSessionFromStorage(id, user?.email);

    if (user && user.authProvider !== "guest" && user.id) {
      deleteSessionFromFirestore(user.id, id).catch(() => {});
    }

    if (updatedSessions.length === 0) {
      const freshSession = createDefaultSession();
      const freshMap = { [freshSession.id]: [] };
      saveUserSessionsToStorage(user?.email, [freshSession], freshMap);
      setSessions([freshSession]);
      setMessagesMap(freshMap);
      setActiveSessionId(freshSession.id);
    } else {
      setSessions(updatedSessions);
      setMessagesMap(updatedMessagesMap);
      if (activeSessionId === id) {
        setActiveSessionId(updatedSessions[0].id);
      }
    }
    showSuccess("Session deleted");
  };

  // Clear all sessions for active account cleanly and atomically
  const handleClearAll = () => {
    if (user && user.authProvider !== "guest" && user.id) {
      clearAllUserSessionsFromFirestore(user.id).catch(() => {});
    }

    const { initialSession, initialMessagesMap } = clearAllSessionsFromStorage(user?.email);
    setSessions([initialSession]);
    setMessagesMap(initialMessagesMap);
    setActiveSessionId(initialSession.id);
    showSuccess("Chat history cleared for active account");
  };

  // Delete single message or pair
  const handleDeleteSingleMessage = (msgId: string) => {
    if (!activeSessionId) return;
    setMessagesMap((prev) => {
      const sessionMsgs = prev[activeSessionId] || [];
      const targetIdx = sessionMsgs.findIndex((m) => m.id === msgId);
      if (targetIdx === -1) return prev;

      const targetMsg = sessionMsgs[targetIdx];
      const newMsgs = [...sessionMsgs];

      if (targetMsg.sender === "user") {
        if (targetIdx + 1 < newMsgs.length && newMsgs[targetIdx + 1].sender !== "user") {
          newMsgs.splice(targetIdx, 2);
        } else {
          newMsgs.splice(targetIdx, 1);
        }
      } else {
        newMsgs.splice(targetIdx, 1);
      }

      return {
        ...prev,
        [activeSessionId]: newMsgs,
      };
    });
    showSuccess("Message removed from thread");
  };

  // Regenerate Assistant response
  const handleRegenerateMessage = async (msgId: string) => {
    if (!activeSessionId || isGenerating) return;

    try {
      const sessionMsgs = messagesMap[activeSessionId] || [];
      const targetIdx = sessionMsgs.findIndex((m) => m?.id === msgId);
      if (targetIdx === -1) return;

      let userPrompt = "";
      let cutIdx = targetIdx;

      if (sessionMsgs[targetIdx]?.sender === "user") {
        userPrompt = sessionMsgs[targetIdx]?.text || "";
        cutIdx = targetIdx + 1;
      } else {
        const prevUserMsg = sessionMsgs.slice(0, targetIdx).reverse().find((m) => m?.sender === "user");
        if (prevUserMsg) {
          userPrompt = prevUserMsg.text || "";
        }
        cutIdx = targetIdx;
      }

      if (!userPrompt.trim()) {
        showError("No preceding user prompt found to regenerate.");
        return;
      }

      const updatedHistory = sessionMsgs.slice(0, cutIdx);
      const timestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const aiMsgId = `ai_${Date.now()}`;
      const targetSessId = activeSessionId;

      const aiMsgPlaceholder: ChatMessageData = {
        id: aiMsgId,
        sender: "assistant",
        text: "",
        timestamp,
        modelUsed: selectedModel,
        isStreaming: true,
      };

      setMessagesMap((prev) => ({
        ...prev,
        [targetSessId]: [...updatedHistory, aiMsgPlaceholder],
      }));

      setIsGenerating(true);
      showSuccess("Regenerating AI response...");

      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      let regenChunkBuffer = "";
      let regenRafId: number | null = null;

      const flushRegenBuffer = () => {
        if (regenChunkBuffer.length > 0) {
          const textToFlush = regenChunkBuffer;
          regenChunkBuffer = "";
          setMessagesMap((prev) => {
            const sMsgs = prev[targetSessId] || [];
            return {
              ...prev,
              [targetSessId]: sMsgs.map((m) => (m?.id === aiMsgId ? { ...m, text: (m.text || "") + textToFlush } : m)),
            };
          });
        }
        regenRafId = null;
      };

      await streamChatResponse({
        messages: updatedHistory,
        model: selectedModel,
        userEmail: user?.email,
        signal: abortController.signal,
        onChunk: (chunkText: string) => {
          regenChunkBuffer += chunkText;
          if (regenRafId === null) {
            regenRafId = requestAnimationFrame(flushRegenBuffer);
          }
        },
        onComplete: () => {
          if (regenRafId !== null) {
            cancelAnimationFrame(regenRafId);
            regenRafId = null;
          }
          const remaining = regenChunkBuffer;
          regenChunkBuffer = "";
          setIsGenerating(false);
          abortControllerRef.current = null;
          setMessagesMap((prev) => {
            const sMsgs = prev[targetSessId] || [];
            return {
              ...prev,
              [targetSessId]: sMsgs.map((m) =>
                m?.id === aiMsgId
                  ? { ...m, text: remaining ? (m.text || "") + remaining : m.text, isStreaming: false }
                  : m
              ),
            };
          });
        },
        onError: (errMsg: string) => {
          if (regenRafId !== null) {
            cancelAnimationFrame(regenRafId);
            regenRafId = null;
          }
          const remaining = regenChunkBuffer;
          regenChunkBuffer = "";
          setIsGenerating(false);
          abortControllerRef.current = null;

          if (
            errMsg.includes("default server key is currently unavailable") ||
            errMsg.includes("rate-limited") ||
            errMsg.includes("Fallback") ||
            errMsg.includes("API key")
          ) {
            const lastUserMsg = updatedHistory.slice().reverse().find((m) => m.sender === "user");
            if (lastUserMsg) {
              setPendingFailedPrompt({
                prompt: lastUserMsg.text,
                files: lastUserMsg.files,
                targetSessionId: targetSessId,
                aiMsgId,
              });
              const prov = selectedModel.startsWith("groq")
                ? "groq"
                : selectedModel.startsWith("open")
                ? "openrouter"
                : "gemini";
              setFallbackProvider(prov);
              setIsFallbackKeyModalOpen(true);
            }
          }

          showError(errMsg);
          setMessagesMap((prev) => {
            const sMsgs = prev[targetSessId] || [];
            return {
              ...prev,
              [targetSessId]: sMsgs.map((m) =>
                m?.id === aiMsgId
                  ? {
                      ...m,
                      isStreaming: false,
                      text: (remaining ? (m.text || "") + remaining : (m.text || ""))
                        ? `${remaining ? (m.text || "") + remaining : (m.text || "")}\n\n⚠️ Stream error: ${errMsg}`
                        : `⚠️ Error: ${errMsg}`,
                    }
                  : m
              ),
            };
          });
        },
      });
    } catch (err: unknown) {
      console.error("[Nexus] handleRegenerateMessage unexpected exception:", err);
      setIsGenerating(false);
      abortControllerRef.current = null;
      showError(err instanceof Error ? err.message : "Failed to regenerate response");
    }
  };

  // Handle Stop Streaming Generation
  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsGenerating(false);
  };

  // Send message and handle media generators or LLM streaming
  const handleSendMessage = async (
    userText: string,
    attachedFiles: Array<{ name: string; type: string; dataUrl: string; textContent?: string }> = [],
    overrideUser?: UserProfile
  ) => {
    // Intercept prompt submission if user is unauthenticated
    let activeAuthUser = overrideUser || user;
    if (!activeAuthUser || !activeAuthUser.id) {
      if (isPreviewEnvironment()) {
        const previewUser = createStandardPreviewUser("Aarnav");
        saveUser(previewUser);
        setUser(previewUser);
        activeAuthUser = previewUser;
      } else {
        pendingAuthPromptRef.current = { text: userText, files: attachedFiles };
        setPendingAuthPrompt({ text: userText, files: attachedFiles });
        setIsAuthModalOpen(true);
        return;
      }
    }

    let targetSessionId = activeSessionId;
    if (!targetSessionId) {
      const newId = `session_${Date.now()}`;
      targetSessionId = newId;
      const newSession: ChatSession = {
        id: newId,
        title: userText.slice(0, 28) || "New Conversation",
        lastModified: "Just now",
        messagesCount: 1,
        model: selectedModel,
      };
      setSessions((prev) => [newSession, ...prev]);
      setActiveSessionId(newId);
    }

    try {
      const timestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      // Extract text from document/code file attachments if present
      let formattedText = userText;
      attachedFiles.forEach((file) => {
        if (file?.textContent) {
          formattedText += `\n\n--- Attached File Context: ${file.name} ---\n\`\`\`\n${file.textContent}\n\`\`\`\n`;
        }
      });

      // Create User Message
      const userMsg: ChatMessageData = {
        id: `usr_${Date.now()}`,
        sender: "user",
        text: formattedText,
        timestamp,
        files: attachedFiles.length > 0 ? attachedFiles : undefined,
      };

      // Update active session messages
      const currentMsgs = messagesMap[targetSessionId] || [];
      const updatedUserMsgs = [...currentMsgs, userMsg];
      const activeSession = sessions.find((s) => s.id === targetSessionId);
      const isGenericTitle =
        !activeSession ||
        activeSession.title === "New Agent Chat" ||
        activeSession.title === "New Chat" ||
        activeSession.title === "New Conversation" ||
        activeSession.title.startsWith("New ");
      const isFirstMessage = currentMsgs.length === 0 || isGenericTitle;

      setMessagesMap((prev) => ({
        ...prev,
        [targetSessionId]: updatedUserMsgs,
      }));

      // Immediate temporary fallback title
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id === targetSessionId) {
            return {
              ...s,
              title: isGenericTitle ? (userText.slice(0, 28) || "Chat Session") : s.title,
              messagesCount: updatedUserMsgs.length,
            };
          }
          return s;
        })
      );

      // Asynchronous background AI Smart Titling for session
      if (isFirstMessage) {
        const sessIdToTitle = targetSessionId;
        generateSmartTitle(userText, user?.email).then((smartTitle) => {
          if (smartTitle && smartTitle !== "New Conversation" && smartTitle !== "New Chat") {
            setSessions((prev) =>
              prev.map((s) => (s.id === sessIdToTitle ? { ...s, title: smartTitle } : s))
            );
          }
        }).catch((e) => console.warn("Smart title background error:", e));
      }

    const trimmedText = userText.trim();

    // Parse command parameters from user prompt
    const styleMatch = trimmedText.match(/\bstyle:([\w\s-]+)\b/i);
    const ratioMatch = trimmedText.match(/\bratio:(1:1|16:9|9:16)\b/i);
    const moodMatch = trimmedText.match(/\bmood:([\w\s-]+)\b/i);
    const slidesMatch = trimmedText.match(/\bslides:(\d+)\b/i);
    const durationMatch = trimmedText.match(/\bduration:(\d+)\b/i);
    const motionMatch = trimmedText.match(/\bmotion:([\w\s-]+)\b/i);
    const genreMatch = trimmedText.match(/\bgenre:([\w\s-]+)\b/i);
    const bpmMatch = trimmedText.match(/\bbpm:(\d+)\b/i);
    const vocalsMatch = trimmedText.match(/\b(vocals|vocal):([\w\s-]+)\b/i);

    const parsedStyle = styleMatch ? styleMatch[1].trim() : undefined;
    const parsedRatio = ratioMatch ? ratioMatch[1].trim() : undefined;
    const parsedMood = moodMatch ? moodMatch[1].trim() : undefined;
    const parsedSlides = slidesMatch ? parseInt(slidesMatch[1]) : 5;
    const parsedDuration = durationMatch ? parseInt(durationMatch[1]) : 5;
    const parsedMotion = motionMatch ? motionMatch[1].trim() : "Pan";
    const parsedGenre = genreMatch ? genreMatch[1].trim() : "Synth-Pop";
    const parsedBpm = bpmMatch ? parseInt(bpmMatch[1]) : 120;
    const parsedVocals = vocalsMatch ? vocalsMatch[2].trim() : "Instrumental";

    const cleanMediaPrompt = trimmedText
      .replace(/^\/(vision|art|ppt|slide|video|music|audio|reason|code)/gi, "")
      .replace(/\bstyle:[\w\s-]+\b/gi, "")
      .replace(/\bratio:(1:1|16:9|9:16)\b/gi, "")
      .replace(/\bmood:[\w\s-]+\b/gi, "")
      .replace(/\bslides:\d+\b/gi, "")
      .replace(/\bduration:\d+\b/gi, "")
      .replace(/\bmotion:[\w\s-]+\b/gi, "")
      .replace(/\bgenre:[\w\s-]+\b/gi, "")
      .replace(/\bbpm:\d+\b/gi, "")
      .replace(/\b(vocals|vocal):[\w\s-]+\b/gi, "")
      .trim();

    const detected = detectIntent(trimmedText);

    // Detect command / action intent type
    let initialCommandType = "general";
    if (trimmedText.startsWith("/vision") || trimmedText.startsWith("/art") || detected.type === "image" || attachedFiles.some((f) => f.type.startsWith("image/"))) {
      initialCommandType = attachedFiles.some((f) => f.type.startsWith("image/")) ? "vision" : "image";
    } else if (trimmedText.startsWith("/ppt") || trimmedText.startsWith("/slide") || detected.type === "presentation") {
      initialCommandType = "presentation";
    } else if (trimmedText.startsWith("/video") || detected.type === "video") {
      initialCommandType = "video";
    } else if (trimmedText.startsWith("/music") || trimmedText.startsWith("/audio") || detected.type === "audio") {
      initialCommandType = "audio";
    } else if (trimmedText.startsWith("/reason") || selectedModel.includes("pro") || selectedModel.includes("reason")) {
      initialCommandType = "reasoning";
    } else if (trimmedText.startsWith("/code") || trimmedText.startsWith("/app") || /\b(html|css|javascript|typescript|python|code|react|component|function|script|app)\b/i.test(trimmedText)) {
      initialCommandType = "code";
    }

    setIsGenerating(true);

    // Create placeholder AI Message
    const aiMsgId = `ai_${Date.now()}`;
    const aiMsg: ChatMessageData = {
      id: aiMsgId,
      sender: "ai",
      text: "",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      commandType: initialCommandType,
      modelUsed: selectedModel,
      isStreaming: true,
    };

    setMessagesMap((prev) => ({
      ...prev,
      [targetSessionId]: [...updatedUserMsgs, aiMsg],
    }));

    // 0. Capability Inquiry Check (e.g. "Can you make images?", "What can you generate?")
    const capabilityCheck = checkCapabilityQuery(trimmedText);
    if (capabilityCheck.isCapabilityQuery) {
      setMessagesMap((prev) => {
        const sessionMsgs = prev[targetSessionId] || [];
        return {
          ...prev,
          [targetSessionId]: sessionMsgs.map((m) => {
            if (m.id === aiMsgId) {
              return {
                ...m,
                text: capabilityCheck.responseMarkdown,
                isStreaming: false,
              };
            }
            return m;
          }),
        };
      });
      setIsGenerating(false);
      return;
    }

    // 1. Dual-Path Image Generation System (Path A: Direct Prompt & Path B: Pill Accelerators)
    if (trimmedText.startsWith("/vision") || trimmedText.startsWith("/art") || detected.type === "image") {
      const targetPrompt = cleanMediaPrompt || detected.extractedPrompt || "Futuristic cyber-cognitive artwork";
      try {
        const imageResult = await generateImage(targetPrompt, {
          style: parsedStyle,
          aspectRatio: parsedRatio,
          mood: parsedMood,
        });

        setMessagesMap((prev) => {
          const sessionMsgs = prev[targetSessionId] || [];
          return {
            ...prev,
            [targetSessionId]: sessionMsgs.map((m) => {
              if (m.id === aiMsgId) {
                return {
                  ...m,
                  text: `Synthesized artwork for prompt: **"${targetPrompt}"**`,
                  generatedImage: imageResult,
                  isStreaming: false,
                };
              }
              return m;
            }),
          };
        });
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Image generation failed";
        showError(errorMsg);
        setMessagesMap((prev) => {
          const sessionMsgs = prev[targetSessionId] || [];
          return {
            ...prev,
            [targetSessionId]: sessionMsgs.map((m) => (m.id === aiMsgId ? { ...m, isStreaming: false, text: `⚠️ Error: ${errorMsg}` } : m)),
          };
        });
      } finally {
        setIsGenerating(false);
      }
      return;
    }

    // 2. Slide Deck Presentation Generator Action Tool
    if (trimmedText.startsWith("/ppt") || trimmedText.startsWith("/slide") || detected.type === "presentation") {
      const pptPrompt = cleanMediaPrompt || detected.extractedPrompt || "Nexus Plex Architecture & Execution";
      try {
        const deckResult = await generatePptClient(pptPrompt);
        setMessagesMap((prev) => {
          const sessionMsgs = prev[targetSessionId] || [];
          return {
            ...prev,
            [targetSessionId]: sessionMsgs.map((m) => {
              if (m.id === aiMsgId) {
                return {
                  ...m,
                  text: `Generated interactive slide deck presentation for topic: **"${pptPrompt}"** (${parsedSlides} slides)`,
                  generatedSlideDeck: deckResult,
                  isStreaming: false,
                };
              }
              return m;
            }),
          };
        });
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Slide deck generation failed";
        showError(errorMsg);
        setMessagesMap((prev) => {
          const sessionMsgs = prev[targetSessionId] || [];
          return {
            ...prev,
            [targetSessionId]: sessionMsgs.map((m) => (m.id === aiMsgId ? { ...m, isStreaming: false, text: `⚠️ Error: ${errorMsg}` } : m)),
          };
        });
      } finally {
        setIsGenerating(false);
      }
      return;
    }

    // 3. AI Motion Video Tool
    if (trimmedText.startsWith("/video") || detected.type === "video") {
      const videoPrompt = cleanMediaPrompt || detected.extractedPrompt || "Cyberpunk city illuminated by neon cyan volumetric lights";
      try {
        const videoResult = await generateVideoClient(videoPrompt, {
          aspectRatio: parsedRatio || "16:9",
          durationSeconds: parsedDuration || 15,
          fps: 60,
        });
        setMessagesMap((prev) => {
          const sessionMsgs = prev[targetSessionId] || [];
          return {
            ...prev,
            [targetSessionId]: sessionMsgs.map((m) => {
              if (m.id === aiMsgId) {
                return {
                  ...m,
                  text: `Rendered AI video clip for prompt: **"${videoPrompt}"** (${parsedDuration}s • ${parsedMotion})`,
                  generatedVideo: {
                    ...videoResult,
                    durationSeconds: parsedDuration,
                  },
                  isStreaming: false,
                };
              }
              return m;
            }),
          };
        });
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Video generation failed";
        showError(errorMsg);
        setMessagesMap((prev) => {
          const sessionMsgs = prev[targetSessionId] || [];
          return {
            ...prev,
            [targetSessionId]: sessionMsgs.map((m) => (m.id === aiMsgId ? { ...m, isStreaming: false, text: `⚠️ Error: ${errorMsg}` } : m)),
          };
        });
      } finally {
        setIsGenerating(false);
      }
      return;
    }

    // 4. AI Soundscape & Music Generator Tool (Dynamic Seeded & Cache-Busted)
    if (trimmedText.startsWith("/music") || trimmedText.startsWith("/audio") || detected.type === "audio") {
      const musicPrompt = cleanMediaPrompt || detected.extractedPrompt || "Cyberpunk synthwave ambient beat";
      try {
        const dynamicSeed = Math.floor(Math.random() * 1000000) + Date.now();
        const audioResult = await generateMusicTrack(musicPrompt, {
          seed: dynamicSeed,
          genre: parsedGenre,
          tempo: parsedBpm,
          vocalStyle: parsedVocals,
        });

        setMessagesMap((prev) => {
          const sessionMsgs = prev[targetSessionId] || [];
          return {
            ...prev,
            [targetSessionId]: sessionMsgs.map((m) => {
              if (m.id === aiMsgId) {
                return {
                  ...m,
                  text: `Synthesized unique audio track: **"${musicPrompt}"**`,
                  generatedAudio: {
                    url: audioResult.url,
                    audioUrl: audioResult.audioUrl || audioResult.url,
                    prompt: musicPrompt,
                    genre: audioResult.genre || `${parsedGenre.toUpperCase()} • ${parsedVocals}`,
                    bpm: audioResult.bpm || parsedBpm,
                    tempo: audioResult.bpm || parsedBpm,
                    mood: audioResult.mood || "Energetic & Atmospheric",
                    key: audioResult.key || "A Minor",
                    durationSeconds: audioResult.durationSeconds || 30,
                    model: audioResult.model || "Nexus Neural Music Engine",
                    seed: audioResult.seed || dynamicSeed,
                    lyrics: audioResult.lyrics,
                  },
                  isStreaming: false,
                };
              }
              return m;
            }),
          };
        });
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Audio generation failed";
        showError(errorMsg);
        setMessagesMap((prev) => {
          const sessionMsgs = prev[targetSessionId] || [];
          return {
            ...prev,
            [targetSessionId]: sessionMsgs.map((m) => (m.id === aiMsgId ? { ...m, isStreaming: false, text: `⚠️ Error: ${errorMsg}` } : m)),
          };
        });
      } finally {
        setIsGenerating(false);
      }
      return;
    }

    // 5. Deep Reasoning System Instruction (/reason or reasoning model)
    const isReasoning = trimmedText.startsWith("/reason") || selectedModel.includes("pro") || selectedModel.includes("reason");
    const systemInstruction = isReasoning
      ? "You are a Deep Reasoning AI Engine. Before giving your final response, ALWAYS output an expandable step-by-step reasoning section formatted as:\n\n> **Thought Process:**\n> 1. Analyze constraints and prompt objectives.\n> 2. Formulate step-by-step logic.\n> 3. Verify correctness.\n\n---\n\nThen output your final answer."
      : undefined;

    // Automatic Live URL / Webpage Scraper & DOM Inspector
    const detectedUrls = extractUrls(trimmedText);
    const effectiveUserMsgs = [...updatedUserMsgs];

    if (detectedUrls.length > 0 || trimmedText.startsWith("/scrape")) {
      const targetUrl = detectedUrls[0] || trimmedText.replace(/^\/scrape\s*/i, "").trim();
      if (targetUrl && (targetUrl.startsWith("http://") || targetUrl.startsWith("https://"))) {
        try {
          const scraped = await scrapeWebUrl(targetUrl);
          if (scraped.status === "success" && scraped.content) {
            const formattedScrapedContext = formatScrapedContext(scraped);
            // Enrich latest user message with scraped context
            const lastIdx = effectiveUserMsgs.length - 1;
            effectiveUserMsgs[lastIdx] = {
              ...effectiveUserMsgs[lastIdx],
              text: `${effectiveUserMsgs[lastIdx].text}\n\n${formattedScrapedContext}`,
            };
            showSuccess(`Extracted live webpage context from ${scraped.title || targetUrl}`);
          }
        } catch (e) {
          console.warn("URL scraper encountered an issue:", e);
        }
      }
    }

    // Standard Streaming Chat API
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    const visionResult = resolveVisionModel(selectedModel, attachedFiles);
    const effectiveModel = visionResult.recommendedModel;

    let sendChunkBuffer = "";
    let sendRafId: number | null = null;

    const flushSendBuffer = () => {
      if (sendChunkBuffer.length > 0) {
        const textToFlush = sendChunkBuffer;
        sendChunkBuffer = "";
        setMessagesMap((prev) => {
          const sessionMsgs = prev[targetSessionId] || [];
          return {
            ...prev,
            [targetSessionId]: sessionMsgs.map((m) => {
              if (m.id === aiMsgId) {
                return {
                  ...m,
                  text: (m.text || "") + textToFlush,
                };
              }
              return m;
            }),
          };
        });
      }
      sendRafId = null;
    };

    await streamChatResponse({
      messages: effectiveUserMsgs,
      model: effectiveModel,
      systemInstruction,
      userEmail: user?.email,
      signal: abortController.signal,
      onChunk: (chunkText: string) => {
        sendChunkBuffer += chunkText;
        if (sendRafId === null) {
          sendRafId = requestAnimationFrame(flushSendBuffer);
        }
      },
      onComplete: () => {
        if (sendRafId !== null) {
          cancelAnimationFrame(sendRafId);
          sendRafId = null;
        }
        const remaining = sendChunkBuffer;
        sendChunkBuffer = "";
        setIsGenerating(false);
        abortControllerRef.current = null;
        setMessagesMap((prev) => {
          const sessionMsgs = prev[targetSessionId] || [];
          return {
            ...prev,
            [targetSessionId]: sessionMsgs.map((m) =>
              m.id === aiMsgId
                ? {
                    ...m,
                    text: remaining ? (m.text || "") + remaining : (m.text || ""),
                    isStreaming: false,
                  }
                : m
            ),
          };
        });
      },
      onError: (errMsg: string) => {
        if (sendRafId !== null) {
          cancelAnimationFrame(sendRafId);
          sendRafId = null;
        }
        const remaining = sendChunkBuffer;
        sendChunkBuffer = "";
        setIsGenerating(false);
        abortControllerRef.current = null;

        if (
          errMsg.includes("default server key is currently unavailable") ||
          errMsg.includes("rate-limited") ||
          errMsg.includes("Fallback") ||
          errMsg.includes("API key") ||
          errMsg.includes("FALLBACK_KEY")
        ) {
          setPendingFailedPrompt({
            prompt: userText,
            files: attachedFiles,
            targetSessionId,
            aiMsgId,
          });
          const prov = selectedModel.startsWith("groq")
            ? "groq"
            : selectedModel.startsWith("open")
            ? "openrouter"
            : selectedModel.startsWith("claude") || selectedModel.startsWith("anthropic")
            ? "openrouter"
            : "gemini";
          setFallbackProvider(prov);
          setIsFallbackKeyModalOpen(true);
        }

        showError(errMsg);
        setMessagesMap((prev) => {
          const sessionMsgs = prev[targetSessionId] || [];
          return {
            ...prev,
            [targetSessionId]: sessionMsgs.map((m) => {
              if (m.id === aiMsgId) {
                return {
                  ...m,
                  isStreaming: false,
                  text: (remaining ? (m.text || "") + remaining : (m.text || ""))
                    ? `${remaining ? (m.text || "") + remaining : (m.text || "")}\n\n⚠️ Stream error: ${errMsg}`
                    : `⚠️ Error: ${errMsg}`,
                };
              }
              return m;
            }),
          };
        });
      },
    });
    } catch (err: unknown) {
      console.error("[Nexus] handleSendMessage unexpected exception caught:", err);
      setIsGenerating(false);
      abortControllerRef.current = null;
      showError(err instanceof Error ? err.message : "Failed to process message");
    }
  };

  // Immediate retry handler when user saves personal key in the fallback modal
  const handleKeySavedAndRetry = async (savedKey: string, provider: string) => {
    if (pendingFailedPrompt) {
      const { prompt, files } = pendingFailedPrompt;
      setPendingFailedPrompt(null);
      showSuccess(`Saved personal ${provider.toUpperCase()} key to Firestore! Retrying your prompt now...`);
      // Small timeout tick to ensure React state and local storage cache are loaded
      setTimeout(() => {
        handleSendMessage(prompt, files);
      }, 100);
    }
  };

  const currentMessages = messagesMap[activeSessionId] || [];

  if (isAuthLoading) {
    return (
      <div className="flex h-[100dvh] w-full items-center justify-center bg-black text-white font-sans">
        <div className="animate-pulse text-lg tracking-wider">INITIALIZING NEXUS PLEX...</div>
      </div>
    );
  }

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden flex flex-col bg-background">
      {!user ? (
        /* SCREEN 1: ONBOARDING GATEWAY (ONLY RENDERED WHEN USER IS NULL) */
        <OnboardingScreen
          onGoogleSignIn={handleGoogleSignIn}
          onLogin={(profile) => {
            setUser(profile);
            saveUser(profile);
            localStorage.setItem("nexus_user_session", JSON.stringify(profile));
            showSuccess(`Welcome, ${profile.displayName || profile.name}!`);
            executePendingPrompt(profile);
          }}
          brandName={BRAND_NAME}
        />
      ) : (
        /* SCREEN 2: MAIN WORKSPACE (RENDERED ONLY WHEN USER EXISTS) */
        <div
          className="flex flex-col md:flex-row h-[100dvh] w-screen overflow-hidden font-sans antialiased transition-colors"
          style={{
            height: "100dvh",
            overflow: "hidden",
            backgroundColor: "var(--app-bg)",
            color: "var(--app-text)",
          }}
        >

      {/* Interactive Capabilities Explorer Modal */}
      <CapabilitiesModal
        isOpen={isCapabilitiesOpen}
        onClose={() => setIsCapabilitiesOpen(false)}
        onSelectPrompt={(presetPrompt) => {
          setIsCapabilitiesOpen(false);
          handleSendMessage(presetPrompt);
        }}
      />

      {/* Left Sidebar */}
      <Sidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelectSession={handleSelectSession}
        onNewChat={createNewSession}
        onDeleteSession={handleDeleteSession}
        onExportSession={(id) => setExportSessionId(id)}
        onClearAll={handleClearAll}
        selectedModel={selectedModel}
        onSelectModel={setSelectedModel}
        onOpenSettings={() => setIsSettingsOpen(true)}
        brandName={BRAND_NAME}
        isOpen={isSidebarOpen}
        onToggleOpen={() => setIsSidebarOpen(!isSidebarOpen)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col h-full h-[100dvh] justify-between min-w-0 overflow-hidden transition-colors" style={{ backgroundColor: "var(--app-bg)" }}>
        {/* Top Header Bar */}
        <Header
          brandName={BRAND_NAME}
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
          onOpenCapabilities={() => setIsCapabilitiesOpen(true)}
          onOpenWorkspaceTools={() => setIsWorkspaceToolsOpen(true)}
          onOpenLiveVoice={() => setIsLiveVoiceOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onCreateNewSession={createNewSession}
          user={user}
          onLogout={handleSignOut}
          selectedModel={selectedModel}
          onSelectModel={setSelectedModel}
        />

        {/* Center Canvas Streaming Chat Area & Claude-Style Dual-Canvas Artifact Split View */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeSessionId}
            initial={{ opacity: 0, y: 8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.99 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="flex-1 flex min-h-0 min-w-0 overflow-hidden relative"
          >
            <div className="flex-1 flex flex-col min-h-0 min-w-0">
              <ErrorBoundary
                fallbackTitle="Conversation View Recovered"
                fallbackMessage="An unexpected display issue was safely contained to preserve your conversation and avoid a black screen."
                onReset={() => {
                  // Restore state gracefully
                  setIsGenerating(false);
                }}
              >
                <ChatArea
                  messages={currentMessages}
                  isGenerating={isGenerating}
                  onSendPreset={(presetPrompt) => handleSendMessage(presetPrompt)}
                  onSelectModel={setSelectedModel}
                  brandName={BRAND_NAME}
                  sessionTitle={sessions.find((s) => s.id === activeSessionId)?.title || "Active Workspace Chat"}
                  selectedModel={selectedModel}
                  userEmail={user?.email}
                  userName={user?.name || ""}
                  onOpenAuth={() => setIsAuthModalOpen(true)}
                  onUpdateUserName={(newName) => {
                    localStorage.setItem(NEXUS_USER_NAME_KEY, newName);
                    if (user) {
                      const updated = { ...user, name: newName };
                      setUser(updated);
                      saveUser(updated);
                      if (updated.authProvider !== "guest" && updated.id) {
                        saveUserProfileToFirestore(updated).catch(() => {});
                      }
                    }
                  }}
                  onRegenerateMessage={handleRegenerateMessage}
                  onDeleteMessage={handleDeleteSingleMessage}
                  onToggleArtifacts={() => setIsArtifactsOpen(!isArtifactsOpen)}
                  isArtifactsOpen={isArtifactsOpen}
                  artifactCount={extractArtifactsFromMessages(currentMessages).length}
                  onClearChat={() => {
                    if (confirm("Are you sure you want to clear the active conversation thread?")) {
                      setMessagesMap((prev) => ({
                        ...prev,
                        [activeSessionId]: [],
                      }));
                      showSuccess("Conversation thread cleared");
                    }
                  }}
                />
              </ErrorBoundary>
            </div>

            {/* Desktop Claude-Style Side-by-Side Artifact Canvas */}
            {isArtifactsOpen && (
              <div
                className="hidden lg:block w-[440px] xl:w-[520px] 2xl:w-[600px] shrink-0 h-full border-l animate-in slide-in-from-right duration-200"
                style={{ borderColor: "var(--app-border)" }}
              >
                <ArtifactPanel
                  messages={currentMessages}
                  isOpen={isArtifactsOpen}
                  onClose={() => setIsArtifactsOpen(false)}
                  activeArtifactId={activeArtifactId}
                  onSelectArtifact={setActiveArtifactId}
                  onSendPreset={(presetPrompt) => handleSendMessage(presetPrompt)}
                />
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Mobile / Tablet Full-Screen Artifact Canvas Overlay */}
        {isArtifactsOpen && (
          <div className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex flex-col animate-in fade-in duration-150">
            <div className="flex-1 h-full overflow-hidden">
              <ArtifactPanel
                messages={currentMessages}
                isOpen={isArtifactsOpen}
                onClose={() => setIsArtifactsOpen(false)}
                activeArtifactId={activeArtifactId}
                onSelectArtifact={setActiveArtifactId}
                onSendPreset={(presetPrompt) => handleSendMessage(presetPrompt)}
              />
            </div>
          </div>
        )}

        {/* Bottom Input Dock */}
        <div className="sticky bottom-0 z-20 shrink-0 bg-gradient-to-t from-[var(--app-bg)] via-[var(--app-bg)]/80 to-transparent backdrop-blur-md pt-1">
          <BottomDock
            onSendMessage={handleSendMessage}
            isGenerating={isGenerating}
            onStopGeneration={handleStopGeneration}
            selectedModel={selectedModel}
            onSelectModel={setSelectedModel}
            onOpenLiveVoice={() => setIsLiveVoiceOpen(true)}
            onOpenWorkspaceTools={() => setIsWorkspaceToolsOpen(true)}
            user={user}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onSignOut={handleSignOut}
          />
        </div>
      </div>

      {/* Live Voice Mode Full-Screen Overlay Modal */}
      <LiveVoiceModal
        isOpen={isLiveVoiceOpen}
        onClose={() => setIsLiveVoiceOpen(false)}
        selectedModel={selectedModel}
        userEmail={user?.email}
      />

      {/* Google Workspace Tools Modal */}
      <NexusWorkspaceToolsModal
        isOpen={isWorkspaceToolsOpen}
        onClose={() => setIsWorkspaceToolsOpen(false)}
        onInsertToChat={(text) => {
          handleSendMessage(text);
          setIsWorkspaceToolsOpen(false);
        }}
      />

      {/* Tabbed Authentication Modal (Google & 6-Digit PIN) */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onLogin={(profile) => {
          setUser(profile);
          saveUser(profile);
          localStorage.setItem("nexus_user_session", JSON.stringify(profile));
          showSuccess(`Welcome, ${profile.displayName || profile.name}!`);
          executePendingPrompt(profile);
          setIsAuthModalOpen(false);
        }}
        brandName={BRAND_NAME}
        pendingPromptText={pendingAuthPrompt?.text}
      />

      {/* Settings Modal (BYOK Key Manager) */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        brandName={BRAND_NAME}
        userEmail={user?.email}
        userId={user?.id}
      />

      {/* Automatic Fallback Key Pop-up Modal */}
      <FallbackApiKeyModal
        isOpen={isFallbackKeyModalOpen}
        onClose={() => setIsFallbackKeyModalOpen(false)}
        provider={fallbackProvider}
        failedPromptText={pendingFailedPrompt?.prompt}
        onKeySavedAndRetry={handleKeySavedAndRetry}
        userId={user?.id}
        userEmail={user?.email}
      />

      {/* Zero-Auth Cross-Account Export Modal */}
      {exportSessionId && (
        <ExportModal
          isOpen={!!exportSessionId}
          onClose={() => setExportSessionId(null)}
          messages={messagesMap[exportSessionId] || []}
          sessionTitle={sessions.find((s) => s.id === exportSessionId)?.title || "Chat Export"}
          selectedModel={selectedModel}
          userEmail={user?.email}
        />
      )}
        </div>
      )}
    </div>
  );
}
