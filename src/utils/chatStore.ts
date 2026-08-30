/**
 * Centralized Chat Session & Storage Engine
 * Nexus Plex Architecture - Engineered by Lead Developer & Architect Aarnav.
 *
 * Provides:
 * 1. Safe serialization & deserialization of chat sessions and message maps.
 * 2. Robust sanitization of legacy, malformed, or test-generated session items.
 * 3. Atomic single-session deletion without thrown exceptions or orphaned state.
 * 4. Total chat history wipe with cleanup of partitioned and legacy localStorage keys.
 * 5. Automatic fallback generation ensuring the active session is never null or invalid.
 * 6. Dynamic AI smart auto-titling and cross-component window event dispatching.
 */

import { generateSmartTitle } from "./titleGenerator";
import { getUserStorageKey } from "./apiKeyStore";
import { ChatMessageData } from "./GeminiClient";

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  messagesCount?: number;
  updatedAt?: string;
}

// Backward compatibility alias
export type ChatSessionItem = ChatSession;

/**
 * Creates a brand-new, uniquely identified chat session object.
 */
export function createNewSessionItem(title = "New Agent Chat"): ChatSession {
  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 8);
  const now = new Date();
  const timeFormatted = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return {
    id: `session_${timestamp}_${randomSuffix}`,
    title: title.trim() || "New Agent Chat",
    createdAt: timeFormatted,
    messagesCount: 0,
    updatedAt: now.toISOString(),
  };
}

/**
 * Normalizes any session-like object (including legacy/test formats or corrupted items)
 * into a guaranteed valid, non-null ChatSession structure.
 */
export function sanitizeSession(raw: any, fallbackIndex = 0): ChatSession {
  const now = new Date();
  const defaultTime = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  if (!raw || typeof raw !== "object") {
    return {
      id: `session_${Date.now()}_${fallbackIndex}`,
      title: "New Agent Chat",
      createdAt: defaultTime,
      messagesCount: 0,
      updatedAt: now.toISOString(),
    };
  }

  // Ensure ID is always a non-empty string
  let id = "";
  if (raw.id !== undefined && raw.id !== null) {
    id = String(raw.id).trim();
  } else if (raw.sessionId !== undefined && raw.sessionId !== null) {
    id = String(raw.sessionId).trim();
  } else if (raw.key !== undefined && raw.key !== null) {
    id = String(raw.key).trim();
  }

  if (!id) {
    id = `session_${Date.now()}_${fallbackIndex}`;
  }

  // Ensure title is a safe string
  let title = "New Agent Chat";
  if (typeof raw.title === "string" && raw.title.trim()) {
    title = raw.title.trim();
  } else if (raw.title !== undefined && raw.title !== null) {
    title = String(raw.title).trim() || "New Agent Chat";
  } else if (typeof raw.name === "string" && raw.name.trim()) {
    title = raw.name.trim();
  } else if (typeof raw.topic === "string" && raw.topic.trim()) {
    title = raw.topic.trim();
  }

  // Ensure createdAt is a safe string
  let createdAt = defaultTime;
  if (typeof raw.createdAt === "string" && raw.createdAt.trim()) {
    createdAt = raw.createdAt.trim();
  } else if (raw.createdAt !== undefined && raw.createdAt !== null) {
    createdAt = String(raw.createdAt);
  } else if (typeof raw.timestamp === "string" && raw.timestamp.trim()) {
    createdAt = raw.timestamp.trim();
  }

  // Ensure messagesCount is a non-negative number
  let messagesCount = 0;
  if (typeof raw.messagesCount === "number" && !isNaN(raw.messagesCount) && raw.messagesCount >= 0) {
    messagesCount = Math.floor(raw.messagesCount);
  }

  return {
    id,
    title,
    createdAt,
    messagesCount,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : now.toISOString(),
  };
}

/**
 * Sanitizes a list of sessions, filtering out invalid values and deduplicating by ID.
 */
