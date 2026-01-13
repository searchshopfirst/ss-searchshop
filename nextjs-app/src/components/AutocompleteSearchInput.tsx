import { useState, useEffect, useRef } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";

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
  isFuzzy?: boolean;
  similarity?: number;
}

interface AutocompleteResponse {
  suggestions: Suggestion[];
  correction?: { original: string; suggested: string } | null;
}

interface AutocompleteSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  onSuggestionSelect?: (suggestion: Suggestion) => void;
  placeholder?: string;
  className?: string;
  "data-testid"?: string;
  vertical?: string;
  autoFocus?: boolean;
}

export function AutocompleteSearchInput({
  value,
  onChange,
  onSuggestionSelect,
  placeholder = "Search by make, model, or keyword...",
  className,
  "data-testid": testId,
  vertical = "rv",
  autoFocus = false,
}: AutocompleteSearchInputProps) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [debouncedValue, setDebouncedValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  // Debounce the search value for autocomplete
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, 300);

    return () => clearTimeout(timer);
  }, [value]);

  // Fetch autocomplete suggestions
  const { data: suggestionsData } = useQuery<AutocompleteResponse>({
    queryKey: ["/api/search/autocomplete", debouncedValue, vertical],
    queryFn: async () => {
      const res = await fetch(`/api/search/autocomplete?q=${encodeURIComponent(debouncedValue)}&vertical=${vertical}`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error("Failed to fetch suggestions");
      }
      return res.json();
    },
    enabled: debouncedValue.length >= 1,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const suggestions: Suggestion[] = suggestionsData?.suggestions || [];
  const correction = suggestionsData?.correction;

  // Show suggestions when there are results and input is focused
  useEffect(() => {
    if (suggestions.length > 0 && document.activeElement === inputRef.current) {
      setShowSuggestions(true);
    } else if (suggestions.length === 0) {
      setShowSuggestions(false);
    }
  }, [suggestions]);

  // Close suggestions when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        inputRef.current &&
        !inputRef.current.contains(event.target as Node) &&
        suggestionsRef.current &&
        !suggestionsRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSuggestionClick = (suggestion: Suggestion) => {
    onChange(suggestion.value);
    setShowSuggestions(false);
    if (onSuggestionSelect) {
      onSuggestionSelect(suggestion);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      setShowSuggestions(false);
    }
  };

  // Helper function to highlight matching text
  const highlightMatch = (text: string, query: string) => {
    if (!query) return <span>{text}</span>;
    
    // For year+text queries like "2025 montana", highlight both the year and text parts
    const yearMatch = query.match(/^(\d{2,4})\s+(.+)$/);
    const searchTerms = yearMatch 
      ? [yearMatch[1], yearMatch[2]].filter(Boolean)
      : [query];
    
    // Create regex that matches any of the search terms
    const pattern = searchTerms.map(term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const parts = text.split(new RegExp(`(${pattern})`, 'gi'));
    
    return (
      <span>
        {parts.map((part, i) => 
          searchTerms.some(term => part.toLowerCase() === term.toLowerCase()) ? (
            <strong key={i}>{part}</strong>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </span>
    );
  };

  const getTypeLabel = (type: string) => {
    if (type === "make") return "Make";
    if (type === "model") return "Model";
    if (type === "floorplan") return "Floorplan";
    return type;
  };

  return (
    <div className="relative flex-1">
      <div className="relative">
        <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
          <Search className="w-5 h-5 text-muted-foreground" />
        </div>
        <Input
          ref={inputRef}
          type="text"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => {
            if (suggestions.length > 0) {
              setShowSuggestions(true);
            }
          }}
          onKeyDown={handleKeyDown}
          className={cn("pl-10 h-10 bg-white dark:bg-gray-900", className)}
          data-testid={testId}
          autoFocus={autoFocus}
        />
      </div>

      {/* Autocomplete dropdown - positioned below input, visible above keyboard on mobile */}
      {showSuggestions && (suggestions.length > 0 || correction) && (
        <div
          ref={suggestionsRef}
          className="absolute left-0 right-0 z-[9999] w-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-xl max-h-[50vh] overflow-y-auto"
          style={{ top: '100%' }}
          data-testid="autocomplete-suggestions"
        >
          {/* Did you mean? suggestion for typos */}
          {correction && (
            <button
              type="button"
              onClick={() => {
                onChange(correction.suggested);
                setShowSuggestions(false);
              }}
              className="w-full text-left px-4 py-3 bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/30 border-b border-blue-200 dark:border-blue-800"
              data-testid="did-you-mean-suggestion"
            >
              <span className="text-muted-foreground text-sm">Did you mean: </span>
              <span className="font-semibold text-primary">{correction.suggested}</span>
              <span className="text-muted-foreground text-xs ml-2">?</span>
            </button>
          )}
          {suggestions.map((suggestion: Suggestion, index: number) => (
            <button
              key={`${suggestion.type}-${suggestion.id}-${suggestion.vertical || ''}`}
              type="button"
              onClick={() => handleSuggestionClick(suggestion)}
              className={cn(
                "w-full text-left px-4 py-2.5 hover-elevate active-elevate-2 flex items-center gap-3 border-b last:border-b-0",
                suggestion.isFuzzy && "bg-amber-50/50 dark:bg-amber-900/10"
              )}
              data-testid={`suggestion-${index}`}
            >
              <Search className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="font-medium text-foreground truncate">
                  {highlightMatch(suggestion.label, debouncedValue)}
                  {suggestion.isFuzzy && suggestion.similarity && (
                    <span className="ml-2 text-xs text-amber-600 dark:text-amber-400">
                      ~{Math.round(suggestion.similarity * 100)}% match
                    </span>
                  )}
                </div>
                <div className="text-xs text-muted-foreground flex items-center gap-2">
                  <span>{getTypeLabel(suggestion.type)}</span>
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
      )}
    </div>
  );
}
