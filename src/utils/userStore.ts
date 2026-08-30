export interface UserApiKeys {
  gemini?: string;
  openai?: string;
  anthropic?: string;
  xai?: string;
  groq?: string;
  mistral?: string;
  deepseek?: string;
  openrouter?: string;
}

export interface UserProfile {
  id?: string;
  displayName?: string;
  name?: string;
  email?: string;
  photoURL?: string;
  avatar?: string;
  token?: string;
  isGuest?: boolean;
  authProvider?: "apple" | "github" | "email" | "local" | "guest" | "google";
  notificationsEnabled?: boolean;
  createdAt?: string;
  geminiApiKey?: string;
  openAiApiKey?: string;
  groqApiKey?: string;
  openRouterApiKey?: string;
  anthropicApiKey?: string;
  xaiApiKey?: string;
  mistralApiKey?: string;
  deepSeekApiKey?: string;
  selectedProvider?: string;
  apiKeys?: UserApiKeys;
  keyStatuses?: Record<string, string>;
  updatedAt?: string;
}

export const NEXUS_USER_PROFILE_KEY = "nexus_user_profile";
export const NEXUS_AUTH_USER_KEY = "nexus_plex_auth_user";
export const LEGACY_AUTH_KEY = "ai_workspace_user_auth";
export const NEXUS_USER_NAME_KEY = "nexus_user_display_name";

/**
 * Checks if the current window is executing inside a preview environment,
 * iframe sandbox, or development container (e.g. Cloud Run preview, localhost, webcontainer).
 */
export function isPreviewEnvironment(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const host = window.location.hostname.toLowerCase();
    const isIframe = window.self !== window.top;
    return (
      isIframe ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host.endsWith(".run.app") ||
      host.includes("webcontainer") ||
      host.includes("stackblitz") ||
      host.includes("preview") ||
      host.includes("internal")
    );
  } catch (_) {
    return true;
  }
}

/**
 * Generates a standard authenticated user profile for preview environments.
 */
export function createStandardPreviewUser(customName = "Aarnav"): UserProfile {
  const name = customName || "Aarnav";
  const avatar = `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(name)}`;
  return {
    id: "usr_aarnav_preview",
    displayName: name,
    name: name,
    email: "aarnav9soni@gmail.com",
    photoURL: avatar,
    avatar: avatar,
    isGuest: false,
    authProvider: "google",
    createdAt: new Date().toISOString(),
  };
}

export function getStoredUserName(): string | null {
  try {
    if (typeof window === "undefined") return null;
    const directName = localStorage.getItem(NEXUS_USER_NAME_KEY);
    if (directName && directName.trim()) return directName.trim();
    const user = getStoredUser();
    if (user?.displayName && user.displayName.trim()) return user.displayName.trim();
    if (user?.name && user.name.trim()) return user.name.trim();
  } catch (_) {}
  return null;
}

export function getStoredUser(): UserProfile | null {
  try {
    if (typeof window === "undefined") return null;
    const raw =
      localStorage.getItem(NEXUS_USER_PROFILE_KEY) ||
      localStorage.getItem(NEXUS_AUTH_USER_KEY) ||
      localStorage.getItem(LEGACY_AUTH_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        const displayName = parsed.displayName || parsed.name || "User";
        const photoURL = parsed.photoURL || parsed.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(displayName)}`;
        return {
          ...parsed,
          id: parsed.id || parsed.uid || "usr_guest",
          displayName,
          name: displayName,
          photoURL,
          avatar: photoURL,
          isGuest: parsed.isGuest !== undefined ? parsed.isGuest : false,
        } as UserProfile;
      }
    }
  } catch (err) {
    console.error("Error reading stored user from localStorage:", err);
  }
  return null;
}

export function saveUser(user: UserProfile): void {
  try {
    if (typeof window === "undefined") return;
    const displayName = user.displayName || user.name || "User";
    const photoURL = user.photoURL || user.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(displayName)}`;
    const normalized: UserProfile = {
      ...user,
      displayName,
      name: displayName,
      photoURL,
      avatar: photoURL,
      isGuest: user.isGuest !== undefined ? user.isGuest : false,
    };
    const serialized = JSON.stringify(normalized);
    localStorage.setItem(NEXUS_USER_PROFILE_KEY, serialized);
    localStorage.setItem(NEXUS_AUTH_USER_KEY, serialized);
    localStorage.setItem(LEGACY_AUTH_KEY, serialized);

    if (normalized.token) {
      sessionStorage.setItem("ai_workspace_oauth_token", normalized.token);
    }

    window.dispatchEvent(
      new CustomEvent("nexus-user-auth-change", { detail: { user: normalized } })
    );
  } catch (err) {
    console.error("Error saving user to localStorage:", err);
  }
}

export function clearUser(): void {
  try {
    if (typeof window === "undefined") return;
    localStorage.removeItem(NEXUS_USER_PROFILE_KEY);
    localStorage.removeItem(NEXUS_AUTH_USER_KEY);
    localStorage.removeItem(LEGACY_AUTH_KEY);
    sessionStorage.removeItem("ai_workspace_oauth_token");

    window.dispatchEvent(
      new CustomEvent("nexus-user-auth-change", { detail: { user: null } })
    );
  } catch (err) {
    console.error("Error clearing user from localStorage:", err);
  }
}

/**
 * Completely purges all cached API keys, tokens, and active session cache
 * so the next user who logs in starts with an isolated, clean state.
 */
export function purgeAllUserDataAndLocalState(userEmail?: string): void {
  try {
    if (typeof window === "undefined") return;
    clearUser();

    const keysToPurge = [
      "nexus_plex_keys",
      "gemini_api_key",
      "gemini_key",
      "groq_api_key",
      "groq_key",
      "openrouter_api_key",
      "openrouter_key",
      "openai_api_key",
      "anthropic_api_key",
      "xai_api_key",
      "nexus_byok_key",
      "nexus_byok_openrouter",
      "ai_workspace_oauth_token",
      "ai_workspace_sessions_v3",
      "ai_workspace_user_auth",
      "nexus_plex_auth_user",
    ];

    keysToPurge.forEach((k) => {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    });

    if (userEmail) {
      const sanitized = userEmail.trim().toLowerCase().replace(/[^a-z0-9]/g, "_");
      localStorage.removeItem(`workspace_user_${sanitized}`);
      localStorage.removeItem(`workspace_user_${sanitized}_sessions`);
      localStorage.removeItem(`workspace_user_${sanitized}_msgs`);
      localStorage.removeItem(`workspace_user_${userEmail.trim().toLowerCase()}`);
    }

    // Purge any remaining workspace user / api key entries
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.startsWith("workspace_user_") ||
          k.includes("_keys") ||
          k.includes("api_key") ||
          k.includes("byok"))
      ) {
        localStorage.removeItem(k);
      }
    }

    window.dispatchEvent(new CustomEvent("nexus-api-keys-updated", { detail: {} }));
  } catch (err) {
    console.error("Error during total user state purge:", err);
  }
}

