import { useState, useRef, useEffect } from "react";
import { Search, Truck, Ship, Car, Bike, Mountain, Snowflake, ChevronRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";

const rvImage = "https://ik.imagekit.io/searchshop/home-page/vehicle-cards/tr:w-200,q-90,e-bgremove,bg-EDEDED/rv-card-v2.png";
const boatImage = "https://ik.imagekit.io/searchshop/home-page/vehicle-cards/tr:w-200,q-90,f-png,e-bgremove,bg-EDEDED,rt-y/premier-pontoon-boat_eXxEFXFca.png";
const cycleImage = "https://ik.imagekit.io/searchshop/home-page/vehicle-cards/tr:w-200,q-90,e-bgremove,bg-EDEDED/motorcycle-card-v3.jpg";
const atvImage = "https://ik.imagekit.io/searchshop/home-page/vehicle-cards/tr:w-200,q-90,e-bgremove,bg-EDEDED/atv-card-v3.png";
const autoImage = "https://ik.imagekit.io/searchshop/home-page/vehicle-cards/tr:w-200,q-90,e-bgremove,bg-EDEDED,cm-pad_resize/auto-card-v5.png";
const snowmobileImage = "https://ik.imagekit.io/searchshop/home-page/vehicle-cards/tr:w-200,q-90,e-bgremove,bg-EDEDED/snowmobile-card-v3.jpg";

interface Suggestion {
  type: "make" | "model" | "floorplan";
  id: string;
  label: string;
  value: string;
  makeId?: string;
  makeName?: string;
  vertical?: string;
  verticalLabel?: string;
  year?: number | null;
}

interface RootHomeSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  onSearch: (query: string) => void;
  onVerticalSelect: (slug: string) => void;
  onSuggestionSelect?: (query: string, vertical: string) => void;
  placeholder?: string;
  className?: string;
  "data-testid"?: string;
  hideDropdown?: boolean;
}

const VERTICALS = [
  { name: "RVs", slug: "rv", description: "Motorhomes & Trailers", image: rvImage, icon: Truck },
  { name: "Boats & PWCs", slug: "boat", description: "Powerboats & Jet Skis", image: boatImage, icon: Ship },
  { name: "Motorcycles", slug: "cycle", description: "Street & Sport Bikes", image: cycleImage, icon: Bike },
  { name: "Autos", slug: "auto", description: "Cars, Trucks & SUVs", image: autoImage, icon: Car },
  { name: "ATVs & UTVs", slug: "atv", description: "Off-Road Vehicles", image: atvImage, icon: Mountain },
  { name: "Snowmobiles", slug: "snowmobile", description: "Trail & Mountain Sleds", image: snowmobileImage, icon: Snowflake },
];

