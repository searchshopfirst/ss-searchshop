"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { AutocompleteSearchInput } from "@/components/AutocompleteSearchInput";
import { useVertical } from "@/hooks/useVertical";
import { SlidersHorizontal, Search } from "lucide-react";

interface SearchBarProps {
  isFixed?: boolean;
  fixedLeft?: number;
  fixedWidth?: number;
  onFilterClick?: () => void;
  showFilterButton?: boolean;
  filterCount?: number;
}

export default function SearchBar({ isFixed = false, fixedLeft = 0, fixedWidth = 0, onFilterClick, showFilterButton = false, filterCount = 0 }: SearchBarProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const { vertical } = useVertical();
  const [windowWidth, setWindowWidth] = useState(1024);

  useEffect(() => {
    setWindowWidth(window.innerWidth);
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleSearch = (customQuery?: string) => {
    const params = new URLSearchParams();
    const queryToUse = customQuery ?? searchQuery;
    if (queryToUse) params.set("q", queryToUse);
    router.push(`/${vertical}/search?${params.toString()}`);
  };

  return (
    <>
      <div 
        className={`pb-2.5 px-4 lg:px-6 transition-all duration-200 shadow-md ${isFixed ? 'bg-primary pt-2.5' : 'rounded-lg pt-2.5'}`}
        style={{
          position: isFixed ? 'fixed' : 'relative',
          top: isFixed ? '69px' : 'auto',
          left: isFixed && windowWidth >= 1024 ? `${fixedLeft}px` : (isFixed ? 0 : 'auto'),
          right: isFixed && windowWidth < 1024 ? 0 : 'auto',
          width: isFixed && windowWidth >= 1024 ? `${fixedWidth}px` : (isFixed && windowWidth < 1024 ? '100%' : 'auto'),
          zIndex: 50,
          marginBottom: isFixed ? 0 : '1rem',
          backgroundColor: isFixed ? undefined : '#EBF5FE'
        }}
        data-testid="search-bar-sticky"
      >
        <div className="flex flex-col gap-2">
          {/* Search input row */}
          <div className="flex gap-2 items-center">
            <div className="flex-1">
              <AutocompleteSearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                onSuggestionSelect={(suggestion) => {
                  setSearchQuery(suggestion.value);
                  handleSearch(suggestion.value);
                }}
                placeholder="Make, model, keyword..."
                data-testid="input-search"
                vertical={vertical}
                autoFocus={false}
              />
            </div>
            <Button
              size="default"
              variant="default"
              onClick={() => handleSearch()}
              data-testid="button-search-submit"
              className="px-4 flex-shrink-0"
            >
              <Search className="w-4 h-4" />
            </Button>
          </div>
          {/* Filters button row - mobile only */}
          {showFilterButton && onFilterClick && (
            <div className="relative lg:hidden">
              <Button 
                size="default"
                variant="default"
                onClick={onFilterClick}
                data-testid="button-show-filters-mobile"
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <SlidersHorizontal className="w-4 h-4 mr-2" />
                Filters
                {filterCount > 0 && (
                  <span 
                    className="ml-2 bg-red-500 text-white text-xs font-bold rounded-full min-w-[20px] h-5 flex items-center justify-center px-1.5"
                    data-testid="filter-count-badge"
                  >
                    {filterCount}
                  </span>
                )}
              </Button>
            </div>
          )}
        </div>
      </div>
      {/* Spacer to prevent content jump when fixed */}
      {isFixed && <div style={{ height: '56px', marginBottom: '1rem' }} />}
    </>
  );
}
