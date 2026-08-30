import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User as FirebaseUser,
  Auth,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  deleteDoc,
  query,
  orderBy,
  onSnapshot,
  Firestore,
  writeBatch,
} from "firebase/firestore";
import firebaseConfigJson from "../../firebase-applet-config.json";
import { UserProfile, saveUser, NEXUS_USER_NAME_KEY } from "@/utils/userStore";
import { ChatMessageData } from "@/utils/GeminiClient";
import { ChatSession } from "@/components/Sidebar";

export interface FirebaseConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  measurementId?: string;
  oAuthClientId?: string;
}

const config: FirebaseConfig = firebaseConfigJson as FirebaseConfig;

export const firebaseApp: FirebaseApp =
  getApps().length === 0 ? initializeApp(config) : getApp();

export const auth: Auth = getAuth(firebaseApp);

export const db: Firestore =
  config.firestoreDatabaseId && config.firestoreDatabaseId !== "(default)"
    ? getFirestore(firebaseApp, config.firestoreDatabaseId)
    : getFirestore(firebaseApp);

export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({
  prompt: "select_account",
});

/**
 * Maps a Firebase user to the application's UserProfile type
 */
export function mapFirebaseUserToProfile(fbUser: FirebaseUser, token?: string): UserProfile {
  const email = (fbUser.email || `user_${fbUser.uid.slice(0, 8)}@workspace.ai`).toLowerCase().trim();
  
  // Extract display name or provider display name
  let rawName = fbUser.displayName;
  if (!rawName && fbUser.providerData && fbUser.providerData.length > 0) {
    rawName = fbUser.providerData[0]?.displayName || "";
  }
  if (!rawName) {
    const emailPrefix = email.split("@")[0] || "";
    // Clean email prefix into a capitalized name e.g. "aarnav.soni" -> "Aarnav"
    const cleaned = emailPrefix.replace(/[._-].*$/, "").replace(/[0-9]/g, "");
    rawName = cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : "Friend";
  }

  const name = rawName.trim();
  const avatar =
    fbUser.photoURL ||
    (fbUser.providerData && fbUser.providerData[0]?.photoURL) ||
    `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(email || name)}`;

  // Automatically persist preferred name for the AI system prompt if not manually overridden
  try {
    if (typeof window !== "undefined" && name && name !== "Friend" && name !== "User") {
      localStorage.setItem(NEXUS_USER_NAME_KEY, name);
      window.dispatchEvent(new CustomEvent("nexus-user-name-updated", { detail: { name } }));
    }
  } catch (_) {}

  return {
    id: fbUser.uid,
    name,
    email,
    avatar,
    token: token || undefined,
    authProvider: "google",
    notificationsEnabled: true,
    createdAt: fbUser.metadata?.creationTime
      ? new Date(fbUser.metadata.creationTime).toLocaleDateString()
      : new Date().toLocaleDateString(),
  };
}

/**
 * Initiate Google Sign-In with Firebase Auth via Dual-Method (Popup to Redirect fallback loop)
 */
export async function signInWithGoogle(): Promise<{
  user: UserProfile | null;
  error: Error | null;
  isUnauthorizedDomain?: boolean;
}> {
  try {
    let result: any = null;
    try {
      result = await signInWithPopup(auth, googleAuthProvider);
    } catch (popupErr: any) {
      const pCode = popupErr?.code || "";
      const pMsg = popupErr?.message || "";

      // If popup was blocked or cancelled, trigger fallback redirect
      if (
        pCode === "auth/popup-blocked" ||
        pCode === "auth/cancelled-popup-request" ||
        pCode === "auth/popup-closed-by-user" ||
        pMsg.includes("popup")
      ) {
        console.log("[Firebase Auth] Popup blocked or closed; initiating signInWithRedirect fallback...");
        await signInWithRedirect(auth, googleAuthProvider);
        return { user: null, error: null };
      }
      throw popupErr;
    }

    const credential = GoogleAuthProvider.credentialFromResult(result);
    const token = credential?.accessToken;
    let profile = mapFirebaseUserToProfile(result.user, token);

    // Fetch existing profile from Firestore to recover saved API keys and settings
    const existingDoc = await getUserProfileFromFirestore(result.user.uid);
    if (existingDoc) {
      profile = {
        ...profile,
        ...existingDoc,
        token: token || profile.token,
        avatar: profile.avatar || existingDoc.avatar,
        name: profile.name || existingDoc.name,
      };
    } else {
      await saveUserProfileToFirestore(profile);
    }

    // Persist locally and sync state
    saveUser(profile);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(NEXUS_USER_NAME_KEY, profile.name);
        window.dispatchEvent(new CustomEvent("nexus-user-name-updated", { detail: { name: profile.name } }));
      } catch (_) {}
    }

    return { user: profile, error: null };
  } catch (err: any) {
    const errCode = err?.code || "";
    const errMsg = err?.message || String(err);
    const isUnauthorizedDomain =
      errCode === "auth/unauthorized-domain" ||
      errMsg.includes("unauthorized-domain") ||
      errMsg.includes("unauthorized domain") ||
      errMsg.includes("auth/operation-not-allowed");

    const currentHost = typeof window !== "undefined" ? window.location.hostname : "your-domain.com";

    if (isUnauthorizedDomain) {
      console.warn(`[Firebase Auth] Domain restriction detected for "${currentHost}". Add this domain in Firebase Console -> Authentication -> Settings -> Authorized Domains.`);
    } else {
      console.warn("[Firebase Auth] Google Sign-In error:", {
        code: errCode,
        message: errMsg,
      });
    }

    return {
      user: null,
      error: err instanceof Error ? err : new Error(errMsg),
      isUnauthorizedDomain,
    };
  }
}

