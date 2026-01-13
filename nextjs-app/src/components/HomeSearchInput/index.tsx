import { useState, useEffect, useRef } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  HomeSearchInputProps,
  Suggestion,
  PopularMake,
  VehicleType,
  ModelItem,
  VERTICAL_DATA,
} from "./types";
import { MobileSearchOverlay } from "./MobileSearchOverlay";
import { DesktopSearchOverlay } from "./DesktopSearchOverlay";

export function HomeSearchInput({
  value,
  onChange,
  onSearch,
  placeholder = "Search by make, model, or type...",
  className,
  "data-testid": testId,
  vertical = "rv",
  autoFocus = false,
}: HomeSearchInputProps) {
  const [showOverlay, setShowOverlay] = useState(false);
  const [showAllMakes, setShowAllMakes] = useState(false);
  const [selectedMake, setSelectedMake] = useState<PopularMake | null>(null);
  const [debouncedValue, setDebouncedValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const desktopOverlayRef = useRef<HTMLDivElement>(null);

  const verticalData = VERTICAL_DATA[vertical] || VERTICAL_DATA.rv;
  const queryClient = useQueryClient();
  
  const sortedMakes = [...verticalData.makes].sort((a, b) => a.name.localeCompare(b.name));

  const prefetchModels = (make: PopularMake) => {
    queryClient.prefetchQuery({
      queryKey: ["/api/makes", vertical, make.slug, "models"],
      queryFn: async () => {
        const res = await fetch(`/api/makes/${vertical}/${make.slug}/models`, {
          credentials: "include",
        });
        if (!res.ok) throw new Error("Failed to fetch models");
        return res.json();
      },
      staleTime: 5 * 60 * 1000,
    });
  };

  const { data: modelsData, isLoading: isLoadingModels } = useQuery<{ models: ModelItem[] }>({
    queryKey: ["/api/makes", vertical, selectedMake?.slug, "models"],
    queryFn: async () => {
      const res = await fetch(`/api/makes/${vertical}/${selectedMake?.slug}/models`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch models");
      return res.json();
    },
    enabled: !!selectedMake,
    staleTime: 5 * 60 * 1000,
  });

  const models: ModelItem[] = [...(modelsData?.models || [])].sort((a, b) => a.name.localeCompare(b.name));

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, 300);
    return () => clearTimeout(timer);
  }, [value]);

  const { data: suggestionsData } = useQuery<{ suggestions: Suggestion[] }>({
    queryKey: ["/api/search/autocomplete", debouncedValue, vertical],
    queryFn: async () => {
      const res = await fetch(`/api/search/autocomplete?q=${encodeURIComponent(debouncedValue)}&vertical=${vertical}`, {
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
      const target = event.target as Node;
      const isInsideInput = inputRef.current?.contains(target);
      const isInsideMobileOverlay = overlayRef.current?.contains(target);
      const isInsideDesktopOverlay = desktopOverlayRef.current?.contains(target);
      
      if (!isInsideInput && !isInsideMobileOverlay && !isInsideDesktopOverlay) {
        setShowOverlay(false);
        setShowAllMakes(false);
        setSelectedMake(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleFocus = () => {
    setShowOverlay(true);
    if (window.innerWidth < 768 && inputRef.current) {
      setTimeout(() => {
        inputRef.current?.blur();
      }, 10);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setShowOverlay(false);
    } else if (e.key === "Enter" && value) {
      setShowOverlay(false);
      onSearch(value);
    }
  };

  const handleMakeClick = async (make: PopularMake) => {
    try {
      const cachedData = queryClient.getQueryData<{ models: ModelItem[] }>(["/api/makes", vertical, make.slug, "models"]);
      
      if (cachedData) {
        if (cachedData.models.length === 0) {
          setShowOverlay(false);
          setShowAllMakes(false);
          onSearch("", { make: make.slug });
          return;
        }
      } else {
        const res = await fetch(`/api/makes/${vertical}/${make.slug}/models`, { credentials: "include" });
        const data = await res.json();
        queryClient.setQueryData(["/api/makes", vertical, make.slug, "models"], data);
        
        if (!data.models || data.models.length === 0) {
          setShowOverlay(false);
          setShowAllMakes(false);
          onSearch("", { make: make.slug });
          return;
        }
      }
    } catch (e) {
      setShowOverlay(false);
      setShowAllMakes(false);
      onSearch("", { make: make.slug });
      return;
    }
    
    setSelectedMake(make);
    setShowAllMakes(false);
  };

  const handleViewAllMakeVehicles = () => {
    if (selectedMake) {
      setShowOverlay(false);
      setSelectedMake(null);
      onSearch("", { make: selectedMake.slug });
    }
  };

  const handleModelClick = (model: ModelItem) => {
    if (selectedMake) {
      setShowOverlay(false);
      setSelectedMake(null);
      onSearch(`${selectedMake.name} ${model.name}`);
    }
  };

  const handleBackFromModels = () => {
    setSelectedMake(null);
  };

  const handleTypeClick = (type: VehicleType) => {
    setShowOverlay(false);
    onSearch("", { type: type.slug });
  };

  const handleSuggestionClick = (suggestion: Suggestion) => {
    onChange(suggestion.value);
    setShowOverlay(false);
    onSearch(suggestion.value);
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

  const handleCloseOverlay = () => {
    setShowOverlay(false);
    setShowAllMakes(false);
    setSelectedMake(null);
  };

  const showSuggestions = value.length > 0 && suggestions.length > 0;
  const showBrowseOptions = !value && showOverlay;

  const overlayProps = {
    value,
    onChange,
    placeholder,
    suggestions,
    showSuggestions,
    selectedMake,
    showAllMakes,
    isLoadingModels,
    models,
    sortedMakes,
    verticalData,
    onKeyDown: handleKeyDown,
    onCloseOverlay: handleCloseOverlay,
    onSuggestionClick: handleSuggestionClick,
    onBackFromModels: handleBackFromModels,
    onViewAllMakeVehicles: handleViewAllMakeVehicles,
    onModelClick: handleModelClick,
    onSetShowAllMakes: setShowAllMakes,
    onMakeClick: handleMakeClick,
    onPrefetchModels: prefetchModels,
    highlightMatch,
  };

  return (
    <>
      <div className="relative w-full">
        <div className="relative">
          <Input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onFocus={handleFocus}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            className={cn("pl-4 pr-12 h-12 text-base", className)}
            data-testid={testId}
            autoFocus={autoFocus}
            autoComplete="off"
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

        {(showBrowseOptions || showSuggestions) && (
          <DesktopSearchOverlay overlayRef={desktopOverlayRef} {...overlayProps} />
        )}
      </div>

      {(showBrowseOptions || showSuggestions) && (
        <MobileSearchOverlay overlayRef={overlayRef} {...overlayProps} />
      )}
    </>
  );
}
