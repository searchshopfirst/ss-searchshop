"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { TrendingUp } from "lucide-react";

interface PopularSearch {
  id: number;
  zone: string;
  label: string;
  url: string;
  vertical: string | null;
  displayOrder: number;
  isActive: boolean;
}

interface PopularSearchesProps {
  zone: string;
  title?: string;
  showIcon?: boolean;
  className?: string;
  buttonClassName?: string;
  maxItems?: number;
  layout?: "horizontal" | "vertical" | "grid";
}

export function PopularSearches({
  zone,
  title = "Popular Searches",
  showIcon = true,
  className = "",
  buttonClassName = "",
  maxItems,
  layout = "horizontal",
}: PopularSearchesProps) {
  const router = useRouter();

  const { data: popularSearchesData } = useQuery<{ searches: PopularSearch[] }>({
    queryKey: ['/api/popular-searches', zone],
    queryFn: async () => {
      const res = await fetch(`/api/popular-searches/${zone}`);
      if (!res.ok) throw new Error('Failed to fetch popular searches');
      return res.json();
    },
    staleTime: 1000 * 60 * 5,
  });

  const searches = maxItems 
    ? (popularSearchesData?.searches || []).slice(0, maxItems)
    : (popularSearchesData?.searches || []);

  if (searches.length === 0) {
    return null;
  }

  const layoutClasses = {
    horizontal: "flex flex-wrap gap-2",
    vertical: "flex flex-col gap-2",
    grid: "grid grid-cols-2 sm:grid-cols-3 gap-2",
  };

  const defaultButtonClass = "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 hover-elevate h-8 px-3 bg-[#EBF5FE] border border-[#3F6EAF] text-[#3F6EAF]";

  return (
    <div className={className}>
      {title && (
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          {showIcon && <TrendingUp className="w-4 h-4 text-primary" />}
          {title}
        </h3>
      )}
      <div className={layoutClasses[layout]}>
        {searches.map((search) => (
          <button
            key={search.id}
            onClick={() => router.push(search.url)}
            className={buttonClassName || defaultButtonClass}
            data-testid={`popular-search-${zone}-${search.id}`}
          >
            {search.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function FooterPopularSearches() {
  const router = useRouter();

  const { data: popularSearchesData } = useQuery<{ searches: PopularSearch[] }>({
    queryKey: ['/api/popular-searches', 'footer'],
    queryFn: async () => {
      const res = await fetch('/api/popular-searches/footer');
      if (!res.ok) throw new Error('Failed to fetch popular searches');
      return res.json();
    },
    staleTime: 1000 * 60 * 5,
  });

  const searches = popularSearchesData?.searches || [];

  if (searches.length === 0) {
    return null;
  }

  return (
    <div>
      <h4 className="font-semibold mb-4 text-sm" style={{ color: 'hsl(206, 80%, 39%)' }}>
        Popular Searches
      </h4>
      <ul className="space-y-2 text-sm">
        {searches.slice(0, 10).map((search) => (
          <li key={search.id}>
            <button
              onClick={() => router.push(search.url)}
              className="text-muted-foreground hover:text-foreground text-left"
              data-testid={`footer-search-${search.id}`}
            >
              {search.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default PopularSearches;