export function sanitizeSessionsList(rawList: any): ChatSession[] {
  if (!Array.isArray(rawList)) {
    if (typeof rawList === "string") {
      try {
        const parsed = JSON.parse(rawList);
        if (Array.isArray(parsed)) {
          return sanitizeSessionsList(parsed);
        }
      } catch {
        return [];
      }
    }
    return [];
  }

  const seenIds = new Set<string>();
  const sanitizedList: ChatSession[] = [];

  rawList.forEach((item, idx) => {
    if (item === null || item === undefined) return;
    const sanitized = sanitizeSession(item, idx);
    if (!seenIds.has(sanitized.id)) {
      seenIds.add(sanitized.id);
      sanitizedList.push(sanitized);
    }
  });

  return sanitizedList;
}

/**
 * Sanitizes a single message object.
 */
export function sanitizeMessage(raw: any, fallbackIndex = 0): ChatMessageData {
  const timestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  if (!raw || typeof raw !== "object") {
    return {
      id: `msg_${Date.now()}_${fallbackIndex}`,
      sender: "ai",
      text: typeof raw === "string" ? raw : "",
      timestamp,
      isStreaming: false,
    };
  }

  const id = raw.id ? String(raw.id) : `msg_${Date.now()}_${fallbackIndex}`;
  const sender: "user" | "ai" = raw.sender === "user" ? "user" : "ai";
  const text = typeof raw.text === "string" ? raw.text : (raw.text ? String(raw.text) : "");

  return {
    ...raw,
    id,
    sender,
    text,
    timestamp: typeof raw.timestamp === "string" ? raw.timestamp : timestamp,
    isStreaming: false,
  };
}

/**
 * Sanitizes the complete messages map dictionary.
 */
export function sanitizeMessagesMap(rawMap: any): Record<string, ChatMessageData[]> {
  if (!rawMap || typeof rawMap !== "object" || Array.isArray(rawMap)) {
    return {};
  }

  const sanitizedMap: Record<string, ChatMessageData[]> = {};

  Object.keys(rawMap).forEach((key) => {
    const rawArr = rawMap[key];
    if (Array.isArray(rawArr)) {
      sanitizedMap[key] = rawArr
        .filter((m) => m !== null && m !== undefined)
        .map((m, idx) => sanitizeMessage(m, idx));
    } else {
      sanitizedMap[key] = [];
    }
  });

  return sanitizedMap;
}

/**
 * Safely loads user sessions from localStorage, scanning current and legacy fallback storage keys.
 */
export function loadStoredSessions(userEmail?: string): ChatSession[] {
  if (typeof window === "undefined") return [];

  try {
    const userKey = getUserStorageKey(userEmail);
    const primaryKey = `${userKey}_sessions`;
    const rawSessions = localStorage.getItem(primaryKey);

    if (rawSessions) {
      const parsed = JSON.parse(rawSessions);
      const sanitized = sanitizeSessionsList(parsed);
      if (sanitized.length > 0) {
        return sanitized;
      }
    }

    // Scan legacy storage keys for historical data migration
    const legacyKeys = [
      "ai_workspace_sessions_v3",
      "nexus_chat_sessions",
      "nexus_sessions",
      "chat_sessions",
      "guest_sessions",
    ];

    for (const legacyKey of legacyKeys) {
      const legacyRaw = localStorage.getItem(legacyKey);
      if (legacyRaw) {
        try {
          const parsed = JSON.parse(legacyRaw);
          const sanitized = sanitizeSessionsList(parsed);
          if (sanitized.length > 0) {
            // Migrate to primary key
            saveStoredSessions(sanitized, userEmail);
            // Clean legacy key
            localStorage.removeItem(legacyKey);
            return sanitized;
          }
        } catch {
          // ignore corrupted legacy key
        }
      }
    }
  } catch (err) {
    console.warn("[chatStore] Error loading stored sessions:", err);
  }

  return [];
}

/**
 * Safely loads the messages map from localStorage.
 */
