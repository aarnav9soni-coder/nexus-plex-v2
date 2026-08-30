import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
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
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  measurementId?: string;
  firestoreDatabaseId?: string;
  oAuthClientId?: string;
}

export const firebaseConfig: FirebaseConfig = {
  apiKey: firebaseConfigJson.apiKey,
  authDomain: firebaseConfigJson.authDomain,
  projectId: firebaseConfigJson.projectId,
  storageBucket: firebaseConfigJson.storageBucket,
  messagingSenderId: firebaseConfigJson.messagingSenderId,
  appId: firebaseConfigJson.appId,
  measurementId: firebaseConfigJson.measurementId || undefined,
  oAuthClientId: firebaseConfigJson.oAuthClientId || undefined,
};

// Initialize Firebase App
export const firebaseApp: FirebaseApp =
  getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export const app: FirebaseApp = firebaseApp;

// Initialize Firebase Auth
export const auth: Auth = getAuth(firebaseApp);

// Configure permanent browser local persistence for Auth
if (typeof window !== "undefined") {
  setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn("[Firebase Auth] setPersistence warning:", err);
  });
}

// Initialize Firestore
export const db: Firestore =
  firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== "(default)"
    ? getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId)
    : getFirestore(firebaseApp);

// Initialize Google Auth Provider
export const googleProvider: GoogleAuthProvider = new GoogleAuthProvider();
googleProvider.addScope("email");
googleProvider.addScope("profile");
googleProvider.addScope("openid");
googleProvider.setCustomParameters({
  prompt: "select_account",
});

// Alias for backwards compatibility
export const googleAuthProvider = googleProvider;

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
    displayName: name,
    name,
    email,
    photoURL: avatar,
    avatar,
    token: token || undefined,
    isGuest: false,
    authProvider: "google",
    notificationsEnabled: true,
    createdAt: fbUser.metadata?.creationTime
      ? new Date(fbUser.metadata.creationTime).toLocaleDateString()
      : new Date().toLocaleDateString(),
  };
}

/**
 * Initiate Google Sign-In with Firebase Auth via resilient Dual-Method (Popup with automatic Redirect fallback)
 */
export async function signInWithGoogle(): Promise<{
  user: UserProfile | null;
  error: Error | null;
  isUnauthorizedDomain?: boolean;
}> {
  const provider = googleProvider;
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    let result: any = null;
    try {
      result = await signInWithPopup(auth, provider);
    } catch (popupErr: any) {
      const pCode = popupErr?.code || "";
      const pMsg = popupErr?.message || "";

      // If domain itself is unauthorized, redirect will also fail with unauthorized-domain
      if (
        pCode === "auth/unauthorized-domain" ||
        pMsg.includes("unauthorized-domain") ||
        pMsg.includes("unauthorized domain")
      ) {
        return {
          user: null,
          error: popupErr instanceof Error ? popupErr : new Error(pMsg || "auth/unauthorized-domain"),
          isUnauthorizedDomain: true,
        };
      }

      // Check for popup failure, block, or iframe constraints that require redirect fallback
      if (
        pCode === "auth/popup-blocked" ||
        pCode === "auth/popup-closed-by-user" ||
        pCode === "auth/cancelled-popup-request" ||
        pCode === "auth/operation-not-supported-in-this-environment" ||
        pMsg.includes("popup") ||
        pMsg.includes("blocked")
      ) {
        try {
          await signInWithRedirect(auth, provider);
          return { user: null, error: null };
        } catch (redirectErr: any) {
          const rCode = redirectErr?.code || "";
          const rMsg = redirectErr?.message || "";
          if (
            rCode === "auth/unauthorized-domain" ||
            rMsg.includes("unauthorized-domain") ||
            rMsg.includes("unauthorized domain")
          ) {
            return {
              user: null,
              error: redirectErr instanceof Error ? redirectErr : new Error(rMsg || "auth/unauthorized-domain"),
              isUnauthorizedDomain: true,
            };
          }
          console.warn("[Firebase Auth] Redirect fallback notice:", redirectErr);
          throw redirectErr;
        }
      }
      throw popupErr;
    }

    if (!result?.user) {
      return { user: null, error: new Error("No user returned from Google Auth") };
    }

    const credential = GoogleAuthProvider.credentialFromResult(result);
    const token = credential?.accessToken;
    let profile = mapFirebaseUserToProfile(result.user, token);

    // Fetch existing profile from Firestore to recover saved API keys and settings
    try {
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
    } catch (fsErr) {
      console.warn("[Firebase Auth] Firestore user profile sync notice:", fsErr);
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

    console.warn(
      `[Firebase Auth] Google Sign-In error (${errCode || "unknown"}): ${errMsg}. Handling with resilient fallback.`
    );

    return {
      user: null,
      error: err instanceof Error ? err : new Error(errMsg),
      isUnauthorizedDomain,
    };
  }
}

/**
 * Creates a standard Guest User Profile for zero-friction fallback
 */
export function createGuestProfile(name: string = "Guest User"): UserProfile {
  const guestId = "guest_" + Date.now();
  const guestProfile: UserProfile = {
    id: guestId,
    displayName: name,
    name: name,
    email: "",
    photoURL: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(name)}`,
    avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(name)}`,
    isGuest: true,
    authProvider: "guest",
    notificationsEnabled: true,
    createdAt: new Date().toLocaleDateString(),
  };

  try {
    if (typeof window !== "undefined") {
      localStorage.setItem("nexus_user_session", JSON.stringify(guestProfile));
      localStorage.setItem("nexus_user_profile", JSON.stringify(guestProfile));
      localStorage.setItem(NEXUS_USER_NAME_KEY, name);
    }
  } catch (_) {}

  return guestProfile;
}

/**
 * Robust authentication handler for Google provider that ensures compatibility with restricted domains
 * by defaulting to guest authentication if auth fails or domain is restricted.
 */
export async function signInWithGoogleOrGuest(
  fallbackName: string = "Guest User"
): Promise<{ user: UserProfile; wasFallback: boolean; error?: Error }> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    if (result?.user) {
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken;
      const profile = mapFirebaseUserToProfile(result.user, token);

      try {
        const existingDoc = await getUserProfileFromFirestore(result.user.uid);
        if (existingDoc) {
          Object.assign(profile, existingDoc);
        } else {
          await saveUserProfileToFirestore(profile);
        }
      } catch (fsErr) {
        console.warn("[Firebase Auth] Profile sync notice:", fsErr);
      }

      saveUser(profile);
      if (typeof window !== "undefined") {
        localStorage.setItem("nexus_user_session", JSON.stringify(profile));
        localStorage.setItem("nexus_user_profile", JSON.stringify(profile));
      }

      return { user: profile, wasFallback: false };
    }
  } catch (error: any) {
    console.warn(
      "[Firebase Auth] Google Provider encountered error or domain restriction. Defaulting to Guest Authentication:",
      error
    );
  }

  // Activate Guest Profile Fallback
  const guest = createGuestProfile(fallbackName);
  saveUser(guest);
  return { user: guest, wasFallback: true };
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

      try {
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
      } catch (fsErr) {
        console.warn("[Firebase Auth] Firestore user profile sync notice on redirect:", fsErr);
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
  } catch (err: any) {
    const errCode = err?.code || "";
    const errMsg = err?.message || "";
    if (
      errCode === "auth/unauthorized-domain" ||
      errMsg.includes("unauthorized-domain") ||
      errMsg.includes("unauthorized domain")
    ) {
      // Expected in unwhitelisted preview/sandboxed domains
      return null;
    }
    console.warn("[Firebase Auth] Redirect result check notice:", err);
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
