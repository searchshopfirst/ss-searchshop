"use client";

import { ReactNode } from "react";

interface HeroAdSectionProps {
  children: ReactNode;
  className?: string;
}

export function HeroAdSection({ 
  children, 
  className = ""
}: HeroAdSectionProps) {
  return (
    <div 
      className={`md:min-h-[180px] flex flex-col items-center pt-20 md:pt-[calc(69px+3%)] pb-[4.5px] md:pb-[1.4%] ${className}`}
      style={{ 
        backgroundColor: '#3481BD',
        width: '100%',
      }}
      data-testid="hero-ad-section"
    >
      <div 
        className="mx-auto px-4 w-full flex flex-col justify-start items-center"
        style={{ maxWidth: '1200px' }}
      >
        {children}
      </div>
    </div>
  );
}
