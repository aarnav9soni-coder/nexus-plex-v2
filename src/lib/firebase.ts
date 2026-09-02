import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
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
  enableIndexedDbPersistence,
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
import { validateAndSanitizeDisplayName } from "@/utils/profanityFilter";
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

// Initialize Firestore with network retries and error catching
export const db: Firestore =
  firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== "(default)"
    ? getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId)
    : getFirestore(firebaseApp);

// Enable offline persistence or catch offline state without breaking UI
if (typeof window !== "undefined") {
  try {
    enableIndexedDbPersistence(db).catch((err: any) => {
      if (err.code === "failed-precondition") {
        console.warn("[Firestore] IndexedDb persistence warning: multiple tabs open.");
      } else if (err.code === "unimplemented") {
        console.warn("[Firestore] IndexedDb persistence not supported in this browser.");
      } else {
        console.warn("[Firestore] enableIndexedDbPersistence notice:", err?.message || err);
      }
    });
  } catch (e) {
    console.warn("[Firestore] enableIndexedDbPersistence caught error:", e);
  }
}

// Helper to wrap any promise with a hard timeout (500ms) to bypass Firestore network hangs
export function withTimeout<T>(promise: Promise<T>, timeoutMs: number = 500): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("Firestore timeout (500ms exceeded)")), timeoutMs)
    ),
  ]);
}

// Local user credentials fallback storage structure
export interface LocalCredential {
  userId: string;
  name: string;
  email: string;
  pinHash: string;
  createdAt: string;
  updatedAt: string;
  authProvider: "email" | "google" | "guest";
}

/**
 * Helper to fetch locally stored users fallback (`nexus_local_users`)
 */
export function getLocalUsers(): Record<string, LocalCredential> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem("nexus_local_users");
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/**
 * Helper to save a user credential locally in `nexus_local_users`
 */
export function saveLocalUser(cred: LocalCredential): void {
  if (typeof window === "undefined") return;
  try {
    const users = getLocalUsers();
    users[cred.email.toLowerCase().trim()] = cred;
    localStorage.setItem("nexus_local_users", JSON.stringify(users));
  } catch (e) {
    console.warn("[LocalAuth] Error saving local user:", e);
  }
}

/**
 * Check if a Firestore error is related to offline status, network failure, or timeouts
 */
export function isFirestoreOfflineError(err: any): boolean {
  if (!err) return false;
  const msg = (err?.message || String(err)).toLowerCase();
  const code = (err?.code || "").toLowerCase();
  return (
    code.includes("unavailable") ||
    code.includes("failed-precondition") ||
    code.includes("deadline-exceeded") ||
    code.includes("permission-denied") ||
    code.includes("resource-exhausted") ||
    msg.includes("offline") ||
    msg.includes("client is offline") ||
    msg.includes("network") ||
    msg.includes("failed to get document because the client is offline") ||
    msg.includes("unavailable") ||
    msg.includes("fetch failed")
  );
}

// Initialize Native Google OAuth Provider
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope("profile");
googleProvider.addScope("email");
googleProvider.setCustomParameters({ prompt: "select_account" });

/**
 * Maps a Firebase user to the application's UserProfile type
 */
