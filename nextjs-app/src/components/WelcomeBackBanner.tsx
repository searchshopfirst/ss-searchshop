import { useQuery } from "@tanstack/react-query";
import { useUser } from "@/hooks/use-user";
import { Sparkles } from "lucide-react";

export function WelcomeBackBanner() {
  const { user } = useUser();

  const { data: welcomeData, isLoading } = useQuery<{
    daysSinceLastLogin: number;
    totalViews: number;
    totalSearches: number;
  }>({
    queryKey: ["/api/user-activity/welcome-back"],
    enabled: !!user,
  });

  if (isLoading || !welcomeData || !user) {
    return null;
  }

  const { daysSinceLastLogin } = welcomeData;

  if (daysSinceLastLogin < 1) {
    return null;
  }

  return (
    <div className="inline-flex items-center gap-2 px-6 py-3 mb-4 rounded-full bg-black/40 border border-white/30" data-testid="text-welcome-back">
      <Sparkles className="w-5 h-5 text-white animate-pulse" />
      <span className="text-lg font-bold text-white">
        WELCOME BACK
      </span>
      <Sparkles className="w-5 h-5 text-white animate-pulse" />
    </div>
  );
}
