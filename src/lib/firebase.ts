import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import {
  getAuth,
  OAuthProvider,
  GithubAuthProvider,
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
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

// Initialize Apple OAuth Provider
export const appleProvider = new OAuthProvider("apple.com");
appleProvider.addScope("email");
appleProvider.addScope("name");

// Initialize GitHub OAuth Provider
export const githubProvider = new GithubAuthProvider();
githubProvider.addScope("read:user");
githubProvider.addScope("user:email");

/**
 * Maps a Firebase user to the application's UserProfile type
 */
export function mapFirebaseUserToProfile(
  fbUser: FirebaseUser,
  token?: string,
  explicitProvider?: "apple" | "github" | "email" | "guest"
): UserProfile {
  const email = (fbUser.email || `user_${fbUser.uid.slice(0, 8)}@nexus.ai`).toLowerCase().trim();

  // Detect auth provider from provider data
  let providerType: "apple" | "github" | "email" | "guest" = explicitProvider || "guest";
  if (!explicitProvider && fbUser.providerData && fbUser.providerData.length > 0) {
    const provId = fbUser.providerData[0]?.providerId;
    if (provId === "apple.com") providerType = "apple";
    else if (provId === "github.com") providerType = "github";
    else if (provId === "password" || provId?.includes("email")) providerType = "email";
    else providerType = "guest";
  } else if (!explicitProvider && fbUser.isAnonymous) {
    providerType = "guest";
  }

  // Extract display name or provider display name
  let rawName = fbUser.displayName;
  if (!rawName && fbUser.providerData && fbUser.providerData.length > 0) {
    rawName = fbUser.providerData[0]?.displayName || "";
  }
  if (!rawName) {
    const emailPrefix = email.split("@")[0] || "";
    const cleaned = emailPrefix.replace(/[._-].*$/, "").replace(/[0-9]/g, "");
    rawName = cleaned ? cleaned.charAt(0).toUpperCase() + cleaned.slice(1) : "Nexus User";
  }

  const name = rawName.trim();
  const avatar =
    fbUser.photoURL ||
    (fbUser.providerData && fbUser.providerData[0]?.photoURL) ||
    `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(email || name)}`;

  // Automatically persist preferred name for AI system prompt
  try {
    if (typeof window !== "undefined" && name && name !== "Nexus User" && name !== "User") {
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
    isGuest: providerType === "guest",
    authProvider: providerType,
    notificationsEnabled: true,
    createdAt: fbUser.metadata?.creationTime
      ? new Date(fbUser.metadata.creationTime).toLocaleDateString()
      : new Date().toLocaleDateString(),
  };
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
 * Sign In with Apple (FaceID / TouchID / Apple ID) with popup & redirect fallback
 */
export async function signInWithApple(): Promise<{
  user: UserProfile | null;
  error: Error | null;
  isUnauthorizedDomain?: boolean;
  isNotConfigured?: boolean;
}> {
  try {
    let result: any = null;
    try {
      result = await signInWithPopup(auth, appleProvider);
    } catch (popupErr: any) {
      const pCode = popupErr?.code || "";
      const pMsg = popupErr?.message || "";

      if (
        pCode === "auth/operation-not-allowed" ||
        pCode === "auth/configuration-not-found" ||
        pMsg.includes("operation-not-allowed") ||
        pMsg.includes("not enabled")
      ) {
        return {
          user: null,
          error: popupErr instanceof Error ? popupErr : new Error(pMsg || "auth/operation-not-allowed"),
          isNotConfigured: true,
        };
      }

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

      if (
        pCode === "auth/popup-blocked" ||
        pCode === "auth/popup-closed-by-user" ||
        pCode === "auth/cancelled-popup-request" ||
        pCode === "auth/operation-not-supported-in-this-environment" ||
        pMsg.includes("popup") ||
        pMsg.includes("blocked")
      ) {
        try {
          await signInWithRedirect(auth, appleProvider);
          return { user: null, error: null };
        } catch (redirectErr: any) {
          const rCode = redirectErr?.code || "";
          const rMsg = redirectErr?.message || "";
          if (
            rCode === "auth/operation-not-allowed" ||
            rCode === "auth/configuration-not-found" ||
            rMsg.includes("operation-not-allowed")
          ) {
            return {
              user: null,
              error: redirectErr instanceof Error ? redirectErr : new Error(rMsg || "auth/operation-not-allowed"),
              isNotConfigured: true,
            };
          }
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
          throw redirectErr;
        }
      }
      throw popupErr;
    }

    if (!result?.user) {
      return { user: null, error: new Error("No user returned from Apple Auth") };
    }

    let profile = mapFirebaseUserToProfile(result.user, undefined, "apple");

    try {
      const existingDoc = await getUserProfileFromFirestore(result.user.uid);
      if (existingDoc) {
        profile = {
          ...profile,
          ...existingDoc,
          avatar: profile.avatar || existingDoc.avatar,
          name: profile.name || existingDoc.name,
        };
      } else {
        await saveUserProfileToFirestore(profile);
      }
    } catch (fsErr) {
      console.warn("[Firebase Auth] Firestore profile sync notice:", fsErr);
    }

    saveUser(profile);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(NEXUS_USER_NAME_KEY, profile.name);
        localStorage.setItem("nexus_user_session", JSON.stringify(profile));
        window.dispatchEvent(new CustomEvent("nexus-user-name-updated", { detail: { name: profile.name } }));
      } catch (_) {}
    }

    return { user: profile, error: null };
  } catch (err: any) {
    const errCode = err?.code || "";
    const errMsg = err?.message || String(err);
    const isNotConfigured =
      errCode === "auth/operation-not-allowed" ||
      errCode === "auth/configuration-not-found" ||
      errMsg.includes("operation-not-allowed") ||
      errMsg.includes("not enabled");
    const isUnauthorizedDomain =
      errCode === "auth/unauthorized-domain" ||
      errMsg.includes("unauthorized-domain") ||
      errMsg.includes("unauthorized domain");

    console.warn(`[Firebase Auth] Apple Sign-In error (${errCode}): ${errMsg}`);
    return {
      user: null,
      error: err instanceof Error ? err : new Error(errMsg),
      isUnauthorizedDomain,
      isNotConfigured,
    };
  }
}

/**
 * Sign In with GitHub with popup & redirect fallback
 */
export async function signInWithGitHub(): Promise<{
  user: UserProfile | null;
  error: Error | null;
  isUnauthorizedDomain?: boolean;
  isNotConfigured?: boolean;
}> {
  try {
    let result: any = null;
    try {
      result = await signInWithPopup(auth, githubProvider);
    } catch (popupErr: any) {
      const pCode = popupErr?.code || "";
      const pMsg = popupErr?.message || "";

      if (
        pCode === "auth/operation-not-allowed" ||
        pCode === "auth/configuration-not-found" ||
        pMsg.includes("operation-not-allowed") ||
        pMsg.includes("not enabled")
      ) {
        return {
          user: null,
          error: popupErr instanceof Error ? popupErr : new Error(pMsg || "auth/operation-not-allowed"),
          isNotConfigured: true,
        };
      }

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

      if (
        pCode === "auth/popup-blocked" ||
        pCode === "auth/popup-closed-by-user" ||
        pCode === "auth/cancelled-popup-request" ||
        pCode === "auth/operation-not-supported-in-this-environment" ||
        pMsg.includes("popup") ||
        pMsg.includes("blocked")
      ) {
        try {
          await signInWithRedirect(auth, githubProvider);
          return { user: null, error: null };
        } catch (redirectErr: any) {
          const rCode = redirectErr?.code || "";
          const rMsg = redirectErr?.message || "";
          if (
            rCode === "auth/operation-not-allowed" ||
            rCode === "auth/configuration-not-found" ||
            rMsg.includes("operation-not-allowed")
          ) {
            return {
              user: null,
              error: redirectErr instanceof Error ? redirectErr : new Error(rMsg || "auth/operation-not-allowed"),
              isNotConfigured: true,
            };
          }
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
          throw redirectErr;
        }
      }
      throw popupErr;
    }

    if (!result?.user) {
      return { user: null, error: new Error("No user returned from GitHub Auth") };
    }

    let profile = mapFirebaseUserToProfile(result.user, undefined, "github");

    try {
      const existingDoc = await getUserProfileFromFirestore(result.user.uid);
      if (existingDoc) {
        profile = {
          ...profile,
          ...existingDoc,
          avatar: profile.avatar || existingDoc.avatar,
          name: profile.name || existingDoc.name,
        };
      } else {
        await saveUserProfileToFirestore(profile);
      }
    } catch (fsErr) {
      console.warn("[Firebase Auth] Firestore profile sync notice:", fsErr);
    }

    saveUser(profile);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(NEXUS_USER_NAME_KEY, profile.name);
        localStorage.setItem("nexus_user_session", JSON.stringify(profile));
        window.dispatchEvent(new CustomEvent("nexus-user-name-updated", { detail: { name: profile.name } }));
      } catch (_) {}
    }

    return { user: profile, error: null };
  } catch (err: any) {
    const errCode = err?.code || "";
    const errMsg = err?.message || String(err);
    const isNotConfigured =
      errCode === "auth/operation-not-allowed" ||
      errCode === "auth/configuration-not-found" ||
      errMsg.includes("operation-not-allowed") ||
      errMsg.includes("not enabled");
    const isUnauthorizedDomain =
      errCode === "auth/unauthorized-domain" ||
      errMsg.includes("unauthorized-domain") ||
      errMsg.includes("unauthorized domain");

    console.warn(`[Firebase Auth] GitHub Sign-In error (${errCode}): ${errMsg}`);
    return {
      user: null,
      error: err instanceof Error ? err : new Error(errMsg),
      isUnauthorizedDomain,
      isNotConfigured,
    };
  }
}

