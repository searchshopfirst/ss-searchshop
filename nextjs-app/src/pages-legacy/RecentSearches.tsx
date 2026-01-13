import { useQuery, useMutation } from "@tanstack/react-query";
import { useUser } from "@/hooks/use-user";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { History, Heart, Trash2, Loader2 } from "lucide-react";
import { Link } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { RecentSearchSkeleton } from "@/components/Skeletons";
import Footer from "@/components/Footer";
import { useState } from "react";

interface SearchHistory {
  id: string;
  searchCriteria: Record<string, any>;
  resultCount: number;
  searchedAt: string;
}

function buildSearchLabel(criteria: Record<string, any>): string {
  const parts: string[] = [];

  const condition = criteria.condition;
  const make = criteria.make;
  const type = criteria.type;
  const minPrice = criteria.minPrice;
  const maxPrice = criteria.maxPrice;
  const minYear = criteria.minYear;
  const maxYear = criteria.maxYear;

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
    const vertical = criteria.vertical || "RV";
    return `All ${vertical.toUpperCase()}s`;
  }

  return parts.join(" • ");
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  // Format time
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const ampm = hours >= 12 ? 'pm' : 'am';
  const displayHours = hours % 12 || 12;
  const timeString = `${displayHours}:${minutes.toString().padStart(2, '0')}${ampm}`;

  if (diffDays === 0) {
    return `Today at ${timeString}`;
  } else if (diffDays === 1) {
    return `Yesterday at ${timeString}`;
  } else if (diffDays < 7) {
    return `${diffDays} days ago`;
  } else {
    return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }
}

export default function RecentSearches() {
  const { user } = useUser();
  const { toast } = useToast();
  const [savedSearches, setSavedSearches] = useState<Set<string>>(new Set());

  const { data: searches, isLoading } = useQuery<SearchHistory[]>({
    queryKey: ["/api/user-activity/recent-searches", { limit: 100 }],
    enabled: !!user,
  });

  const clearActivityMutation = useMutation({
    mutationFn: () => apiRequest("DELETE", "/api/user/clear-activity"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user-activity/recent-searches"] });
      toast({
        title: "Searches Cleared",
        description: "Your search history has been cleared successfully",
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to clear search history",
      });
    },
  });

  if (!user) {
    return (
      <div className="container mx-auto max-w-screen-2xl px-4 pb-6 pt-20">
        <Card className="p-8 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary/10 flex items-center justify-center">
            <History className="w-8 h-8 text-primary" />
          </div>
          <h2 className="text-2xl font-bold mb-2">Sign in to View Search History</h2>
          <p className="text-muted-foreground mb-4">
            Track your searches and never lose what you were looking for
          </p>
          <Button asChild data-testid="button-sign-in">
            <Link href="/auth">Sign In</Link>
          </Button>
        </Card>
      </div>
    );
  }

  const handleToggleSave = (searchId: string) => {
    setSavedSearches(prev => {
      const newSet = new Set(prev);
      if (newSet.has(searchId)) {
        newSet.delete(searchId);
        toast({
          description: "Removed from saved searches",
        });
      } else {
        newSet.add(searchId);
        toast({
          description: "Added to saved searches",
        });
      }
      return newSet;
    });
  };

  return (
    <div className="container mx-auto max-w-screen-2xl px-4 pb-6 pt-20">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-bold mb-2" data-testid="heading-recent-searches">
              Recent Searches
            </h1>
            <p className="text-muted-foreground">
              Your search history - pick up right where you left off
            </p>
          </div>
          {searches && searches.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => clearActivityMutation.mutate()}
              disabled={clearActivityMutation.isPending}
              data-testid="button-clear-history"
            >
              {clearActivityMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Clearing...
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4 mr-2" />
                  Clear History
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <RecentSearchSkeleton key={idx} />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && (!searches || searches.length === 0) && (
        <Card className="p-12 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
            <History className="w-8 h-8 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-semibold mb-2">No Search History Yet</h2>
          <p className="text-muted-foreground mb-6">
            Start browsing vehicles and your searches will appear here
          </p>
          <Button asChild data-testid="button-start-browsing">
            <Link href="/">Start Browsing</Link>
          </Button>
        </Card>
      )}

      {/* Search Cards Grid */}
      {!isLoading && searches && searches.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {searches.map((search) => {
            const criteria = search.searchCriteria;
            const vertical = criteria.vertical || "rv";
            const searchParams = new URLSearchParams(criteria).toString();
            const searchUrl = `/${vertical}/search?${searchParams}`;
            const label = buildSearchLabel(criteria);
            const isSaved = savedSearches.has(search.id);

            return (
              <Card
                key={search.id}
                className="hover-elevate transition-all group"
                data-testid={`card-search-${search.id}`}
              >
                <CardContent className="p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <p className="text-sm text-muted-foreground">
                          {formatDate(search.searchedAt)}
                        </p>
                      </div>
                      <Link href={searchUrl}>
                        <h3 className="text-lg font-semibold mb-3 hover:text-primary transition-colors cursor-pointer">
                          {label}
                        </h3>
                      </Link>
                      <div className="flex items-center gap-3 flex-wrap">
                        <p className="text-sm text-muted-foreground">
                          {search.resultCount.toLocaleString()} {search.resultCount === 1 ? 'result' : 'results'}
                        </p>
                        {/* Example: Show "New" badge if there are new listings (placeholder) */}
                        {/* <Badge variant="secondary" className="bg-primary/10 text-primary">
                          25 New
                        </Badge> */}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleToggleSave(search.id)}
                      className="flex-shrink-0"
                      data-testid={`button-save-search-${search.id}`}
                    >
                      <Heart 
                        className={`w-5 h-5 transition-colors ${
                          isSaved ? 'fill-red-500 text-red-500' : 'text-muted-foreground'
                        }`}
                      />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      <Footer />
    </div>
  );
}
