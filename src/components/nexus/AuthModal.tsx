import React from "react";
import { AuthModal as StandardAuthModal, UserProfile } from "@/components/AuthModal";

export type { UserProfile };

interface NexusAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: UserProfile) => void;
}

export function AuthModal({ isOpen, onClose, onLoginSuccess }: NexusAuthModalProps) {
  return (
    <StandardAuthModal
      isOpen={isOpen}
      onClose={onClose}
      onLogin={(user) => {
        onLoginSuccess(user);
        onClose();
      }}
      brandName="Nexus Plex"
    />
  );
}

export default AuthModal;
