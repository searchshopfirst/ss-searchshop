"use client";

import { MessageCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SCOUT_CONFIG } from "@/config/scout";

interface AskScoutButtonProps {
  onClick?: () => void;
  className?: string;
  variant?: "default" | "outline" | "ghost" | "floating";
  size?: "sm" | "md" | "lg";
  label?: string;
}

export function AskScoutButton({ 
  onClick, 
  className,
  variant = "default",
  size = "md",
  label = SCOUT_CONFIG.headings.askScout
}: AskScoutButtonProps) {
  if (variant === "floating") {
    return (
      <button
        onClick={onClick}
        className={cn(
          "fixed bottom-6 right-6 z-50",
          "flex items-center gap-2 px-4 py-3",
          "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600",
          "text-white font-medium rounded-full shadow-lg hover:shadow-xl",
          "transition-all duration-200 transform hover:scale-105",
          className
        )}
        data-testid="ask-scout-floating"
      >
        <Sparkles className="h-5 w-5" />
        <span>{label}</span>
      </button>
    );
  }

  const sizeClasses = {
    sm: "h-8 text-sm px-3",
    md: "h-10 text-base px-4",
    lg: "h-12 text-lg px-6",
  };

  const buttonVariant = variant === "default" ? "default" : variant;

  return (
    <Button
      onClick={onClick}
      variant={buttonVariant as any}
      className={cn(
        sizeClasses[size],
        variant === "default" && "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white border-0",
        className
      )}
      data-testid="ask-scout-button"
    >
      <MessageCircle className={cn(
        "mr-2",
        size === "sm" && "h-4 w-4",
        size === "md" && "h-5 w-5",
        size === "lg" && "h-6 w-6"
      )} />
      {label}
    </Button>
  );
}