export function RootHomeSearchInput({
  value,
  onChange,
  onSearch,
  onVerticalSelect,
  onSuggestionSelect,
  placeholder = "Search by make, model, or keyword...",
  className,
  "data-testid": testId,
  hideDropdown = false,
}: RootHomeSearchInputProps) {
  const [showOverlay, setShowOverlay] = useState(false);
  const [debouncedValue, setDebouncedValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, 150);
    return () => clearTimeout(timer);
  }, [value]);

  const { data: suggestionsData } = useQuery<{ suggestions: Suggestion[] }>({
    queryKey: ["/api/search/autocomplete", debouncedValue, "all"],
    queryFn: async () => {
      const res = await fetch(`/api/search/autocomplete?q=${encodeURIComponent(debouncedValue)}&vertical=all`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch suggestions");
      return res.json();
    },
    enabled: debouncedValue.length >= 1,
    staleTime: 5 * 60 * 1000,
  });

  const suggestions: Suggestion[] = suggestionsData?.suggestions || [];

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        inputRef.current &&
        !inputRef.current.contains(event.target as Node) &&
        overlayRef.current &&
        !overlayRef.current.contains(event.target as Node)
      ) {
        setShowOverlay(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      setShowOverlay(false);
      onSearch(value);
    } else if (e.key === "Escape") {
      setShowOverlay(false);
      inputRef.current?.blur();
    }
  };

  const handleVerticalClick = (slug: string) => {
    setShowOverlay(false);
    onVerticalSelect(slug);
  };

  const handleSuggestionClick = (suggestion: Suggestion) => {
    setShowOverlay(false);
    
    // Build the search query based on suggestion type
    const searchQuery = suggestion.type === 'model' && suggestion.makeName
      ? `${suggestion.makeName} ${suggestion.value}`
      : suggestion.value;
    
    onChange(searchQuery);
    
    // Use onSuggestionSelect if provided (navigates to vertical search with query)
    // Otherwise fall back to onVerticalSelect or onSearch
    if (suggestion.vertical && onSuggestionSelect) {
      onSuggestionSelect(searchQuery, suggestion.vertical);
    } else if (suggestion.vertical) {
      // Fallback: at least navigate to vertical (old behavior)
      onVerticalSelect(suggestion.vertical);
    } else {
      onSearch(searchQuery);
    }
  };

  const highlightMatch = (text: string, query: string) => {
    if (!query) return <span>{text}</span>;
    const pattern = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = text.split(new RegExp(`(${pattern})`, 'gi'));
    return (
      <span>
        {parts.map((part, i) => 
          part.toLowerCase() === query.toLowerCase() 
            ? <strong key={i} className="text-primary">{part}</strong>
            : <span key={i}>{part}</span>
        )}
      </span>
    );
  };

  const showSuggestions = value.length >= 1 && suggestions.length > 0;
  const showVerticals = !value && showOverlay;

  return (
    <div className={cn("relative", className)}>
      <div className="relative">
        <Input
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => !hideDropdown && setShowOverlay(true)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="pl-4 pr-12 h-12 text-base"
          data-testid={testId}
        />
        <button
          type="button"
          onClick={() => {
            setShowOverlay(false);
            onSearch(value);
          }}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 bg-primary hover:bg-primary/90 text-primary-foreground h-9 w-9 rounded-md flex items-center justify-center transition-colors"
          data-testid="button-search-submit"
        >
          <Search className="h-4 w-4" />
        </button>
      </div>

      {(showOverlay || showSuggestions) && (
        <div
          ref={overlayRef}
          className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-background border rounded-lg shadow-xl z-[100] overflow-hidden"
          style={{ minWidth: "100%" }}
        >
          {showSuggestions ? (
            <div className="p-2 max-h-80 overflow-y-auto">
              <p className="text-xs font-medium text-muted-foreground px-2 py-1 mb-1">Search Suggestions</p>
              {suggestions.map((suggestion, index) => (
                <button
                  key={`${suggestion.type}-${suggestion.id}-${index}`}
                  onClick={() => handleSuggestionClick(suggestion)}
                  className="w-full flex items-center gap-3 px-3 py-2 hover-elevate rounded-md text-left transition-colors"
                  data-testid={`suggestion-${suggestion.type}-${index}`}
                >
                  <Search className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">
                      {highlightMatch(suggestion.label, value)}
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1">
                      <span className="capitalize">{suggestion.type}</span>
                      {suggestion.verticalLabel && (
                        <>
                          <span className="text-muted-foreground/50">·</span>
                          <span className="text-primary">{suggestion.verticalLabel}</span>
                        </>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : showVerticals ? (
            <div className="p-4">
              <p className="text-sm font-semibold text-muted-foreground mb-4">Browse by Vehicle Type</p>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {VERTICALS.map((vertical) => (
                  <button
                    key={vertical.slug}
                    onClick={() => handleVerticalClick(vertical.slug)}
                    className="flex items-center gap-3 p-3 rounded-lg border bg-card hover-elevate active-elevate-2 transition-all text-left group"
                    data-testid={`dropdown-vertical-${vertical.slug}`}
                  >
                    <div className="w-14 h-14 flex-shrink-0 rounded-md overflow-hidden bg-[#EDEDED] flex items-center justify-center">
                      <img 
                        src={vertical.image} 
                        alt={vertical.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm flex items-center gap-1">
                        {vertical.name}
                        <ChevronRight className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                      <div className="text-xs text-muted-foreground truncate hidden sm:block">{vertical.description}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