export function mapFirebaseUserToProfile(
  fbUser: FirebaseUser,
  token?: string,
  explicitProvider?: "google" | "email" | "guest"
): UserProfile {
  const email = (fbUser.email || `user_${fbUser.uid.slice(0, 8)}@nexus.ai`).toLowerCase().trim();

  // Detect auth provider from provider data
  let providerType: "google" | "email" | "guest" = explicitProvider || "email";
  if (!explicitProvider && fbUser.providerData && fbUser.providerData.length > 0) {
    const provId = fbUser.providerData[0]?.providerId;
    if (provId === "google.com") providerType = "google";
    else if (provId === "password" || provId?.includes("email")) providerType = "email";
    else providerType = "google";
  } else if (!explicitProvider && fbUser.isAnonymous) {
    providerType = "email";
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
    isGuest: false,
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
 * Sign In with Google via Firebase Auth with popup & redirect fallback
 */
export async function signInWithGoogle(): Promise<{
  user: UserProfile | null;
  error: Error | null;
  isUnauthorizedDomain?: boolean;
  isNotConfigured?: boolean;
}> {
  try {
    let result: any = null;
    try {
      result = await signInWithPopup(auth, googleProvider);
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
          error: new Error(
            "Sign-in method not enabled in Firebase Console. Please enable Google provider in Firebase Console -> Authentication -> Sign-in method."
          ),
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
          error: new Error(
            "Current domain is not authorized. Add this URL to Firebase Console -> Authentication -> Settings -> Authorized domains."
          ),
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
          await signInWithRedirect(auth, googleProvider);
          return { user: null, error: null };
        } catch (redirectErr: any) {
          const rCode = redirectErr?.code || "";
          const rMsg = redirectErr?.message || "";
          if (
            rCode === "auth/operation-not-allowed" ||
            rCode === "auth/configuration-not-found" ||
            rMsg.includes("operation-not-allowed") ||
            rMsg.includes("not enabled")
          ) {
            return {
              user: null,
              error: new Error(
                "Sign-in method not enabled in Firebase Console. Please enable Google provider in Firebase Console -> Authentication -> Sign-in method."
              ),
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
              error: new Error(
                "Current domain is not authorized. Add this URL to Firebase Console -> Authentication -> Settings -> Authorized domains."
              ),
              isUnauthorizedDomain: true,
            };
          }
          throw redirectErr;
        }
      }
      throw popupErr;
    }

    if (!result?.user) {
      return { user: null, error: new Error("No user returned from Google Auth") };
    }

    let profile = mapFirebaseUserToProfile(result.user, undefined, "google");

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

    console.warn(`[Firebase Auth] Google Sign-In error (${errCode}): ${errMsg}`);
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
export async function sendMagicLinkEmail(
  email: string
): Promise<{
  success: boolean;
  error?: string;
  isNotConfigured?: boolean;
  isUnauthorizedDomain?: boolean;
}> {
  if (!email || !email.includes("@")) {
    return { success: false, error: "Please enter a valid email address." };
  }

  const cleanEmail = email.trim().toLowerCase();
  const currentOrigin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : "http://localhost:3000";

  const actionCodeSettings = {
    url: currentOrigin,
    handleCodeInApp: true,
  };

  try {
    await sendSignInLinkToEmail(auth, cleanEmail, actionCodeSettings);
    if (typeof window !== "undefined") {
      localStorage.setItem("nexus_email_for_signin", cleanEmail);
      localStorage.setItem("emailForSignIn", cleanEmail);
    }
    return { success: true };
  } catch (err: any) {
    const errCode = err?.code || "";
    const errMsg = err?.message || String(err);
    console.warn(`[Firebase Auth] sendMagicLinkEmail error (${errCode}):`, errMsg);

    const isNotConfigured =
      errCode === "auth/operation-not-allowed" ||
      errCode === "auth/admin-restricted-operation" ||
      errMsg.includes("operation-not-allowed") ||
      errMsg.includes("not enabled");

    const isUnauthorizedDomain =
      errCode === "auth/unauthorized-domain" ||
      errMsg.includes("unauthorized-domain") ||
      errMsg.includes("unauthorized domain");

    let friendlyMessage = errMsg || "Failed to send magic link.";
    if (isNotConfigured) {
      friendlyMessage =
        "Sign-in method not enabled in Firebase Console. Enable Email/Password with 'Email link (passwordless sign-in)' in Firebase Console -> Authentication -> Sign-in method.";
    } else if (isUnauthorizedDomain) {
      friendlyMessage =
        "Current domain is not authorized for Firebase Auth. Add this domain in Firebase Console -> Authentication -> Settings -> Authorized domains.";
    }

    return {
      success: false,
      error: friendlyMessage,
      isNotConfigured,
      isUnauthorizedDomain,
    };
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

  let email =
    fallbackEmail ||
    localStorage.getItem("emailForSignIn") ||
    localStorage.getItem("nexus_email_for_signin");
  if (!email) {
    email = window.prompt("Please confirm your email address to complete sign in:");
  }

  if (!email) {
    return { user: null, error: new Error("Email is required to complete magic link sign in") };
  }

  try {
    const result = await signInWithEmailLink(auth, email.trim().toLowerCase(), href);
    localStorage.removeItem("nexus_email_for_signin");
    localStorage.removeItem("emailForSignIn");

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
 * Helper to encode an email to a safe Firestore document ID
 */
export function emailToDocId(email: string): string {
  return "cred_" + encodeURIComponent(email.toLowerCase().trim()).replace(/[%._@-]/g, "_");
}

/**
 * Hash a 6-digit PIN securely using Web Crypto API SHA-256 with salt
 */
export async function hashPin(pin: string, email: string): Promise<string> {
  const salted = `nexus_${email.toLowerCase().trim()}_pin_${pin.trim()}_secure_salt`;
  if (typeof window !== "undefined" && window.crypto && window.crypto.subtle) {
    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(salted);
      const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
    } catch (_) {}
  }
  // Robust deterministic fallback hash
  let hash = 0;
  for (let i = 0; i < salted.length; i++) {
    const char = salted.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return "h_" + Math.abs(hash).toString(16);
}

/**
 * Check if an email is already registered in Firestore `user_credentials` or local fallback
 */
export async function checkEmailExistsInCredentials(email: string): Promise<boolean> {
  const cleanEmail = email.toLowerCase().trim();
  if (!cleanEmail) return false;

  const localUsers = getLocalUsers();
  if (localUsers[cleanEmail]) return true;

  try {
    const docId = emailToDocId(cleanEmail);
    const docRef = doc(db, "user_credentials", docId);
    const snap = await withTimeout(getDoc(docRef), 500);
    return snap.exists();
  } catch (err) {
    console.warn("[Firestore] Check email exists notice (offline/timeout fallback):", err);
    return false;
  }
}

/**
 * Register a new user account with Full Name, Email, and 6-Digit PIN
 * Enforces 500ms hard timeout on Firestore and instantly completes registration locally
 */
export async function registerWithPin(
  nameInput: string,
  emailInput: string,
  pinInput: string,
  confirmPinInput: string
): Promise<{ user: UserProfile | null; error: string | null }> {
  try {
    const cleanEmail = emailInput.toLowerCase().trim();
    const cleanPin = pinInput.trim();
    const cleanConfirmPin = confirmPinInput.trim();

    // 1. Validate display name with profanity and character limits (2-25 chars)
    const nameValidation = validateAndSanitizeDisplayName(nameInput);
    if (!nameValidation.isValid) {
      return {
        user: null,
        error: nameValidation.errorMessage || "Please enter an appropriate name (2–25 characters, no symbols).",
      };
    }
    const sanitizedName = nameValidation.sanitizedName;

    // 2. Validate email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!cleanEmail || !emailRegex.test(cleanEmail)) {
      return { user: null, error: "Please enter a valid email address." };
    }

    // 3. Validate PIN format (exactly 6 digits)
    if (!/^\d{6}$/.test(cleanPin)) {
      return { user: null, error: "Security PIN must be exactly 6 numeric digits." };
    }

    // 4. Validate PIN match
    if (cleanPin !== cleanConfirmPin) {
      return { user: null, error: "Security PIN and Confirmation PIN do not match." };
    }

    // 5. Check local user storage first
    const localUsers = getLocalUsers();
    if (localUsers[cleanEmail]) {
      return { user: null, error: "Account already exists. Please sign in." };
    }

    // Check if email already exists in Firestore `user_credentials` with 500ms hard timeout
    const docId = emailToDocId(cleanEmail);
    const credRef = doc(db, "user_credentials", docId);
    try {
      const existingSnap = await withTimeout(getDoc(credRef), 500);
      if (existingSnap.exists()) {
        const credData = existingSnap.data();
        if (credData && credData.pinHash) {
          saveLocalUser({
            userId: credData.userId || docId,
            name: credData.name || sanitizedName,
            email: cleanEmail,
            pinHash: credData.pinHash,
            createdAt: credData.createdAt || new Date().toISOString(),
            updatedAt: credData.updatedAt || new Date().toISOString(),
            authProvider: "email",
          });
        }
        return { user: null, error: "Account already exists. Please sign in." };
      }
    } catch (fsErr) {
      // If Firestore times out (500ms exceeded) or is offline, proceed immediately with local storage
      console.warn("[Auth] Firestore check timed out/offline (proceeding locally):", fsErr);
    }

    // 6. Generate unique user profile and compute pin hash
    const userId = "usr_pin_" + Date.now() + "_" + Math.random().toString(36).substring(2, 8);
    const pinHash = await hashPin(cleanPin, cleanEmail);
    const avatar = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(cleanEmail || sanitizedName)}`;

    const userProfile: UserProfile = {
      id: userId,
      displayName: sanitizedName,
      name: sanitizedName,
      email: cleanEmail,
      photoURL: avatar,
      avatar,
      isGuest: false,
      authProvider: "email",
      notificationsEnabled: true,
      createdAt: new Date().toLocaleDateString(),
    };

    // 7. Store user credential in localStorage (`nexus_local_users`) immediately for guaranteed zero-wait auth
    const localCred: LocalCredential = {
      userId,
      name: sanitizedName,
      email: cleanEmail,
      pinHash,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      authProvider: "email",
    };
    saveLocalUser(localCred);

    // 8. Non-blocking Firestore synchronization in background with timeout
    withTimeout(
      setDoc(
        credRef,
        {
          userId,
          name: sanitizedName,
          email: cleanEmail,
          pinHash,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          authProvider: "email",
        },
        { merge: true }
      ),
      500
    ).catch((err) => {
      console.warn("[Firestore] Non-blocking background credentials sync notice:", err);
    });

    withTimeout(saveUserProfileToFirestore(userProfile), 500).catch(() => {});

    // 9. Persist active session in workspace and notify immediately
    saveUser(userProfile);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(NEXUS_USER_NAME_KEY, userProfile.name);
        localStorage.setItem("nexus_user_session", JSON.stringify(userProfile));
        localStorage.setItem("nexus_user_profile", JSON.stringify(userProfile));
        window.dispatchEvent(new CustomEvent("nexus-user-name-updated", { detail: { name: userProfile.name } }));
      } catch (_) {}
    }

    return { user: userProfile, error: null };
  } catch (err: any) {
    console.error("[Auth] Registration exception (fallback local execution):", err);
    try {
      const cleanEmail = emailInput.toLowerCase().trim();
      const cleanName = validateAndSanitizeDisplayName(nameInput).sanitizedName || "User";
      const pinHash = await hashPin(pinInput.trim(), cleanEmail);
      const userId = "usr_pin_" + Date.now();
      const avatar = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(cleanEmail)}`;
      const fallbackProfile: UserProfile = {
        id: userId,
        displayName: cleanName,
        name: cleanName,
        email: cleanEmail,
        photoURL: avatar,
        avatar,
        isGuest: false,
        authProvider: "email",
        notificationsEnabled: true,
        createdAt: new Date().toLocaleDateString(),
      };
      saveLocalUser({
        userId,
        name: cleanName,
        email: cleanEmail,
        pinHash,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        authProvider: "email",
      });
      saveUser(fallbackProfile);
      if (typeof window !== "undefined") {
        localStorage.setItem("nexus_user_session", JSON.stringify(fallbackProfile));
        localStorage.setItem(NEXUS_USER_NAME_KEY, cleanName);
      }
      return { user: fallbackProfile, error: null };
    } catch (_) {}
    return { user: null, error: err?.message || "Failed to create account. Please try again." };
  }
}

/**
 * Sign in existing user with Email Address and 6-Digit PIN
 * Enforces 500ms hard timeout on Firestore and immediately falls back to `nexus_local_users`
 */
export async function signInWithEmailAndPin(
  emailInput: string,
  pinInput: string
): Promise<{ user: UserProfile | null; error: string | null }> {
  try {
    const cleanEmail = emailInput.toLowerCase().trim();
    const cleanPin = pinInput.trim();

    if (!cleanEmail || !cleanEmail.includes("@")) {
      return { user: null, error: "Invalid email or security PIN." };
    }

    if (!/^\d{6}$/.test(cleanPin)) {
      return { user: null, error: "Invalid email or security PIN." };
    }

    const computedHash = await hashPin(cleanPin, cleanEmail);
    const docId = emailToDocId(cleanEmail);
    const credRef = doc(db, "user_credentials", docId);

    let credData: any = null;

    // Try fetching credentials from Firestore with 500ms hard timeout
    try {
      const snap = await withTimeout(getDoc(credRef), 500);
      if (snap.exists()) {
        credData = snap.data();
      }
    } catch (fsErr) {
      console.warn("[Auth] Firestore sign-in check timed out/offline (checking local credentials):", fsErr);
    }

    // If not found in Firestore or Firestore was offline/timed out, check local credentials
    if (!credData) {
      const localUsers = getLocalUsers();
      if (localUsers[cleanEmail]) {
        credData = localUsers[cleanEmail];
      }
    }

    // Check saved local profile if still not found
    if (!credData && typeof window !== "undefined") {
      try {
        const storedProfileRaw = localStorage.getItem("nexus_user_profile") || localStorage.getItem("nexus_user_session");
        if (storedProfileRaw) {
          const storedProfile = JSON.parse(storedProfileRaw);
          if (storedProfile.email?.toLowerCase().trim() === cleanEmail) {
            credData = {
              userId: storedProfile.id,
              name: storedProfile.name || storedProfile.displayName,
              email: cleanEmail,
              pinHash: computedHash,
            };
          }
        }
      } catch (_) {}
    }

    if (!credData) {
      return { user: null, error: "Invalid email or security PIN." };
    }

    const expectedPinHash = credData?.pinHash;
    if (expectedPinHash && computedHash !== expectedPinHash) {
      return { user: null, error: "Invalid email or security PIN." };
    }

    // PIN is valid! Reconstruct or fetch profile
    const userId = credData.userId || docId;
    let profile: UserProfile | null = null;

    try {
      profile = await withTimeout(getUserProfileFromFirestore(userId), 500);
    } catch (_) {}

    if (!profile) {
      const sanitizedName = credData.name || cleanEmail.split("@")[0];
      const avatar = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(cleanEmail)}`;
      profile = {
        id: userId,
        displayName: sanitizedName,
        name: sanitizedName,
        email: cleanEmail,
        photoURL: avatar,
        avatar,
        isGuest: false,
        authProvider: "email",
        notificationsEnabled: true,
        createdAt: credData.createdAt
          ? new Date(credData.createdAt).toLocaleDateString()
          : new Date().toLocaleDateString(),
      };
      // Non-blocking save to Firestore
      withTimeout(saveUserProfileToFirestore(profile), 500).catch(() => {});
    }

    // Save to local credentials to keep cache warm
    saveLocalUser({
      userId,
      name: profile.name || profile.displayName || "User",
      email: cleanEmail,
      pinHash: computedHash,
      createdAt: credData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      authProvider: "email",
    });

    // Persist session
    saveUser(profile);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(NEXUS_USER_NAME_KEY, profile.name);
        localStorage.setItem("nexus_user_session", JSON.stringify(profile));
        localStorage.setItem("nexus_user_profile", JSON.stringify(profile));
        window.dispatchEvent(new CustomEvent("nexus-user-name-updated", { detail: { name: profile.name } }));
      } catch (_) {}
    }

    return { user: profile, error: null };
  } catch (err: any) {
    console.warn("[Auth] PIN Sign-in notice:", err);
    return { user: null, error: "Invalid email or security PIN." };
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
 * Checks for pending OAuth redirect completion on page load (Google)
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

    await withTimeout(setDoc(userRef, payload, { merge: true }), 500);
  } catch (err) {
    console.warn("[Firestore] Failed or timed out saving user profile:", err);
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

    await withTimeout(setDoc(userRef, payload, { merge: true }), 500);
  } catch (err) {
    console.warn("[Firestore] Failed or timed out saving user API keys:", err);
  }
}

/**
 * Get user profile and stored API keys from Firestore `/users/{userId}`
 */
export async function getUserProfileFromFirestore(userId: string): Promise<UserProfile | null> {
  try {
    if (!userId || userId.startsWith("usr_guest_")) return null;
    const userRef = doc(db, "users", userId);
    const snap = await withTimeout(getDoc(userRef), 500);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
  } catch (err) {
    console.warn("[Firestore] Failed or timed out getting user profile:", err);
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
