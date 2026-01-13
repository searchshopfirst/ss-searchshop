import { Search, ChevronRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { OverlayProps } from "./types";
import { Ref } from "react";

interface MobileSearchOverlayProps extends OverlayProps {
  overlayRef: Ref<HTMLDivElement>;
}

export function MobileSearchOverlay({
  overlayRef,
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
  onKeyDown,
  onCloseOverlay,
  onSuggestionClick,
  onBackFromModels,
  onViewAllMakeVehicles,
  onModelClick,
  onSetShowAllMakes,
  onMakeClick,
  onPrefetchModels,
  highlightMatch,
}: MobileSearchOverlayProps) {
  return (
    <div
      ref={overlayRef}
      className="fixed left-0 right-0 bottom-0 bg-background overflow-y-auto md:hidden"
      style={{ zIndex: 99999, top: '56px' }}
      data-testid="search-overlay-mobile"
    >
      <div className="sticky top-0 bg-background border-b p-3 pt-5 z-10">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none" />
          <Input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={placeholder}
            className="pl-10 pr-20 h-12 text-base"
            autoComplete="off"
          />
          <button
            type="button"
            onClick={onCloseOverlay}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1"
            data-testid="button-close-search-overlay"
          >
            <span className="text-sm font-medium">Cancel</span>
          </button>
        </div>
      </div>

      {showSuggestions ? (
        <div className="p-2 pb-32">
          {suggestions.map((suggestion, index) => (
            <button
              key={`${suggestion.type}-${suggestion.id}-${index}`}
              onClick={() => onSuggestionClick(suggestion)}
              className="w-full flex items-center gap-3 px-3 py-2 hover-elevate rounded-md text-left transition-colors"
              data-testid={`suggestion-${suggestion.type}-${index}`}
            >
              <Search className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">
                  {highlightMatch(suggestion.label, value)}
                </div>
                <div className="text-xs text-muted-foreground capitalize">
                  {suggestion.type}
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : selectedMake ? (
        <div className="p-4 pb-32">
          <div className="flex items-center gap-2 mb-4">
            <button
              onClick={onBackFromModels}
              className="text-sm text-primary hover:underline flex items-center gap-1"
              data-testid="button-back-from-models"
            >
              <ChevronRight className="h-3 w-3 rotate-180" />
              Back
            </button>
          </div>
          <h3 className="text-sm font-semibold text-foreground mb-3">{selectedMake.name} Models</h3>
          <button
            onClick={onViewAllMakeVehicles}
            className="w-full flex items-center gap-2 px-2 py-2.5 mb-2 text-sm font-medium text-primary bg-primary/10 hover:bg-primary/20 rounded transition-colors text-left"
            data-testid="button-view-all-make"
          >
            <Search className="h-3 w-3 flex-shrink-0" />
            <span>View all {selectedMake.name} vehicles</span>
            <ChevronRight className="h-3 w-3 ml-auto" />
          </button>
          {isLoadingModels ? (
            <div className="py-4 text-center text-sm text-muted-foreground">Loading models...</div>
          ) : models.length > 0 ? (
            <div className="flex flex-col gap-0.5">
              {models.map((model, index) => (
                <button
                  key={`${model.slug}-${index}`}
                  onClick={() => onModelClick(model)}
                  className="flex items-center gap-2 px-2 py-2 text-sm text-foreground hover:text-primary hover:bg-muted/50 rounded transition-colors text-left"
                  data-testid={`model-${model.slug}`}
                >
                  <Search className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                  <span className="flex-1">{model.name}</span>
                  <span className="text-xs text-muted-foreground">({model.count})</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="py-4 text-center text-sm text-muted-foreground">No models found</div>
          )}
        </div>
      ) : showAllMakes ? (
        <div className="p-4 pb-32">
          <div className="flex items-center gap-2 mb-4">
            <button
              onClick={() => onSetShowAllMakes(false)}
              className="text-sm text-primary hover:underline flex items-center gap-1"
              data-testid="button-back-from-all-makes"
            >
              <ChevronRight className="h-3 w-3 rotate-180" />
              Back
            </button>
          </div>
          <h3 className="text-sm font-semibold text-foreground mb-3">All Makes</h3>
          <div className="flex flex-col gap-0.5">
            {sortedMakes.map((make) => (
              <button
                key={make.slug}
                onClick={() => onMakeClick(make)}
                onMouseEnter={() => onPrefetchModels(make)}
                className="flex items-center gap-2 px-2 py-2 text-sm text-foreground hover:text-primary hover:bg-muted/50 rounded transition-colors text-left"
                data-testid={`make-all-${make.slug}`}
              >
                <Search className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                <span>{make.name}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="p-4 pb-32">
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-foreground">Popular Makes</h3>
              <button
                onClick={() => onSetShowAllMakes(true)}
                className="text-xs text-primary hover:underline flex items-center gap-1"
                data-testid="link-shop-all"
              >
                See all
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
              {sortedMakes.map((make) => (
                <button
                  key={make.slug}
                  onClick={() => onMakeClick(make)}
                  onMouseEnter={() => onPrefetchModels(make)}
                  className="flex items-center gap-1.5 px-1.5 py-1 text-sm text-foreground hover:text-primary hover:bg-muted/50 rounded transition-colors text-left"
                  data-testid={`make-${make.slug}`}
                >
                  <Search className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                  <span className="truncate">{make.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
