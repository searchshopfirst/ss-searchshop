"use client";

import { useQuery } from "@tanstack/react-query";
import { useUser } from "@/hooks/use-user";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { History, Search } from "lucide-react";
import { getRecentSearches, type RecentSearch as LocalRecentSearch } from "@/lib/userActivity";
import { useEffect, useState } from "react";
import Link from "next/link";

interface DbRecentSearch {
  id: number;
  searchParams: string;
  searchedAt: string;
  label?: string;
}

function buildSearchLabel(params: URLSearchParams): string {
  const parts: string[] = [];

  const vertical = params.get("vertical") || "rv";
  const condition = params.get("condition");
  const make = params.get("make");
  const type = params.get("type");
  const minPrice = params.get("minPrice");
  const maxPrice = params.get("maxPrice");
  const minYear = params.get("minYear");
  const maxYear = params.get("maxYear");

  if (condition) {
    parts.push(condition.charAt(0).toUpperCase() + condition.slice(1));
  }
  if (make) {
    parts.push(make);
  }
  if (type) {
    parts.push(type.replace(/_/g, " "));
  }
  if (minYear && maxYear) {
    parts.push(`${minYear}-${maxYear}`);
  } else if (minYear) {
    parts.push(`${minYear}+`);
  } else if (maxYear) {
    parts.push(`Up to ${maxYear}`);
  }
  if (minPrice || maxPrice) {
    if (minPrice && maxPrice) {
      parts.push(`$${parseInt(minPrice).toLocaleString()}-$${parseInt(maxPrice).toLocaleString()}`);
    } else if (minPrice) {
      parts.push(`$${parseInt(minPrice).toLocaleString()}+`);
    } else if (maxPrice) {
      parts.push(`Under $${parseInt(maxPrice).toLocaleString()}`);
    }
  }

  if (parts.length === 0) {
    return `All ${vertical.toUpperCase()}s`;
  }

  return parts.join(" • ");
}

export function RecentSearchesWidget() {
  const { user } = useUser();
  const [anonymousSearches, setAnonymousSearches] = useState<LocalRecentSearch[]>([]);

  useEffect(() => {
    if (!user) {
      setAnonymousSearches(getRecentSearches().slice(0, 5));
    }
  }, [user]);

  const { data: dbSearches, isLoading } = useQuery<DbRecentSearch[]>({
    queryKey: user
      ? ["/api/user-activity/recent-searches"]
      : ["/api/user-activity/recent-searches-anonymous"],
    enabled: !!user,
  });

  const displaySearches: Array<{ id: string | number; searchParams: string; searchedAt: string }> = user
    ? (dbSearches || []).map(s => ({
        id: s.id,
        searchParams: s.searchParams,
        searchedAt: s.searchedAt,
      }))
    : anonymousSearches.map((s) => ({
        id: s.id,
        searchParams: new URLSearchParams(s.searchCriteria as Record<string, string>).toString(),
        searchedAt: new Date(s.searchedAt).toISOString(),
      }));

  if (isLoading || displaySearches.length === 0) {
    return null;
  }

  return (
    <Card className="p-6 mb-12" data-testid="card-recent-searches">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
          <History className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="text-xl font-bold" data-testid="heading-recent-searches">
            Recent Searches
          </h2>
          <p className="text-sm text-muted-foreground">
            Jump back to what you were looking for
          </p>
        </div>
      </div>
      <div className="space-y-2">
        {displaySearches.slice(0, 5).map((search) => {
          const params = new URLSearchParams(search.searchParams);
          const vertical = params.get("vertical") || "rv";
          const searchUrl = `/${vertical}/search?${search.searchParams}`;
          const label = buildSearchLabel(params);
          const daysAgo = Math.floor(
            (Date.now() - new Date(search.searchedAt).getTime()) / (1000 * 60 * 60 * 24)
          );
          const timeText =
            daysAgo === 0
              ? "Today"
              : daysAgo === 1
              ? "Yesterday"
              : daysAgo < 7
              ? `${daysAgo} days ago`
              : daysAgo < 30
              ? `${Math.floor(daysAgo / 7)} weeks ago`
              : `${Math.floor(daysAgo / 30)} months ago`;

          return (
            <Link key={search.id} href={searchUrl}>
              <Button
                variant="ghost"
                className="w-full justify-start h-auto py-3 px-4 hover-elevate active-elevate-2"
                data-testid={`button-recent-search-${search.id}`}
              >
                <Search className="w-4 h-4 mr-3 text-muted-foreground flex-shrink-0" />
                <div className="flex-1 text-left overflow-hidden">
                  <div className="font-medium truncate" data-testid={`text-search-label-${search.id}`}>
                    {label}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {timeText}
                  </div>
                </div>
              </Button>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}