/**
 * Checks for pending Google OAuth redirect completion on page load
 */
export async function checkGoogleRedirectResult(): Promise<UserProfile | null> {
  try {
    const result = await getRedirectResult(auth);
    if (result && result.user) {
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken;
      let profile = mapFirebaseUserToProfile(result.user, token);

      const existingDoc = await getUserProfileFromFirestore(result.user.uid);
      if (existingDoc) {
        profile = {
          ...profile,
          ...existingDoc,
          token: token || profile.token,
          avatar: profile.avatar || existingDoc.avatar,
          name: profile.name || existingDoc.name,
        };
      } else {
        await saveUserProfileToFirestore(profile);
      }

      saveUser(profile);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(NEXUS_USER_NAME_KEY, profile.name);
          window.dispatchEvent(new CustomEvent("nexus-user-name-updated", { detail: { name: profile.name } }));
        } catch (_) {}
      }

      return profile;
    }
  } catch (err) {
    console.warn("[Firebase Auth] Redirect result check error:", err);
  }
  return null;
}

/**
 * Sign out of Firebase Auth
 */
export async function signOutFirebase(): Promise<void> {
  try {
    await firebaseSignOut(auth);
  } catch (err) {
    console.warn("[Firebase Auth] Sign out error:", err);
  }
}

/**
 * Saves user profile and all isolated API keys to Firestore `/users/{userId}`
 */
export async function saveUserProfileToFirestore(profile: UserProfile): Promise<void> {
  try {
    if (!profile.id || profile.authProvider === "guest") return;
    const userRef = doc(db, "users", profile.id);
    const payload: any = {
      id: profile.id,
      name: profile.name,
      email: profile.email,
      avatar: profile.avatar,
      authProvider: profile.authProvider || "google",
      notificationsEnabled: profile.notificationsEnabled ?? true,
      updatedAt: new Date().toISOString(),
    };

    if (profile.apiKeys) payload.apiKeys = profile.apiKeys;
    if (profile.geminiApiKey) payload.geminiApiKey = profile.geminiApiKey;
    if (profile.openAiApiKey) payload.openAiApiKey = profile.openAiApiKey;
    if (profile.groqApiKey) payload.groqApiKey = profile.groqApiKey;
    if (profile.openRouterApiKey) payload.openRouterApiKey = profile.openRouterApiKey;
    if (profile.anthropicApiKey) payload.anthropicApiKey = profile.anthropicApiKey;
    if (profile.xaiApiKey) payload.xaiApiKey = profile.xaiApiKey;
    if (profile.mistralApiKey) payload.mistralApiKey = profile.mistralApiKey;
    if (profile.deepSeekApiKey) payload.deepSeekApiKey = profile.deepSeekApiKey;
    if (profile.selectedProvider) payload.selectedProvider = profile.selectedProvider;
    if (profile.keyStatuses) payload.keyStatuses = profile.keyStatuses;

    await setDoc(userRef, payload, { merge: true });
  } catch (err) {
    console.warn("[Firestore] Failed to save user profile:", err);
  }
}

/**
 * Saves user API keys directly to Firestore `/users/{userId}`
 */