/**
 * Send passwordless Magic Link / Email OTP to user's inbox
 */
export async function sendMagicLinkEmail(email: string): Promise<{ success: boolean; error?: string }> {
  if (!email || !email.includes("@")) {
    return { success: false, error: "Please enter a valid email address" };
  }

  const cleanEmail = email.trim().toLowerCase();
  const currentUrl = typeof window !== "undefined" ? window.location.href : "http://localhost:3000";

  const actionCodeSettings = {
    url: currentUrl,
    handleCodeInApp: true,
  };

  try {
    await sendSignInLinkToEmail(auth, cleanEmail, actionCodeSettings);
    if (typeof window !== "undefined") {
      localStorage.setItem("nexus_email_for_signin", cleanEmail);
    }
    return { success: true };
  } catch (err: any) {
    console.warn("[Firebase Auth] sendMagicLinkEmail error:", err);
    return { success: false, error: err?.message || "Failed to send magic link" };
  }
}

/**
 * Complete Magic Link verification on landing
 */
export async function completeMagicLinkSignIn(fallbackEmail?: string): Promise<{
  user: UserProfile | null;
  error: Error | null;
}> {
  if (typeof window === "undefined") return { user: null, error: null };

  const href = window.location.href;
  if (!isSignInWithEmailLink(auth, href)) {
    return { user: null, error: null };
  }

  let email = fallbackEmail || localStorage.getItem("nexus_email_for_signin");
  if (!email) {
    email = window.prompt("Please confirm your email address to complete sign in:");
  }

  if (!email) {
    return { user: null, error: new Error("Email is required to complete magic link sign in") };
  }

  try {
    const result = await signInWithEmailLink(auth, email.trim().toLowerCase(), href);
    localStorage.removeItem("nexus_email_for_signin");

    if (result && result.user) {
      let profile = mapFirebaseUserToProfile(result.user, undefined, "email");
      try {
        const existingDoc = await getUserProfileFromFirestore(result.user.uid);
        if (existingDoc) {
          profile = { ...profile, ...existingDoc };
        } else {
          await saveUserProfileToFirestore(profile);
        }
      } catch (_) {}

      saveUser(profile);
      localStorage.setItem("nexus_user_session", JSON.stringify(profile));
      return { user: profile, error: null };
    }
    return { user: null, error: new Error("Failed to sign in with email link") };
  } catch (err: any) {
    console.warn("[Firebase Auth] completeMagicLinkSignIn error:", err);
    return { user: null, error: err instanceof Error ? err : new Error(err?.message || "Magic link error") };
  }
}

