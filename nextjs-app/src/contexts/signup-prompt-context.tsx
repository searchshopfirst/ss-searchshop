"use client";

import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from "react";

export type SignupPromptVariant = 
  | "save_vehicle"
  | "save_search"
  | "dealer_contact"
  | "vehiscore"
  | "build_my_deal"
  | "engagement";

interface SignupPromptContextType {
  isOpen: boolean;
  variant: SignupPromptVariant;
  openSignupPrompt: (variant: SignupPromptVariant) => void;
  closeSignupPrompt: () => void;
  dismissedVariants: Set<SignupPromptVariant>;
  dismissVariant: (variant: SignupPromptVariant) => void;
}

const SignupPromptContext = createContext<SignupPromptContextType | null>(null);

const DISMISSED_KEY = "signup-prompts-dismissed";

function storeDismissals(variants: Set<SignupPromptVariant>) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(DISMISSED_KEY, JSON.stringify([...variants]));
  } catch {
  }
}

export function SignupPromptProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [variant, setVariant] = useState<SignupPromptVariant>("save_vehicle");
  const [dismissedVariants, setDismissedVariants] = useState<Set<SignupPromptVariant>>(new Set());

  // Load dismissed variants from sessionStorage after mounting (client-side only)
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(DISMISSED_KEY);
      if (stored) {
        setDismissedVariants(new Set(JSON.parse(stored)));
      }
    } catch {
    }
  }, []);

  const openSignupPrompt = useCallback((newVariant: SignupPromptVariant) => {
    if (dismissedVariants.has(newVariant)) return;
    setVariant(newVariant);
    setIsOpen(true);
  }, [dismissedVariants]);

  const closeSignupPrompt = useCallback(() => {
    setIsOpen(false);
  }, []);

  const dismissVariant = useCallback((variantToDismiss: SignupPromptVariant) => {
    setDismissedVariants(prev => {
      const newSet = new Set(prev);
      newSet.add(variantToDismiss);
      storeDismissals(newSet);
      return newSet;
    });
    setIsOpen(false);
  }, []);

  return (
    <SignupPromptContext.Provider
      value={{
        isOpen,
        variant,
        openSignupPrompt,
        closeSignupPrompt,
        dismissedVariants,
        dismissVariant,
      }}
    >
      {children}
    </SignupPromptContext.Provider>
  );
}

export function useSignupPrompt() {
  const context = useContext(SignupPromptContext);
  if (!context) {
    throw new Error("useSignupPrompt must be used within SignupPromptProvider");
  }
  return context;
}