export function loadStoredMessagesMap(userEmail?: string): Record<string, ChatMessageData[]> {
  if (typeof window === "undefined") return {};

  try {
    const userKey = getUserStorageKey(userEmail);
    const primaryKey = `${userKey}_msgs`;
    const rawMsgs = localStorage.getItem(primaryKey);

    if (rawMsgs) {
      const parsed = JSON.parse(rawMsgs);
      return sanitizeMessagesMap(parsed);
    }

    // Check legacy messages key
    const legacyKey = "ai_workspace_messages_v3";
    const legacyRaw = localStorage.getItem(legacyKey);
    if (legacyRaw) {
      try {
        const parsed = JSON.parse(legacyRaw);
        const sanitized = sanitizeMessagesMap(parsed);
        saveStoredMessagesMap(sanitized, userEmail);
        localStorage.removeItem(legacyKey);
        return sanitized;
      } catch {
        // ignore corrupted legacy key
      }
    }
  } catch (err) {
    console.warn("[chatStore] Error loading messages map:", err);
  }

  return {};
}

/**
 * Safely saves sessions to localStorage with defensive quota error handling.
 */
export function saveStoredSessions(sessions: ChatSession[], userEmail?: string): boolean {
  if (typeof window === "undefined") return false;

  try {
    const userKey = getUserStorageKey(userEmail);
    const sanitized = sanitizeSessionsList(sessions);
    localStorage.setItem(`${userKey}_sessions`, JSON.stringify(sanitized));
    return true;
  } catch (err) {
    console.warn("[chatStore] Failed to save sessions to localStorage:", err);
    return false;
  }
}

/**
 * Safely saves messages map to localStorage, pruning oversized base64 media if storage quota is exceeded.
 */
export function saveStoredMessagesMap(
  messagesMap: Record<string, ChatMessageData[]>,
  userEmail?: string
): boolean {
  if (typeof window === "undefined") return false;

  const userKey = getUserStorageKey(userEmail);
  const targetKey = `${userKey}_msgs`;

  try {
    const sanitized = sanitizeMessagesMap(messagesMap);
    localStorage.setItem(targetKey, JSON.stringify(sanitized));
    return true;
  } catch (quotaErr) {
    console.warn("[chatStore] Quota error saving messages, applying memory-saving serialization:", quotaErr);
    try {
      // Prune heavy media/file payload data strings to save core text and structural state
      const prunedMap: Record<string, ChatMessageData[]> = {};
      Object.keys(messagesMap).forEach((sessId) => {
        prunedMap[sessId] = (messagesMap[sessId] || []).map((msg) => {
          const copy = { ...msg };
          if (copy.files && copy.files.length > 0) {
            copy.files = copy.files.map((f) => ({ ...f, dataUrl: "" }));
          }
          return copy;
        });
      });
      localStorage.setItem(targetKey, JSON.stringify(prunedMap));
      return true;
    } catch (criticalErr) {
      console.error("[chatStore] Critical failure persisting messages map:", criticalErr);
      return false;
    }
  }
}

/**
 * Completely and safely deletes a specific chat session by ID.
 * Removes associated message logs and any orphaned or legacy localStorage keys without throwing errors.
 */
