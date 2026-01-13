"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Heart, Bell, MessageSquare, Sparkles, Calculator, TrendingUp, Check } from "lucide-react";
import { useSignupPrompt, SignupPromptVariant } from "@/contexts/signup-prompt-context";
import { SiGoogle, SiApple } from "react-icons/si";
import { signIn } from "next-auth/react";

interface PromptContent {
  icon: React.ReactNode;
  title: string;
  description: string;
  benefits: string[];
  primaryCta: string;
}

const PROMPT_CONTENT: Record<SignupPromptVariant, PromptContent> = {
  save_vehicle: {
    icon: <Heart className="w-8 h-8 text-red-500" />,
    title: "Save Your Favorites Across Devices",
    description: "Create a free account to keep your saved vehicles synced everywhere.",
    benefits: [
      "Access saved vehicles from any device",
      "Get price drop alerts on favorites",
      "Never lose track of your top picks",
    ],
    primaryCta: "Sign Up Free",
  },
  save_search: {
    icon: <Bell className="w-8 h-8 text-blue-500" />,
    title: "Get Notified When New Vehicles Match",
    description: "Sign up free to receive instant alerts when vehicles matching your search are listed.",
    benefits: [
      "Instant alerts for new matching vehicles",
      "Price drop notifications",
      "Save unlimited search filters",
    ],
    primaryCta: "Create Free Account",
  },
  dealer_contact: {
    icon: <MessageSquare className="w-8 h-8 text-green-500" />,
    title: "Track Your Inquiries",
    description: "Create an account to see all your dealer conversations in one place.",
    benefits: [
      "All inquiries in one dashboard",
      "Faster responses with verified profile",
      "Save your contact preferences",
    ],
    primaryCta: "Sign Up",
  },
  vehiscore: {
    icon: <Sparkles className="w-8 h-8 text-purple-500" />,
    title: "Save Your Vehiscore Results",
    description: "Don't lose your personalized matches! Sign up to save this search.",
    benefits: [
      "Save your Vehiscore profile",
      "Get alerts for better matches",
      "Compare results over time",
    ],
    primaryCta: "Save My Results",
  },
  build_my_deal: {
    icon: <Calculator className="w-8 h-8 text-orange-500" />,
    title: "Save Your Deal Configuration",
    description: "Create a free account to save your financing preferences.",
    benefits: [
      "Save financing configurations",
      "Share deals with dealers instantly",
      "Compare multiple financing options",
    ],
    primaryCta: "Create Account",
  },
  engagement: {
    icon: <TrendingUp className="w-8 h-8 text-primary" />,
    title: "Enjoying Your Search?",
    description: "Sign up free to save favorites, track prices, and pick up where you left off.",
    benefits: [
      "Save and sync your search history",
      "Get personalized recommendations",
      "Track price changes on any vehicle",
    ],
    primaryCta: "Sign Up Free",
  },
};

export function SignupPromptSheet() {
  const { isOpen, variant, closeSignupPrompt, dismissVariant } = useSignupPrompt();
  const content = PROMPT_CONTENT[variant];

  const handleGoogleSignup = () => {
    closeSignupPrompt();
    signIn('google', { callbackUrl: window.location.href });
  };

  const handleAppleSignup = () => {
    closeSignupPrompt();
    signIn('apple', { callbackUrl: window.location.href });
  };

  const handleEmailSignup = () => {
    closeSignupPrompt();
    const event = new CustomEvent("open-auth-sheet", { detail: { mode: "signup" } });
    window.dispatchEvent(event);
  };

  const handleDismiss = () => {
    dismissVariant(variant);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && closeSignupPrompt()}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md mx-auto max-h-[90vh] rounded-lg p-6 flex flex-col justify-center overflow-y-auto">
        <DialogHeader className="text-center pb-4">
          <div className="flex justify-center mb-4">
            <div className="p-4 rounded-full bg-muted">
              {content.icon}
            </div>
          </div>
          <DialogTitle className="text-xl text-center">{content.title}</DialogTitle>
          <DialogDescription className="text-base text-center">
            {content.description}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            {content.benefits.map((benefit, index) => (
              <div key={index} className="flex items-center gap-3 text-sm">
                <Check className="w-4 h-4 text-green-500 flex-shrink-0" />
                <span>{benefit}</span>
              </div>
            ))}
          </div>

          <div className="space-y-3 pt-4">
            <Button
              className="w-full gap-3"
              size="lg"
              onClick={handleGoogleSignup}
              data-testid="button-prompt-google-signup"
            >
              <SiGoogle className="w-5 h-5" />
              Continue with Google
            </Button>
            <Button
              variant="outline"
              className="w-full gap-3"
              size="lg"
              onClick={handleAppleSignup}
              data-testid="button-prompt-apple-signup"
            >
              <SiApple className="w-5 h-5" />
              Continue with Apple
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              onClick={handleEmailSignup}
              data-testid="button-prompt-email-signup"
            >
              Sign up with email instead
            </Button>
          </div>

          <div className="pt-2 border-t">
            <Button
              variant="ghost"
              className="w-full text-muted-foreground"
              onClick={handleDismiss}
              data-testid="button-prompt-dismiss"
            >
              Maybe later
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
