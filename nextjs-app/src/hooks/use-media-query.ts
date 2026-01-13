"use client";

import { useState, useEffect } from "react";

export function useMediaQuery(query: string): boolean {
  // Use a function to get initial state to avoid SSR mismatch
  const [matches, setMatches] = useState<boolean>(() => {
    // Return false on server, actual value will be set in useEffect
    if (typeof window === 'undefined') return false;
    return window.matchMedia(query).matches;
  });
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
    const media = window.matchMedia(query);
    // Set the correct value after mount
    setMatches(media.matches);
    const listener = () => setMatches(media.matches);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, [query]);

  // Return false during SSR and first render to ensure hydration match
  if (!hasMounted) return false;
  
  return matches;
}

export function useIsDesktop(): boolean {
  return useMediaQuery("(min-width: 768px)");
}

export function useIsMobile(): boolean {
  return !useMediaQuery("(min-width: 768px)");
}
