import { useState, useCallback } from "react";
import { showError, showSuccess } from "@/utils/toast";
import { UserProfile, createLocalUser, saveUser } from "@/utils/userStore";
import { signInWithGoogle } from "@/lib/firebase";

export function useGoogleAuth() {
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const triggerLocalFallback = useCallback((customName?: string): UserProfile => {
    setIsLoading(false);
    const user = createLocalUser(customName || "Workspace Member");
    saveUser(user);
    showSuccess(`Welcome, ${user.name}!`);
    return user;
  }, []);

  const triggerGoogleSignIn = useCallback(
    async (opts?: {
      onSuccess?: (user: UserProfile) => void;
      onFallback?: (user: UserProfile) => void;
      onDomainRestricted?: () => void;
    }) => {
      setIsLoading(true);
      try {
        const { user, error, isUnauthorizedDomain } = await signInWithGoogle();
        if (isUnauthorizedDomain) {
          console.warn("[Google Auth] Firebase auth/unauthorized-domain detected. Falling back to local onboarding.");
          setIsLoading(false);
          if (opts?.onDomainRestricted) {
            opts.onDomainRestricted();
            return;
          }
          if (opts?.onFallback) {
            const fallbackUser = triggerLocalFallback();
            opts.onFallback(fallbackUser);
            return;
          }
        }

        if (error || !user) {
          console.error("Firebase Google Sign-In error:", error);
          showError(error?.message || "Failed to sign in with Google.");
          setIsLoading(false);
          if (opts?.onFallback) {
            const fallbackUser = triggerLocalFallback();
            opts.onFallback(fallbackUser);
          }
          return;
        }

        showSuccess(`Signed in as ${user.name}`);
        if (opts?.onSuccess) {
          opts.onSuccess(user);
        }
      } catch (err: any) {
        console.error("Google sign-in exception:", err);
        const errMsg = err?.message || String(err);
        if (errMsg.includes("unauthorized-domain") || errMsg.includes("unauthorized domain")) {
          if (opts?.onDomainRestricted) {
            opts.onDomainRestricted();
            return;
          }
        }
        showError(errMsg || "Google sign-in encountered an error.");
        if (opts?.onFallback) {
          const fallbackUser = triggerLocalFallback();
          opts.onFallback(fallbackUser);
        }
      } finally {
        setIsLoading(false);
      }
    },
    [triggerLocalFallback]
  );

  return {
    isLoading,
    isScriptLoaded: true,
    hasValidClientId: true,
    triggerGoogleSignIn,
    triggerLocalFallback,
  };
}

