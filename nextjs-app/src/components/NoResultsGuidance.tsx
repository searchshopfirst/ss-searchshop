"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search, MapPin, DollarSign, Calendar, RefreshCw, Lightbulb, ChevronRight, Sparkles } from "lucide-react";
import { useVertical } from "@/hooks/useVertical";
import { useRouter } from "next/navigation";

interface NoResultsGuidanceProps {
  filters: {
    zipcode?: string;
    distance?: string;
    priceRange?: [number, number];
    yearRange?: [number, number];
    vehicleTypes?: string[];
    makes?: string[];
    q?: string;
  };
  onClearFilters: () => void;
  onAdjustFilter: (filterType: string, value: any) => void;
}

export function NoResultsGuidance({ filters, onClearFilters, onAdjustFilter }: NoResultsGuidanceProps) {
  const { vertical, verticalConfig } = useVertical();
  const router = useRouter();
  
  const { data: popularSearches } = useQuery<{ searches: Array<{ label: string; url: string }> }>({
    queryKey: ['/api/popular-searches', `${vertical}_home`],
    staleTime: 1000 * 60 * 5,
  });

  const suggestions = [];
  
  if (filters.distance && filters.distance !== 'nationwide') {
    suggestions.push({
      icon: MapPin,
      title: "Expand your search area",
      description: `Currently searching within ${filters.distance} miles`,
      action: () => onAdjustFilter('distance', 'nationwide'),
      buttonText: "Search Nationwide"
    });
  }
  
  if (filters.priceRange && filters.priceRange[1] < 100000) {
    suggestions.push({
      icon: DollarSign,
      title: "Increase your budget",
      description: `Currently filtering to under $${filters.priceRange[1].toLocaleString()}`,
      action: () => onAdjustFilter('priceRange', [0, 500000]),
      buttonText: "Remove Price Limit"
    });
  }
  
  if (filters.yearRange && filters.yearRange[0] > 2015) {
    suggestions.push({
      icon: Calendar,
      title: "Include older models",
      description: `Currently showing ${filters.yearRange[0]}+ models only`,
      action: () => onAdjustFilter('yearRange', [2010, new Date().getFullYear() + 1]),
      buttonText: "Show All Years"
    });
  }

  if (filters.vehicleTypes && filters.vehicleTypes.length > 0) {
    suggestions.push({
      icon: Search,
      title: "Try different vehicle types",
      description: `You're filtering by specific types`,
      action: () => onAdjustFilter('vehicleTypes', []),
      buttonText: "Show All Types"
    });
  }

  return (
    <div className="py-12 px-4">
      <div className="max-w-2xl mx-auto text-center">
        <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-muted flex items-center justify-center">
          <Search className="w-8 h-8 text-muted-foreground" />
        </div>
        
        <h2 className="text-2xl font-bold mb-2">No {verticalConfig?.plural || 'vehicles'} found</h2>
        <p className="text-muted-foreground mb-8">
          We couldn't find any matches for your current filters. Try adjusting your search criteria.
        </p>

        {suggestions.length > 0 && (
          <div className="mb-8">
            <h3 className="text-lg font-semibold mb-4 flex items-center justify-center gap-2">
              <Lightbulb className="w-5 h-5 text-yellow-500" />
              Suggestions to find more results
            </h3>
            <div className="grid gap-3">
              {suggestions.map((suggestion, index) => (
                <Card key={index} className="text-left">
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <suggestion.icon className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">{suggestion.title}</p>
                        <p className="text-sm text-muted-foreground">{suggestion.description}</p>
                      </div>
                    </div>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={suggestion.action}
                      data-testid={`suggestion-${index}`}
                    >
                      {suggestion.buttonText}
                      <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Button 
            variant="default" 
            size="lg"
            onClick={onClearFilters}
            className="gap-2"
            data-testid="clear-all-filters"
          >
            <RefreshCw className="w-4 h-4" />
            Clear All Filters
          </Button>
          
          <Button 
            variant="outline" 
            size="lg"
            onClick={() => router.push(`/vehiscore`)}
            className="gap-2 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 border-amber-200 dark:border-amber-700 hover:border-amber-300"
            data-testid="button-try-vehiscore"
          >
            <Sparkles className="w-4 h-4 text-amber-500" />
            Try Vehiscore
          </Button>
        </div>
        
        <p className="text-sm text-muted-foreground mt-4">
          Let Vehiscore find personalized recommendations based on your preferences
        </p>

        {popularSearches?.searches && popularSearches.searches.length > 0 && (
          <div className="mt-10 pt-8 border-t">
            <h3 className="text-lg font-semibold mb-4">Popular Searches</h3>
            <div className="flex flex-wrap justify-center gap-2">
              {popularSearches.searches.slice(0, 6).map((search, index) => (
                <a key={index} href={search.url}>
                  <Badge 
                    variant="secondary" 
                    className="cursor-pointer hover-elevate px-3 py-1.5"
                    data-testid={`popular-search-${index}`}
                  >
                    {search.label}
                  </Badge>
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
