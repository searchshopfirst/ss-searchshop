"use client";

import { useQuery } from "@tanstack/react-query";
import MainHero, { DEFAULT_HERO_BACKGROUND, type BadgeVariant } from "./MainHero";

interface DynamicMainHeroProps {
  pageSlug: string;
  fallbackTitle: string;
  fallbackSubtitle?: string;
  fallbackBadgeText?: string;
  fallbackBadgeVariant?: BadgeVariant;
  fallbackButtonText?: string;
  fallbackButtonAction?: string;
  fallbackBackgroundColor?: string;
}

interface HeroData {
  title: string;
  subtitle: string | null;
  badgeText: string | null;
  badgeVariant: string | null;
  buttonText: string | null;
  buttonAction: string | null;
  backgroundColor: string | null;
  enabled: boolean;
}

export default function DynamicMainHero({
  pageSlug,
  fallbackTitle,
  fallbackSubtitle,
  fallbackBadgeText,
  fallbackBadgeVariant = "scout",
  fallbackButtonText,
  fallbackButtonAction,
  fallbackBackgroundColor = DEFAULT_HERO_BACKGROUND,
}: DynamicMainHeroProps) {
  const { data: heroData } = useQuery<HeroData | null>({
    queryKey: ["/api/heroes", pageSlug],
    queryFn: async () => {
      const res = await fetch(`/api/heroes/${encodeURIComponent(pageSlug)}`);
      if (!res.ok) return null;
      const data = await res.json();
      return data?.hero || null;
    },
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
  });

  const title = heroData?.title || fallbackTitle;
  const subtitle = heroData?.subtitle || fallbackSubtitle;
  const badgeText = heroData?.badgeText || fallbackBadgeText;
  const badgeVariant = (heroData?.badgeVariant as BadgeVariant) || fallbackBadgeVariant;
  const buttonText = heroData?.buttonText || fallbackButtonText;
  const buttonAction = heroData?.buttonAction || fallbackButtonAction;
  const backgroundColor = heroData?.backgroundColor || fallbackBackgroundColor;

  return (
    <MainHero
      title={title}
      subtitle={subtitle || ""}
      badgeText={badgeText}
      badgeVariant={badgeVariant}
      buttonText={buttonText}
      buttonAction={buttonAction}
      backgroundColor={backgroundColor}
    />
  );
}
