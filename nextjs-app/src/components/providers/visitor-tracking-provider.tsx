"use client";

import { createContext, useContext } from "react";
import { useVisitorTracking } from "@/hooks/use-visitor-tracking";

type VisitorTrackingContextType = ReturnType<typeof useVisitorTracking>;

const VisitorTrackingContext = createContext<VisitorTrackingContextType | null>(null);

export function VisitorTrackingProvider({ children }: { children: React.ReactNode }) {
  const tracking = useVisitorTracking();
  
  return (
    <VisitorTrackingContext.Provider value={tracking}>
      {children}
    </VisitorTrackingContext.Provider>
  );
}

export function useVisitorTrackingContext() {
  const context = useContext(VisitorTrackingContext);
  if (!context) {
    throw new Error("useVisitorTrackingContext must be used within a VisitorTrackingProvider");
  }
  return context;
}