export async function saveUserApiKeysToFirestore(
  userId: string,
  apiKeys: Record<string, string>,
  statuses?: Record<string, string>
): Promise<void> {
  try {
    if (!userId || userId.startsWith("usr_guest_")) return;
    const userRef = doc(db, "users", userId);
    const payload: any = {
      apiKeys,
      updatedAt: new Date().toISOString(),
    };

    if (apiKeys.gemini !== undefined) payload.geminiApiKey = apiKeys.gemini;
    if (apiKeys.openai !== undefined) payload.openAiApiKey = apiKeys.openai;
    if (apiKeys.groq !== undefined) payload.groqApiKey = apiKeys.groq;
    if (apiKeys.openrouter !== undefined) payload.openRouterApiKey = apiKeys.openrouter;
    if (apiKeys.anthropic !== undefined) payload.anthropicApiKey = apiKeys.anthropic;
    if (apiKeys.xai !== undefined) payload.xaiApiKey = apiKeys.xai;
    if (apiKeys.mistral !== undefined) payload.mistralApiKey = apiKeys.mistral;
    if (apiKeys.deepseek !== undefined) payload.deepSeekApiKey = apiKeys.deepseek;
    if (statuses) payload.keyStatuses = statuses;

    await setDoc(userRef, payload, { merge: true });
  } catch (err) {
    console.warn("[Firestore] Failed to save user API keys:", err);
  }
}

/**
 * Get user profile and stored API keys from Firestore `/users/{userId}`
 */
export async function getUserProfileFromFirestore(userId: string): Promise<UserProfile | null> {
  try {
    if (!userId || userId.startsWith("usr_guest_")) return null;
    const userRef = doc(db, "users", userId);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
  } catch (err) {
    console.warn("[Firestore] Failed to get user profile:", err);
  }
  return null;
}

/**
 * Convenience helper to fetch only API keys from Firestore for a given user
 */
export async function getUserApiKeysFromFirestore(userId: string): Promise<Record<string, string> | null> {
  try {
    if (!userId || userId.startsWith("usr_guest_")) return null;
    const profile = await getUserProfileFromFirestore(userId);
    if (!profile) return null;
    const keys: Record<string, string> = {};
    if (profile.geminiApiKey) keys.gemini = profile.geminiApiKey;
    if (profile.openAiApiKey) keys.openai = profile.openAiApiKey;
    if (profile.groqApiKey) keys.groq = profile.groqApiKey;
    if (profile.openRouterApiKey) keys.openrouter = profile.openRouterApiKey;
    if (profile.anthropicApiKey) keys.anthropic = profile.anthropicApiKey;
    if (profile.xaiApiKey) keys.xai = profile.xaiApiKey;
    if (profile.mistralApiKey) keys.mistral = profile.mistralApiKey;
    if (profile.deepSeekApiKey) keys.deepseek = profile.deepSeekApiKey;
    if (profile.apiKeys) {
      Object.assign(keys, profile.apiKeys);
    }
    return keys;
  } catch (err) {
    console.warn("[Firestore] Failed to get API keys from Firestore:", err);
    return null;
  }
}

/**
 * Subscribe to real-time chat sessions for a user `/users/{userId}/sessions`
 */
export function subscribeUserSessions(
  userId: string,
  onUpdate: (sessions: ChatSession[]) => void
): () => void {
  if (!userId || userId.startsWith("usr_guest_")) {
    return () => {};
  }

  try {
    const sessionsCol = collection(db, "users", userId, "sessions");
    const q = query(sessionsCol, orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const sessions: ChatSession[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          sessions.push({
            id: docSnap.id,
            title: data.title || "New Chat",
            createdAt: data.createdAt || new Date().toLocaleDateString(),
            messagesCount: data.messagesCount || 0,
          });
        });
        onUpdate(sessions);
      },
      (err) => {
        console.warn("[Firestore] Sessions subscription warning:", err);
      }
    );

    return unsubscribe;
  } catch (err) {
    console.warn("[Firestore] Error setting up sessions subscription:", err);
    return () => {};
  }
}

/**
 * Saves or updates a session in Firestore `/users/{userId}/sessions/{sessionId}`
 */
