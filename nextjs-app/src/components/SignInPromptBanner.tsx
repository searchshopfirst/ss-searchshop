"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface SignInPromptBannerProps {
  className?: string;
}

export function SignInPromptBanner({ className }: SignInPromptBannerProps) {
  const { data: session, status } = useSession();
  const router = useRouter();

  const handleSignIn = () => {
    router.push("/login");
  };

  // Always reserve space for the banner to prevent layout shift
  // Use CSS to hide content instead of conditional rendering
  const isHidden = status === "authenticated" || !!session;

  return (
    <div 
      className={cn(
        "w-full transition-all duration-200",
        isHidden && "h-0 overflow-hidden opacity-0",
        className
      )}
      data-testid="sign-in-prompt-section"
      aria-hidden={isHidden}
    >
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 py-5 px-6 rounded-lg border border-amber-500/20 bg-white shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-full bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-900/30 dark:to-orange-900/30">
            <Sparkles className="w-5 h-5 text-amber-600" />
          </div>
          <p className="text-sm md:text-base font-medium text-foreground">
            Sign in for personalized recommendations and more!
          </p>
        </div>
        <Button
          onClick={handleSignIn}
          disabled={status === "loading"}
          data-testid="button-sign-in-prompt"
        >
          Sign in or create an account
        </Button>
      </div>
    </div>
  );
}

export default SignInPromptBanner;
