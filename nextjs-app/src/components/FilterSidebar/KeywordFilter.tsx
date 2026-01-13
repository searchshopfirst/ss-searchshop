import { Button } from "@/components/ui/button";
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { X } from "lucide-react";
import { AutocompleteSearchInput } from "@/components/AutocompleteSearchInput";
import type { Filters } from "@/types/filters";

interface KeywordFilterProps {
  filters: Filters;
  setFilters: (filters: Filters) => void;
  vertical: string;
}

export function KeywordFilter({ filters, setFilters, vertical }: KeywordFilterProps) {
  return (
    <AccordionItem value="keyword" className="border rounded-lg px-3">
      <AccordionTrigger className="text-sm font-semibold hover:no-underline py-3" data-testid="accordion-keyword">
        Keyword
      </AccordionTrigger>
      <AccordionContent className="pb-3">
        <div className="space-y-2">
          <div className="relative">
            <AutocompleteSearchInput
              value={filters.q || ''}
              onChange={(value) => {
                setFilters({ ...filters, q: value });
              }}
              onSuggestionSelect={(suggestion) => {
                setFilters({ ...filters, q: suggestion.value });
              }}
              placeholder="e.g., 'solar panel bunkhouse'"
              className="border-input"
              data-testid="input-keyword-search-sidebar"
              vertical={vertical}
              autoFocus={false}
            />
            {filters.q && (
              <div className="absolute inset-y-0 right-1 flex items-center z-10">
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-8 h-8"
                  onClick={() => {
                    setFilters({ ...filters, q: '' });
                  }}
                  data-testid="button-clear-keyword-sidebar"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Search for specific features, amenities, or descriptions. Autocomplete suggests makes and models as you type.
          </p>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}
