"use client";

import { SessionProvider } from "./session-provider";
import { QueryProvider } from "./query-provider";
import { VisitorTrackingProvider } from "./visitor-tracking-provider";
import { SignupPromptProvider } from "@/contexts/signup-prompt-context";
import { LocationProvider } from "@/contexts/location-context";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { AppHeader } from "@/components/AppHeader";
import { JustSoldNotification } from "@/components/JustSoldNotification";
import { SignupPromptSheet } from "@/components/SignupPromptSheet";
import { CookieConsent } from "@/components/CookieConsent";
import BackToTop from "@/components/BackToTop";
import { GlobalZipCodePrompt } from "@/components/GlobalZipCodePrompt";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <QueryProvider>
        <LocationProvider>
          <VisitorTrackingProvider>
            <SignupPromptProvider>
              <TooltipProvider>
                <AppHeader />
                {children}
                <JustSoldNotification />
                <SignupPromptSheet />
                <GlobalZipCodePrompt />
                <CookieConsent />
                <BackToTop />
                <Toaster />
              </TooltipProvider>
            </SignupPromptProvider>
          </VisitorTrackingProvider>
        </LocationProvider>
      </QueryProvider>
    </SessionProvider>
  );
}