export function deleteStoredSession({
  sessionId,
  currentSessions = [],
  currentMessagesMap = {},
  userEmail,
}: {
  sessionId: string;
  currentSessions: ChatSession[];
  currentMessagesMap: Record<string, ChatMessageData[]>;
  userEmail?: string;
}): {
  updatedSessions: ChatSession[];
  updatedMessagesMap: Record<string, ChatMessageData[]>;
  nextActiveId: string;
} {
  const targetId = String(sessionId || "").trim();
  const userKey = getUserStorageKey(userEmail);

  // 1. Filter out the targeted session safely
  const updatedSessions = (currentSessions || [])
    .filter((s) => s && String(s.id).trim() !== targetId)
    .map((s, idx) => sanitizeSession(s, idx));

  // 2. Remove messages for the target session
  const updatedMessagesMap: Record<string, ChatMessageData[]> = { ...currentMessagesMap };
  if (targetId in updatedMessagesMap) {
    delete updatedMessagesMap[targetId];
  }

  // 3. Clean any individual/legacy keys in localStorage associated with this session
  if (typeof window !== "undefined" && targetId) {
    try {
      localStorage.removeItem(`messages_${targetId}`);
      localStorage.removeItem(`session_${targetId}`);
      localStorage.removeItem(`chat_${targetId}`);
      localStorage.removeItem(`nexus_msgs_${targetId}`);
    } catch {
      // ignore storage access error
    }
  }

  // 4. Determine the next active session ID
  let nextActiveId = "";
  if (updatedSessions.length > 0) {
    nextActiveId = updatedSessions[0].id;
  } else {
    // If no sessions remain, automatically create a fresh session so the app is always in a valid state
    const freshSession = createNewSessionItem("New Agent Chat");
    updatedSessions.push(freshSession);
    updatedMessagesMap[freshSession.id] = [];
    nextActiveId = freshSession.id;
  }

  // 5. Persist updated collections to localStorage
  saveStoredSessions(updatedSessions, userEmail);
  saveStoredMessagesMap(updatedMessagesMap, userEmail);

  // 6. Dispatch global window event for cross-component sync
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("nexus-session-deleted", {
        detail: { deletedSessionId: targetId, nextActiveId },
      })
    );
  }

  return {
    updatedSessions,
    updatedMessagesMap,
    nextActiveId,
  };
}

/**
 * Completely clears all chat history, session records, and orphaned message maps for the active account.
 * Replaces with a single fresh session.
 */
export function clearAllStoredSessions(userEmail?: string): {
  freshSession: ChatSession;
  sessions: ChatSession[];
  messagesMap: Record<string, ChatMessageData[]>;
  nextActiveId: string;
} {
  const userKey = getUserStorageKey(userEmail);
  const freshSession = createNewSessionItem("New Agent Chat");
  const sessions: ChatSession[] = [freshSession];
  const messagesMap: Record<string, ChatMessageData[]> = { [freshSession.id]: [] };

  if (typeof window !== "undefined") {
    try {
      // Clear user partition keys
      localStorage.removeItem(`${userKey}_sessions`);
      localStorage.removeItem(`${userKey}_msgs`);

      // Clear legacy storage keys
      const legacyKeys = [
        "ai_workspace_sessions_v3",
        "ai_workspace_messages_v3",
        "nexus_chat_sessions",
        "nexus_sessions",
        "chat_sessions",
        "chat_messages",
        "guest_sessions",
        "guest_msgs",
      ];

      legacyKeys.forEach((k) => localStorage.removeItem(k));

      // Scan and remove any lingering session/message keys
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && (key.startsWith("messages_session_") || key.startsWith("nexus_msgs_"))) {
          localStorage.removeItem(key);
        }
      }
    } catch (err) {
      console.warn("[chatStore] Error cleaning localStorage keys during total clear:", err);
    }
  }

  // Save the single fresh state
  saveStoredSessions(sessions, userEmail);
  saveStoredMessagesMap(messagesMap, userEmail);

  // Dispatch global event
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("nexus-chat-cleared", {
        detail: { activeSessionId: freshSession.id },
      })
    );
  }

  return {
    freshSession,
    sessions,
    messagesMap,
    nextActiveId: freshSession.id,
  };
}

/**
 * Automatically triggers AI dynamic auto-titling for a session and notifies listeners
 */
export async function triggerSessionAutoTitle({
  sessionId,
  firstUserPrompt,
  userEmail,
  onTitleGenerated,
}: {
  sessionId: string;
  firstUserPrompt: string;
  userEmail?: string;
  onTitleGenerated?: (newTitle: string) => void;
}): Promise<string> {
  try {
    const generatedTitle = await generateSmartTitle(firstUserPrompt, userEmail);

    if (generatedTitle && generatedTitle.trim()) {
      const userKey = getUserStorageKey(userEmail);
      const rawSessions = localStorage.getItem(`${userKey}_sessions`);
      if (rawSessions) {
        try {
          const sessions = sanitizeSessionsList(JSON.parse(rawSessions));
          const updated = sessions.map((s) =>
            s.id === sessionId ? { ...s, title: generatedTitle } : s
          );
          saveStoredSessions(updated, userEmail);
        } catch {
          // ignore parse error
        }
      }

      if (onTitleGenerated) {
        onTitleGenerated(generatedTitle);
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("nexus-session-title-updated", {
            detail: { sessionId, title: generatedTitle },
          })
        );
      }

      return generatedTitle;
    }
  } catch (err) {
    console.warn("[chatStore] Auto-titling error:", err);
  }

  return "New Chat";
}

