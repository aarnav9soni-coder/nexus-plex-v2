import { createClient } from "@supabase/supabase-js";
import { UserProfile, createGuestUser, saveUser } from "@/utils/userStore";

const supabaseUrl =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_SUPABASE_URL) ||
  "https://xrewyduwgijbauttzydz.supabase.co";

const supabaseAnonKey =
  (typeof import.meta !== "undefined" && import.meta.env?.VITE_SUPABASE_ANON_KEY) ||
  "sb_publishable_PUYy-OrbDArdLZBxNlqiDQ_Smfsv1Ty";

export const SUPABASE_CALLBACK_ENDPOINT = "https://xrewyduwgijbauttzydz.supabase.co/auth/v1/callback";

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export function mapSupabaseUserToProfile(user: any, token?: string): UserProfile {
  const metadata = user.user_metadata || {};
  const email = (user.email || metadata.email || `user_${user.id.slice(0, 8)}@workspace.ai`).toLowerCase().trim();
  const name =
    metadata.full_name ||
    metadata.name ||
    metadata.user_name ||
    user.name ||
    email.split("@")[0] ||
    "Google User";
  
  const avatar =
    metadata.avatar_url ||
    metadata.picture ||
    user.avatar_url ||
    `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(email || name)}`;

  return {
    id: user.id || `usr_${Date.now()}`,
    name,
    email,
    avatar,
    token: token || metadata.token,
    authProvider: "google",
    notificationsEnabled: true,
    createdAt: user.created_at
      ? new Date(user.created_at).toLocaleDateString()
      : new Date().toLocaleDateString(),
  };
}

/**
 * Check if running inside an iframe (Google AI Studio preview environment)
 */
export function isRunningInIframe(): boolean {
  try {
    return typeof window !== "undefined" && window.self !== window.top;
  } catch (_) {
    return true;
  }
}

/**
 * Initiates Google OAuth:
 * - If inside an iframe (AI Studio Preview): Obtains raw OAuth authorization URL from Supabase
 *   using skipBrowserRedirect: true and redirectTo: "https://xrewyduwgijbauttzydz.supabase.co/auth/v1/callback",
 *   then opens data.url in a clean popup window using window.open(data.url, '_blank', 'width=500,height=650').
 * - If on standard web: Performs normal redirection using supabase.auth.signInWithOAuth({ provider: 'google' }).
 */
export async function signInWithGoogle(): Promise<{ data: any; error: any }> {
  try {
    const inIframe = isRunningInIframe();

    if (inIframe) {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          skipBrowserRedirect: true,
          redirectTo: SUPABASE_CALLBACK_ENDPOINT,
        },
      });

      if (error) {
        console.error("Supabase OAuth error:", error);
        return { data: null, error };
      }

      if (!data?.url) {
        return { data: null, error: new Error("No authorization URL returned from Supabase.") };
      }

      if (typeof window !== "undefined") {
        const popup = window.open(data.url, "_blank", "width=500,height=650");
        if (!popup) {
          return {
            data: null,
            error: new Error("Popup was blocked by the browser. Please allow popups or use 'Continue as Guest'."),
          };
        }
        popup.focus?.();
      }

      return { data, error: null };
    } else {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
      });

      return { data, error };
    }
  } catch (err: any) {
    console.error("signInWithGoogle exception:", err);
    return { data: null, error: err };
  }
}

/**
 * Guest session helper: bypasses auth completely and immediately enters the app state.
 */
export function signInAsGuest(customName?: string): UserProfile {
  const guest = createGuestUser();
  if (customName) {
    guest.name = customName;
  }
  saveUser(guest);
  return guest;
}

export async function signOutSupabase() {
  try {
    await supabase.auth.signOut();
  } catch (err) {
    console.warn("Supabase sign out warning:", err);
  }
}
