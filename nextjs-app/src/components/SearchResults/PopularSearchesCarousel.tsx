"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { TrendingUp } from "lucide-react";

interface PopularSearch {
  id: string;
  label: string;
  url: string;
  clickCount?: number;
}

interface PopularSearchesCarouselProps {
  vertical: string;
  className?: string;
}

export function PopularSearchesCarousel({ vertical, className = "" }: PopularSearchesCarouselProps) {
  const router = useRouter();
  
  const { data } = useQuery<{ searches: PopularSearch[] }>({
    queryKey: [`/api/popular-searches/${vertical}_home`],
    staleTime: 1000 * 60 * 10,
  });

  const searches = data?.searches?.slice(0, 6) || [];

  if (searches.length === 0) return null;

  return (
    <div className={`${className}`} data-testid="popular-searches-carousel">
      <div className="flex items-center gap-2 mb-2">
        <TrendingUp className="w-4 h-4 text-muted-foreground" />
        <span className="text-sm font-medium text-muted-foreground">Popular Searches</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {searches.map((search) => (
          <Badge
            key={search.id}
            variant="outline"
            className="cursor-pointer hover-elevate px-3 py-1.5"
            onClick={() => router.push(search.url)}
            data-testid={`badge-popular-search-${search.id}`}
          >
            {search.label}
          </Badge>
        ))}
      </div>
    </div>
  );
}
