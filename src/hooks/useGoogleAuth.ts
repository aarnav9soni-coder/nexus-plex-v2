import { useState, useCallback } from "react";
import { showError, showSuccess } from "@/utils/toast";
import { UserProfile, createGuestUser, saveUser } from "@/utils/userStore";
import { signInWithGoogle } from "@/lib/firebase";

export function useGoogleAuth() {
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const triggerGuestFallback = useCallback((customName?: string): UserProfile => {
    setIsLoading(false);
    const guest = createGuestUser();
    if (customName) {
      guest.name = customName;
    }
    saveUser(guest);
    showSuccess("Entered as Guest (Preview Session)");
    return guest;
  }, []);

  const triggerGoogleSignIn = useCallback(
    async (opts?: { onSuccess?: (user: UserProfile) => void; onFallback?: (user: UserProfile) => void }) => {
      setIsLoading(true);
      try {
        const { user, error } = await signInWithGoogle();
        if (error || !user) {
          console.error("Firebase Google Sign-In error:", error);
          showError(error?.message || "Failed to sign in with Google.");
          setIsLoading(false);
          if (opts?.onFallback) {
            const guest = triggerGuestFallback();
            opts.onFallback(guest);
          }
          return;
        }

        showSuccess(`Signed in as ${user.name}`);
        if (opts?.onSuccess) {
          opts.onSuccess(user);
        }
      } catch (err: any) {
        console.error("Google sign-in exception:", err);
        showError(err.message || "Google sign-in encountered an error.");
        if (opts?.onFallback) {
          const guest = triggerGuestFallback();
          opts.onFallback(guest);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [triggerGuestFallback]
  );

  return {
    isLoading,
    isScriptLoaded: true,
    hasValidClientId: true,
    triggerGoogleSignIn,
    triggerGuestFallback,
  };
}