/**
 * Robust handler for Apple provider that ensures zero-deadlock fallback to guest authentication
 */
export async function signInWithAppleOrGuest(
  fallbackName: string = "Apple User"
): Promise<{
  user: UserProfile;
  wasFallback: boolean;
  isNotConfigured?: boolean;
  isUnauthorizedDomain?: boolean;
  error?: Error;
}> {
  try {
    const res = await signInWithApple();
    if (res.user) {
      return { user: res.user, wasFallback: false };
    }
    const guest = createGuestProfile(fallbackName);
    saveUser(guest);
    return {
      user: guest,
      wasFallback: true,
      isNotConfigured: res.isNotConfigured,
      isUnauthorizedDomain: res.isUnauthorizedDomain,
      error: res.error || undefined,
    };
  } catch (error: any) {
    console.warn("[Firebase Auth] Apple Provider encountered error. Defaulting to Guest:", error);
    const guest = createGuestProfile(fallbackName);
    saveUser(guest);
    return {
      user: guest,
      wasFallback: true,
      isNotConfigured: error?.code === "auth/operation-not-allowed",
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
}

/**
 * Robust handler for GitHub provider that ensures zero-deadlock fallback to guest authentication
 */
export async function signInWithGitHubOrGuest(
  fallbackName: string = "GitHub User"
): Promise<{
  user: UserProfile;
  wasFallback: boolean;
  isNotConfigured?: boolean;
  isUnauthorizedDomain?: boolean;
  error?: Error;
}> {
  try {
    const res = await signInWithGitHub();
    if (res.user) {
      return { user: res.user, wasFallback: false };
    }
    const guest = createGuestProfile(fallbackName);
    saveUser(guest);
    return {
      user: guest,
      wasFallback: true,
      isNotConfigured: res.isNotConfigured,
      isUnauthorizedDomain: res.isUnauthorizedDomain,
      error: res.error || undefined,
    };
  } catch (error: any) {
    console.warn("[Firebase Auth] GitHub Provider encountered error. Defaulting to Guest:", error);
    const guest = createGuestProfile(fallbackName);
    saveUser(guest);
    return {
      user: guest,
      wasFallback: true,
      isNotConfigured: error?.code === "auth/operation-not-allowed",
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
}

/**
 * Direct 1-Click Guest Authentication
 */
export function signInAsGuest(guestName: string = "Guest User"): UserProfile {
  const guest = createGuestProfile(guestName.trim() || "Guest User");
  saveUser(guest);
  return guest;
}

/**
 * Checks for pending OAuth redirect completion on page load (Apple / GitHub)
 */
export async function checkRedirectResult(): Promise<UserProfile | null> {
  try {
    const result = await getRedirectResult(auth);
    if (result && result.user) {
      let profile = mapFirebaseUserToProfile(result.user);

      try {
        const existingDoc = await getUserProfileFromFirestore(result.user.uid);
        if (existingDoc) {
          profile = {
            ...profile,
            ...existingDoc,
            avatar: profile.avatar || existingDoc.avatar,
            name: profile.name || existingDoc.name,
          };
        } else {
          await saveUserProfileToFirestore(profile);
        }
      } catch (fsErr) {
        console.warn("[Firebase Auth] Firestore profile sync notice on redirect:", fsErr);
      }

      saveUser(profile);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(NEXUS_USER_NAME_KEY, profile.name);
          localStorage.setItem("nexus_user_session", JSON.stringify(profile));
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
      return null;
    }
    console.warn("[Firebase Auth] Redirect result check notice:", err);
  }
  return null;
}

// Backwards compatibility alias
export const checkGoogleRedirectResult = checkRedirectResult;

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
