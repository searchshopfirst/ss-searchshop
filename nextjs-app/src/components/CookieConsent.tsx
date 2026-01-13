"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Cookie } from "lucide-react";

const COOKIE_CONSENT_KEY = "cookie-consent";
const VISITOR_ID_KEY = "visitor-id";
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

function getOrCreateVisitorId(): string {
  if (typeof window === "undefined") return "";
  let visitorId = localStorage.getItem(VISITOR_ID_KEY);
  if (!visitorId) {
    visitorId = `v_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
    localStorage.setItem(VISITOR_ID_KEY, visitorId);
  }
  return visitorId;
}

export function CookieConsent() {
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (stored) {
      try {
        const { expiresAt } = JSON.parse(stored);
        if (new Date(expiresAt) > new Date()) {
          return;
        }
      } catch {
        // Invalid stored value, show banner
      }
    }
    setShowBanner(true);
  }, []);

  const handleConsent = async (consent: "accepted" | "declined") => {
    const visitorId = getOrCreateVisitorId();
    const expiresAt = new Date(Date.now() + ONE_YEAR_MS).toISOString();
    
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify({ consent, expiresAt }));
    setShowBanner(false);

    try {
      await fetch("/api/cookie-consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitorId, consent }),
      });
    } catch (error) {
      console.error("Failed to record cookie consent:", error);
    }
  };

  if (!showBanner) return null;

  return (
    <div 
      className="fixed bottom-0 left-0 right-0 z-50 bg-card border-t shadow-lg p-4 md:p-6"
      data-testid="cookie-consent-banner"
    >
      <div className="mx-auto flex flex-col sm:flex-row items-center justify-between gap-4" style={{ maxWidth: '1800px' }}>
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <Cookie className="w-5 h-5 shrink-0 text-primary" />
          <p>
            We use cookies to enhance your browsing experience. By continuing to use this site, you agree to our{" "}
            <Link href="/privacy" className="text-primary underline hover:no-underline" data-testid="link-cookie-privacy">
              Privacy Policy
            </Link>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            onClick={() => handleConsent("declined")}
            size="sm"
            variant="ghost"
            data-testid="button-decline-cookies"
          >
            Decline
          </Button>
          <Button 
            onClick={() => handleConsent("accepted")}
            size="sm"
            data-testid="button-accept-cookies"
          >
            Accept
          </Button>
        </div>
      </div>
    </div>
  );
}
