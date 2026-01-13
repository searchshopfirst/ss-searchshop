"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { ArrowUp } from "lucide-react";
import { throttle } from "@/lib/throttle";

export default function BackToTop() {
  const [isVisible, setIsVisible] = useState(false);

  const throttledToggleVisibility = useMemo(
    () =>
      throttle(() => {
        setIsVisible(window.scrollY > 200);
      }, 100),
    []
  );

  useEffect(() => {
    window.addEventListener("scroll", throttledToggleVisibility, { passive: true });

    return () => window.removeEventListener("scroll", throttledToggleVisibility);
  }, [throttledToggleVisibility]);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  if (!isVisible) {
    return null;
  }

  return (
    <Button
      onClick={scrollToTop}
      className="fixed bottom-24 right-4 lg:bottom-8 lg:right-6 rounded-full w-12 h-12 p-0 shadow-lg text-white border-0 hover:opacity-90 z-[9998]"
      style={{
        backgroundColor: 'hsl(206, 80%, 39%)',
        position: 'fixed',
        right: '1.5rem',
        left: 'auto',
      }}
      size="icon"
      data-testid="button-back-to-top"
      aria-label="Back to top"
    >
      <ArrowUp className="w-5 h-5" />
    </Button>
  );
}
