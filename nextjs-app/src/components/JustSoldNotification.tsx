"use client";

import { useState, useEffect } from "react";
import { X, TrendingUp, MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import Link from "next/link";

interface SoldVehicle {
  id: string;
  title: string;
  price: number;
  location: string;
  vertical: string;
  imageUrl?: string;
  soldAgo: string;
}

const recentSales: SoldVehicle[] = [
  { id: "1", title: "2023 Forest River Georgetown", price: 145000, location: "Austin, TX", vertical: "rv", soldAgo: "2 hours ago" },
  { id: "2", title: "2022 Sea Ray Sundancer", price: 89500, location: "Miami, FL", vertical: "boat", soldAgo: "5 hours ago" },
  { id: "3", title: "2024 Harley-Davidson Road Glide", price: 32000, location: "Phoenix, AZ", vertical: "cycle", soldAgo: "8 hours ago" },
  { id: "4", title: "2023 Polaris RZR Pro XP", price: 28500, location: "Denver, CO", vertical: "atv", soldAgo: "12 hours ago" },
  { id: "5", title: "2022 BMW M4 Competition", price: 78900, location: "Los Angeles, CA", vertical: "auto", soldAgo: "1 day ago" },
];

const NOTIFICATION_DELAY = 30000;
const NOTIFICATION_DURATION = 8000;
const DISMISSED_KEY = "just_sold_dismissed";

export function JustSoldNotification() {
  const [visible, setVisible] = useState(false);
  const [currentSale, setCurrentSale] = useState<SoldVehicle | null>(null);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    const dismissed = sessionStorage.getItem(DISMISSED_KEY);
    if (dismissed) return;

    const randomSale = recentSales[Math.floor(Math.random() * recentSales.length)];
    
    const showTimer = setTimeout(() => {
      setCurrentSale(randomSale);
      setVisible(true);
    }, NOTIFICATION_DELAY);

    return () => clearTimeout(showTimer);
  }, []);

  useEffect(() => {
    if (!visible) return;

    const hideTimer = setTimeout(() => {
      handleClose();
    }, NOTIFICATION_DURATION);

    return () => clearTimeout(hideTimer);
  }, [visible]);

  const handleClose = () => {
    setIsExiting(true);
    setTimeout(() => {
      setVisible(false);
      setIsExiting(false);
      sessionStorage.setItem(DISMISSED_KEY, "true");
    }, 300);
  };

  if (!visible || !currentSale) return null;

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(price);
  };

  return (
    <div
      className={cn(
        "fixed bottom-20 md:bottom-6 left-4 right-4 md:left-auto md:right-6 md:w-80 z-50",
        "bg-background border border-border rounded-lg shadow-lg overflow-hidden",
        "transform transition-all duration-300 ease-out",
        isExiting ? "translate-y-full opacity-0" : "translate-y-0 opacity-100"
      )}
      data-testid="notification-just-sold"
    >
      <div className="bg-green-500/10 dark:bg-green-500/20 px-3 py-1.5 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-green-600 dark:text-green-400">
          <TrendingUp className="w-3.5 h-3.5" />
          <span className="text-xs font-semibold uppercase tracking-wide">Just Sold</span>
        </div>
        <button 
          onClick={handleClose}
          className="text-muted-foreground hover:text-foreground transition-colors"
          data-testid="button-close-just-sold"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      
      <Link href={`/${currentSale.vertical}/search`}>
        <div className="p-3 hover:bg-muted/50 transition-colors cursor-pointer">
          <p className="font-medium text-sm text-foreground line-clamp-1">
            {currentSale.title}
          </p>
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-primary font-semibold text-sm">
              {formatPrice(currentSale.price)}
            </span>
            <div className="flex items-center gap-1 text-muted-foreground text-xs">
              <MapPin className="w-3 h-3" />
              <span>{currentSale.location}</span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Sold {currentSale.soldAgo}
          </p>
        </div>
      </Link>
      
      <div className="h-0.5 bg-muted overflow-hidden">
        <div 
          className="h-full bg-primary animate-shrink-width"
          style={{ animationDuration: `${NOTIFICATION_DURATION}ms` }}
        />
      </div>
    </div>
  );
}