// -------------------------------------------------------------
// BACKWARD COMPATIBILITY & HELPER ALIASES
// -------------------------------------------------------------

export const createDefaultSession = createNewSessionItem;
export const sanitizeChatSessions = sanitizeSessionsList;

export function loadUserSessionsFromStorage(userEmail?: string): {
  sessions: ChatSession[];
  messagesMap: Record<string, ChatMessageData[]>;
} {
  const sessions = loadStoredSessions(userEmail);
  const messagesMap = loadStoredMessagesMap(userEmail);

  if (sessions.length === 0) {
    const defaultSess = createNewSessionItem("New Agent Chat");
    return {
      sessions: [defaultSess],
      messagesMap: { [defaultSess.id]: [] },
    };
  }

  return { sessions, messagesMap };
}

export function saveUserSessionsToStorage(
  userEmail: string | undefined,
  sessions: ChatSession[],
  messagesMap: Record<string, ChatMessageData[]>
): void {
  saveStoredSessions(sessions, userEmail);
  saveStoredMessagesMap(messagesMap, userEmail);
}

export function deleteSessionFromStorage(sessionId: string, userEmail?: string): {
  updatedSessions: ChatSession[];
  updatedMessagesMap: Record<string, ChatMessageData[]>;
} {
  let updatedSessions: ChatSession[] = [];
  let updatedMessagesMap: Record<string, ChatMessageData[]> = {};

  try {
    const userKey = getUserStorageKey(userEmail);
    const primaryKey = `${userKey}_sessions`;
    const rawSessions = localStorage.getItem(primaryKey);
    if (rawSessions) {
      const parsed = JSON.parse(rawSessions);
      updatedSessions = (Array.isArray(parsed) ? parsed : [])
        .filter((s: any) => s && String(s.id).trim() !== String(sessionId).trim())
        .map((s, idx) => sanitizeSession(s, idx));
      localStorage.setItem(primaryKey, JSON.stringify(updatedSessions));
    }

    const msgKey = `${userKey}_msgs`;
    const rawMsgs = localStorage.getItem(msgKey);
    if (rawMsgs) {
      const parsed = JSON.parse(rawMsgs);
      if (parsed && typeof parsed === "object") {
        delete parsed[sessionId];
        updatedMessagesMap = sanitizeMessagesMap(parsed);
        localStorage.setItem(msgKey, JSON.stringify(updatedMessagesMap));
      }
    }

    localStorage.removeItem(`messages_${sessionId}`);
    localStorage.removeItem(`session_${sessionId}`);
    localStorage.removeItem(`chat_${sessionId}`);
    localStorage.removeItem(`nexus_msgs_${sessionId}`);
  } catch (err) {
    console.warn("[chatStore] deleteSessionFromStorage warning:", err);
  }

  return { updatedSessions, updatedMessagesMap };
}

export function clearAllSessionsFromStorage(userEmail?: string): {
  initialSession: ChatSession;
  initialMessagesMap: Record<string, ChatMessageData[]>;
  freshSession: ChatSession;
  sessions: ChatSession[];
  messagesMap: Record<string, ChatMessageData[]>;
} {
  const result = clearAllStoredSessions(userEmail);
  return {
    initialSession: result.freshSession,
    initialMessagesMap: result.messagesMap,
    freshSession: result.freshSession,
    sessions: result.sessions,
    messagesMap: result.messagesMap,
  };
}

