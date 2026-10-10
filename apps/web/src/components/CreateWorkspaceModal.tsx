"use client";

import { ProductOnboardingWizard } from "./ProductOnboardingWizard";

interface CreateWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
}

export function CreateWorkspaceModal({ isOpen, onClose, onCreated }: CreateWorkspaceModalProps) {
  return (
    <ProductOnboardingWizard
      isOpen={isOpen}
      onClose={onClose}
      onCompleted={onCreated}
    />
  );
}
