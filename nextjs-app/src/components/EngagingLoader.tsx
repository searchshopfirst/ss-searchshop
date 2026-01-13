import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { VERTICAL_LIST, VerticalIcon } from "@/components/VerticalIcons";

interface EngagingLoaderProps {
  messages: string[];
  interval?: number; // milliseconds between message changes
  showIcons?: boolean;
  fullScreen?: boolean; // Full-screen overlay or inline
  className?: string;
}

export default function EngagingLoader({
  messages,
  interval = 2000,
  showIcons = true,
  fullScreen = true,
  className = "",
}: EngagingLoaderProps) {
  const [currentMessageIndex, setCurrentMessageIndex] = useState(0);
  const [dots, setDots] = useState("");

  useEffect(() => {
    const messageTimer = setInterval(() => {
      setCurrentMessageIndex((prev) => (prev + 1) % messages.length);
    }, interval);

    return () => clearInterval(messageTimer);
  }, [messages.length, interval]);

  useEffect(() => {
    const dotsTimer = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? "" : prev + "."));
    }, 500);

    return () => clearInterval(dotsTimer);
  }, []);

  if (fullScreen) {
    return (
      <div
        className={`fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex items-center justify-center ${className}`}
        data-testid="engaging-loader-fullscreen"
      >
        <div className="text-center space-y-6 px-4 max-w-md">
          {/* Animated Icon */}
          <div className="relative">
            <div className="w-20 h-20 mx-auto bg-gradient-to-r from-[#0066CC] via-[#1E88E5] to-[#42A5F5] rounded-full flex items-center justify-center animate-pulse">
              <Sparkles className="w-10 h-10 text-white" />
            </div>
            
            {/* Floating icons */}
            {showIcons && VERTICAL_LIST.map((v, index) => (
              <div
                key={v.slug}
                className="absolute animate-bounce"
                style={{
                  top: `${Math.sin(index * Math.PI / 3) * 60 + 10}px`,
                  left: `${Math.cos(index * Math.PI / 3) * 60 + 10}px`,
                  animationDelay: `${index * 0.2}s`,
                  animationDuration: "1.5s",
                }}
              >
                <VerticalIcon vertical={v.slug} size="md" />
              </div>
            ))}
          </div>

          {/* Message */}
          <div className="space-y-2">
            <h3 className="text-xl font-semibold bg-gradient-to-r from-[#0066CC] via-[#1E88E5] to-[#42A5F5] bg-clip-text text-transparent">
              {messages[currentMessageIndex]}
            </h3>
            <p className="text-sm text-muted-foreground">
              <span className="inline-block w-12 text-left">{dots}</span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Inline version (for cards, sections, etc.)
  return (
    <div
      className={`flex flex-col items-center justify-center py-12 space-y-4 ${className}`}
      data-testid="engaging-loader-inline"
    >
      {/* Animated Icon */}
      <div className="relative">
        <div className="w-16 h-16 bg-gradient-to-r from-[#0066CC] via-[#1E88E5] to-[#42A5F5] rounded-full flex items-center justify-center animate-pulse">
          <Sparkles className="w-8 h-8 text-white" />
        </div>
        
        {/* Floating icons (smaller for inline) */}
        {showIcons && VERTICAL_LIST.slice(0, 4).map((v, index) => (
          <div
            key={v.slug}
            className="absolute animate-bounce"
            style={{
              top: `${Math.sin(index * Math.PI / 2) * 40}px`,
              left: `${Math.cos(index * Math.PI / 2) * 40}px`,
              animationDelay: `${index * 0.2}s`,
              animationDuration: "1.5s",
            }}
          >
            <VerticalIcon vertical={v.slug} size="sm" />
          </div>
        ))}
      </div>

      {/* Message */}
      <div className="text-center space-y-1">
        <p className="text-base font-medium bg-gradient-to-r from-[#0066CC] via-[#1E88E5] to-[#42A5F5] bg-clip-text text-transparent">
          {messages[currentMessageIndex]}
        </p>
        <p className="text-xs text-muted-foreground">
          <span className="inline-block w-8 text-left">{dots}</span>
        </p>
      </div>
    </div>
  );
}