export async function saveSessionToFirestore(
  userId: string,
  session: ChatSession
): Promise<void> {
  if (!userId || !session || !session.id || userId.startsWith("usr_guest_")) return;
  try {
    const sessionRef = doc(db, "users", userId, "sessions", session.id);
    await setDoc(
      sessionRef,
      {
        id: session.id,
        title: session.title || "New Chat",
        createdAt: session.createdAt || new Date().toLocaleDateString(),
        messagesCount: session.messagesCount || 0,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn("[Firestore] Failed to save session:", err);
  }
}

/**
 * Delete a session and its subcollection from Firestore safely without throwing errors
 */
export async function deleteSessionFromFirestore(
  userId: string,
  sessionId: string
): Promise<void> {
  if (!userId || !sessionId || typeof sessionId !== "string" || userId.startsWith("usr_guest_")) return;
  try {
    const sessionRef = doc(db, "users", userId, "sessions", sessionId);
    await deleteDoc(sessionRef).catch(() => {});

    // Clean up messages subcollection
    const msgsCol = collection(db, "users", userId, "sessions", sessionId, "messages");
    const msgsSnap = await getDocs(msgsCol).catch(() => null);
    if (msgsSnap && !msgsSnap.empty) {
      const batch = writeBatch(db);
      msgsSnap.forEach((mDoc) => {
        batch.delete(mDoc.ref);
      });
      await batch.commit().catch(() => {});
    }
  } catch (err) {
    console.warn("[Firestore] Failed to delete session:", err);
  }
}

/**
 * Clear all chat sessions for a user safely without throwing errors
 */
export async function clearAllUserSessionsFromFirestore(userId: string): Promise<void> {
  if (!userId || userId.startsWith("usr_guest_")) return;
  try {
    const sessionsCol = collection(db, "users", userId, "sessions");
    const sessionsSnap = await getDocs(sessionsCol).catch(() => null);
    if (sessionsSnap && !sessionsSnap.empty) {
      // Chunk batches in sets of 200 to stay well within Firestore 500 ops limit
      for (const sDoc of sessionsSnap.docs) {
        try {
          await deleteDoc(sDoc.ref).catch(() => {});
          const msgsCol = collection(db, "users", userId, "sessions", sDoc.id, "messages");
          const msgsSnap = await getDocs(msgsCol).catch(() => null);
          if (msgsSnap && !msgsSnap.empty) {
            const batch = writeBatch(db);
            msgsSnap.forEach((mDoc) => batch.delete(mDoc.ref));
            await batch.commit().catch(() => {});
          }
        } catch {}
      }
    }
  } catch (err) {
    console.warn("[Firestore] Failed to clear all sessions:", err);
  }
}

/**
 * Subscribe to messages of a session `/users/{userId}/sessions/{sessionId}/messages`
 */
export function subscribeSessionMessages(
  userId: string,
  sessionId: string,
  onUpdate: (messages: ChatMessageData[]) => void
): () => void {
  if (!userId || !sessionId || userId.startsWith("usr_guest_")) {
    return () => {};
  }

  try {
    const msgsCol = collection(db, "users", userId, "sessions", sessionId, "messages");
    const q = query(msgsCol, orderBy("order", "asc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const messages: ChatMessageData[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          messages.push({
            id: docSnap.id,
            sender: data.sender || "ai",
            text: data.text || "",
            timestamp: data.timestamp || "",
            isStreaming: false,
            commandType: data.commandType,
            mediaUrl: data.mediaUrl,
            audioUrl: data.audioUrl,
            files: data.files,
          });
        });
        if (messages.length > 0) {
          onUpdate(messages);
        }
      },
      (err) => {
        console.warn("[Firestore] Messages subscription warning:", err);
      }
    );

    return unsubscribe;
  } catch (err) {
    console.warn("[Firestore] Error setting up messages subscription:", err);
    return () => {};
  }
}

/**
 * Save messages batch to Firestore
 */
export async function saveMessagesToFirestore(
  userId: string,
  sessionId: string,
  messages: ChatMessageData[]
): Promise<void> {
  if (!userId || !sessionId || userId.startsWith("usr_guest_") || messages.length === 0) return;
  try {
    const batch = writeBatch(db);
    messages.forEach((msg, idx) => {
      if (msg.isStreaming) return; // do not store intermediate stream chunks
      const msgRef = doc(db, "users", userId, "sessions", sessionId, "messages", msg.id);
      const cleanData: any = {
        id: msg.id,
        sessionId,
        userId,
        sender: msg.sender,
        text: msg.text || "",
        timestamp: msg.timestamp || new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        order: idx,
        updatedAt: new Date().toISOString(),
      };
      if (msg.commandType) cleanData.commandType = msg.commandType;
      if (msg.mediaUrl) cleanData.mediaUrl = msg.mediaUrl;
      if (msg.audioUrl) cleanData.audioUrl = msg.audioUrl;
      if (msg.files && msg.files.length > 0) {
        cleanData.files = msg.files.map((f) => ({
          name: f.name,
          type: f.type,
          dataUrl: f.dataUrl ? (f.dataUrl.length > 50000 ? "" : f.dataUrl) : "",
          textContent: f.textContent ? f.textContent.slice(0, 5000) : "",
        }));
      }
      batch.set(msgRef, cleanData, { merge: true });
    });

    await batch.commit();
  } catch (err) {
    console.warn("[Firestore] Failed to save messages:", err);
  }
}
