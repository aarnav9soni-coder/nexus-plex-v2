import { useState, useCallback } from "react";
import { showError, showSuccess } from "@/utils/toast";
import { UserProfile, createStandardPreviewUser } from "@/utils/userStore";
import { signInWithGoogle } from "@/lib/firebase";

export function useGoogleAuth() {
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const triggerGoogleSignIn = useCallback(
    async (opts?: {
      onSuccess?: (user: UserProfile) => void;
      onDomainRestricted?: () => void;
    }) => {
      setIsLoading(true);
      try {
        const { user, error, isUnauthorizedDomain } = await signInWithGoogle();
        if (isUnauthorizedDomain) {
          setIsLoading(false);
          if (opts?.onDomainRestricted) {
            opts.onDomainRestricted();
            return;
          }
          if (opts?.onSuccess) {
            const previewUser = createStandardPreviewUser("Aarnav");
            opts.onSuccess(previewUser);
            showSuccess("Continuing as Aarnav (Preview Workspace)");
            return;
          }
          showError("Google Sign-In domain restriction detected in preview mode.");
          return;
        }

        if (!user && !error) {
          // Redirect flow was initiated
          return;
        }

        if (error || !user) {
          const errCode = (error as any)?.code || "";
          const errMsg = error?.message || "";
          if (
            errCode === "auth/popup-closed-by-user" ||
            errCode === "auth/cancelled-popup-request" ||
            errMsg.includes("closed-by-user") ||
            errMsg.includes("cancelled")
          ) {
            showError("Sign-in cancelled");
          } else {
            showError(errMsg || "Unable to authenticate with Google.");
          }
          setIsLoading(false);
          return;
        }

        showSuccess(`Signed in as ${user.name}`);
        if (opts?.onSuccess) {
          opts.onSuccess(user);
        }
      } catch (err: any) {
        console.error("Google sign-in exception:", err);
        const errCode = err?.code || "";
        const errMsg = err?.message || String(err);
        if (
          errCode === "auth/popup-closed-by-user" ||
          errCode === "auth/cancelled-popup-request" ||
          errMsg.includes("closed-by-user") ||
          errMsg.includes("cancelled")
        ) {
          showError("Sign-in cancelled");
        } else {
          showError(errMsg || "Unable to authenticate with Google.");
        }
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  return {
    isLoading,
    isScriptLoaded: true,
    hasValidClientId: true,
    triggerGoogleSignIn,
  };
}
