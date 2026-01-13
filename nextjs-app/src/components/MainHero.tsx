"use client";

import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles } from "lucide-react";

export const DEFAULT_HERO_BACKGROUND = "hsl(206, 80%, 39%)";

export type BadgeVariant = "scout" | "standard";

interface MainHeroProps {
  title: string;
  subtitle: string;
  badgeText?: string;
  badgeVariant?: BadgeVariant;
  buttonText?: string;
  buttonAction?: string;
  backgroundColor?: string;
}

export default function MainHero({
  title,
  subtitle,
  badgeText,
  badgeVariant = "scout",
  buttonText,
  buttonAction,
  backgroundColor = DEFAULT_HERO_BACKGROUND
}: MainHeroProps) {
  const handleButtonClick = () => {
    if (buttonAction?.startsWith('#')) {
      const element = document.getElementById(buttonAction.slice(1));
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    } else if (buttonAction) {
      window.location.href = buttonAction;
    }
  };

  const getBadgeClasses = () => {
    if (badgeVariant === "scout") {
      return "bg-white border border-[#A770EF]/20 shadow-lg";
    }
    return "bg-white/20 border border-white/40 backdrop-blur-sm";
  };

  return (
    <section 
      className="relative w-full overflow-hidden"
      style={{ backgroundColor }}
      data-testid="main-hero-section"
    >
      <div className="relative z-10 flex flex-col items-center justify-center text-center px-4 md:px-8 pt-28 pb-12 md:pt-[138px] md:pb-[54px] max-w-4xl mx-auto">
        {badgeText && (
          <div 
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full mb-6 ${getBadgeClasses()}`}
            data-testid="main-hero-badge"
          >
            {badgeVariant === "scout" ? (
              <Sparkles className="w-4 h-4 text-[#A770EF]" />
            ) : (
              <Sparkles className="w-4 h-4 text-white" />
            )}
            <span className={badgeVariant === "scout" ? "font-semibold text-sm bg-gradient-to-r from-[#5B89FF] to-[#A770EF] bg-clip-text text-transparent" : "text-white font-semibold text-sm"}>{badgeText}</span>
          </div>
        )}
        
        <h1 
          className="text-2xl md:text-3xl lg:text-4xl font-bold uppercase tracking-wide text-white mb-4"
          data-testid="main-hero-title"
        >
          {title}
        </h1>
        
        <p 
          className="text-lg md:text-xl text-white/90 max-w-2xl mx-auto mb-8"
          data-testid="main-hero-subtitle"
        >
          {subtitle}
        </p>
        
        {buttonText && (
          <Button
            size="lg"
            onClick={handleButtonClick}
            className="bg-white text-gray-900 hover:bg-gray-100 shadow-xl font-semibold"
            data-testid="main-hero-button"
          >
            {buttonText}
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        )}
      </div>
    </section>
  );
}
