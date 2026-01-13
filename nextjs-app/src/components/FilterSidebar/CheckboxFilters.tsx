import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Loader2, Search } from "lucide-react";
import { useState } from "react";
import { normalizeDisplayName } from "@/lib/utils";
import type { CheckboxFilterProps } from "./types";
import { formatCount, popularMakesByVertical } from "./types";

export function CheckboxFilters({ 
  filters, 
  setFilters, 
  counts,
  isFilterEnabled, 
  getFilterLabel,
  hasOnlyNonMotorized,
  vertical,
  vehicleTypes,
  makes,
  availableModels,
  availableFloorplans,
  isLoadingTypes,
  isLoadingMakes,
  isLoadingModels,
  isLoadingFloorplans
}: CheckboxFilterProps) {
  const [showAllMakes, setShowAllMakes] = useState(false);
  const [makeSearchTerm, setMakeSearchTerm] = useState("");

  const popularMakeNames = popularMakesByVertical[vertical] || [];

  const searchFilteredMakes = makes.filter((make: any) => {
    const makeName = make?.displayName || make?.name;
    if (!make || !makeName) return false;
    return makeName.toLowerCase().includes(makeSearchTerm.toLowerCase()) &&
      (counts?.makes?.[make.id] === undefined || counts?.makes?.[make.id] > 0);
  });

  const popularMakes = searchFilteredMakes.filter((make: any) => {
    const makeName = make?.displayName || make?.name;
    return makeName && popularMakeNames.some(name => makeName.toLowerCase().includes(name.toLowerCase()));
  });
  const otherMakes = searchFilteredMakes.filter((make: any) => {
    const makeName = make?.displayName || make?.name;
    return makeName && !popularMakeNames.some(name => makeName.toLowerCase().includes(name.toLowerCase()));
  });

  const displayedMakes = (showAllMakes || popularMakes.length === 0) ? searchFilteredMakes : popularMakes;

  return (
    <>
      {isFilterEnabled('type') && (
        <AccordionItem value="type">
          <AccordionTrigger className="text-sm font-semibold">{getFilterLabel('type', 'Vehicle Type')}</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-3 pt-2">
              {isLoadingTypes ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              ) : (
                vehicleTypes
                  .filter((type: any) => counts?.vehicleTypes?.[type.id] === undefined || counts?.vehicleTypes?.[type.id] > 0)
                  .map((type: any) => (
                    <div key={type.id} className="flex items-center gap-2">
                      <Checkbox 
                        id={type.id} 
                        data-testid={`checkbox-${type.searchSlug}`}
                        checked={filters.vehicleTypes.includes(type.id)}
                        onCheckedChange={(checked) => {
                          const newTypes = checked 
                            ? [...filters.vehicleTypes, type.id]
                            : filters.vehicleTypes.filter(t => t !== type.id);
                          setFilters({ ...filters, vehicleTypes: newTypes });
                        }}
                      />
                      <Label htmlFor={type.id} className="text-sm flex-1 cursor-pointer">
                        {normalizeDisplayName(type.displayName)}
                      </Label>
                      {counts?.vehicleTypes?.[type.id] !== undefined && (
                        <span className="text-xs text-muted-foreground">({formatCount(counts!.vehicleTypes![type.id])})</span>
                      )}
                    </div>
                  ))
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      )}

      {isFilterEnabled('make') && (
        <AccordionItem value="make">
          <AccordionTrigger className="text-sm font-semibold">{getFilterLabel('make', 'Make')}</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-3 pt-2">
              <div className="relative">
                <Search className="absolute inset-y-0 left-3 flex items-center h-full w-4 text-muted-foreground pointer-events-none" />
                <Input
                  type="text"
                  placeholder="Search makes..."
                  value={makeSearchTerm}
                  onChange={(e) => setMakeSearchTerm(e.target.value)}
                  className="pl-9"
                  data-testid="input-search-makes"
                />
              </div>

              {isLoadingMakes ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              ) : (
                <>
                  {displayedMakes.map((make: any) => {
                    const makeName = make.displayName || make.name;
                    const makeSlug = make.searchSlug || make.slug;
                    const makeCount = counts?.makes?.[make.id] !== undefined ? counts.makes[make.id] : make.count;
                    return (
                    <div key={make.id} className="flex items-center gap-2">
                      <Checkbox 
                        id={String(make.id)} 
                        data-testid={`checkbox-${makeSlug}`}
                        checked={filters.makes.includes(String(make.id))}
                        onCheckedChange={(checked) => {
                          const makeId = String(make.id);
                          const newMakes = checked 
                            ? [...filters.makes, makeId]
                            : filters.makes.filter(m => m !== makeId);
                          setFilters({ ...filters, makes: newMakes });
                        }}
                      />
                      <Label htmlFor={String(make.id)} className="text-sm flex-1 cursor-pointer">
                        {normalizeDisplayName(makeName)}
                      </Label>
                      {makeCount !== undefined && makeCount > 0 && (
                        <span className="text-xs text-muted-foreground">({formatCount(makeCount)})</span>
                      )}
                    </div>
                  );})}
                  
                  {otherMakes.length > 0 && (
                    <button
                      onClick={() => setShowAllMakes(!showAllMakes)}
                      className="text-sm text-primary hover:underline pt-2"
                      data-testid="button-toggle-all-makes"
                    >
                      {showAllMakes ? '− Show less' : `+ Show all makes (${searchFilteredMakes.length})`}
                    </button>
                  )}
                </>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      )}

      {isFilterEnabled('model') && (filters.makes.length > 0 || availableModels.length > 0) && (
        <AccordionItem value="model">
          <AccordionTrigger className="text-sm font-semibold">{getFilterLabel('model', 'Model')}</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-3 pt-2">
              {isLoadingModels ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              ) : availableModels.length === 0 ? (
                <p className="text-sm text-muted-foreground py-2">Select a make to see models</p>
              ) : (
                availableModels
                  .filter((model: any) => counts?.models?.[model.id] === undefined || counts?.models?.[model.id] > 0)
                  .map((model: any) => (
                    <div key={model.id} className="flex items-center gap-2">
                      <Checkbox 
                        id={`model-${model.id}`} 
                        data-testid={`checkbox-model-${model.searchSlug}`}
                        checked={filters.models.includes(model.id)}
                        onCheckedChange={(checked) => {
                          const newModels = checked 
                            ? [...filters.models, model.id]
                            : filters.models.filter(m => m !== model.id);
                          setFilters({ ...filters, models: newModels });
                        }}
                      />
                      <Label htmlFor={`model-${model.id}`} className="text-sm flex-1 cursor-pointer">
                        {(model.displayName || model.name || '').toUpperCase()}
                      </Label>
                      {counts?.models?.[model.id] !== undefined && (
                        <span className="text-xs text-muted-foreground">({formatCount(counts!.models![model.id])})</span>
                      )}
                    </div>
                  ))
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      )}

      {isFilterEnabled('floorplan') && (filters.models.length > 0 || availableFloorplans.length > 0) && (
        <AccordionItem value="floorplan">
          <AccordionTrigger className="text-sm font-semibold">{getFilterLabel('floorplan', 'Floorplan')}</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-3 pt-2">
              {isLoadingFloorplans ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              ) : availableFloorplans.length === 0 ? (
                <p className="text-sm text-muted-foreground py-2">Select a model to see floorplans</p>
              ) : (
                availableFloorplans
                  .filter((floorplan: any) => counts?.floorplans?.[floorplan.id] === undefined || counts?.floorplans?.[floorplan.id] > 0)
                  .map((floorplan: any) => (
                    <div key={floorplan.id} className="flex items-center gap-2">
                      <Checkbox 
                        id={`floorplan-${floorplan.id}`} 
                        data-testid={`checkbox-floorplan-${floorplan.searchSlug}`}
                        checked={filters.floorplans.includes(floorplan.id)}
                        onCheckedChange={(checked) => {
                          const newFloorplans = checked 
                            ? [...filters.floorplans, floorplan.id]
                            : filters.floorplans.filter(f => f !== floorplan.id);
                          setFilters({ ...filters, floorplans: newFloorplans });
                        }}
                      />
                      <Label htmlFor={`floorplan-${floorplan.id}`} className="text-sm flex-1 cursor-pointer">
                        {(floorplan.displayName || floorplan.name || '').toUpperCase()}
                      </Label>
                      {counts?.floorplans?.[floorplan.id] !== undefined && (
                        <span className="text-xs text-muted-foreground">({formatCount(counts!.floorplans![floorplan.id])})</span>
                      )}
                    </div>
                  ))
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      )}

      {isFilterEnabled('condition') && (
        <AccordionItem value="condition">
          <AccordionTrigger className="text-sm font-semibold">{getFilterLabel('condition', 'Condition')}</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-3 pt-2">
              {(counts?.condition?.['new'] === undefined || counts?.condition?.['new'] > 0) && (
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="condition-new" 
                  data-testid="checkbox-condition-new"
                  checked={filters.condition.includes("new")}
                  onCheckedChange={(checked) => {
                    const newCondition = checked 
                      ? [...filters.condition, "new"]
                      : filters.condition.filter(c => c !== "new");
                    setFilters({ ...filters, condition: newCondition });
                  }}
                />
                <Label htmlFor="condition-new" className="text-sm flex-1 cursor-pointer">
                  New
                </Label>
                {counts?.condition?.['new'] !== undefined && (
                  <span className="text-xs text-muted-foreground">({formatCount(counts!.condition!['new'])})</span>
                )}
              </div>
              )}
              {(counts?.condition?.['used'] === undefined || counts?.condition?.['used'] > 0) && (
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="condition-used" 
                  data-testid="checkbox-condition-used"
                  checked={filters.condition.includes("used")}
                  onCheckedChange={(checked) => {
                    const newCondition = checked 
                      ? [...filters.condition, "used"]
                      : filters.condition.filter(c => c !== "used");
                    setFilters({ ...filters, condition: newCondition });
                  }}
                />
                <Label htmlFor="condition-used" className="text-sm flex-1 cursor-pointer">
                  Used
                </Label>
                {counts?.condition?.['used'] !== undefined && (
                  <span className="text-xs text-muted-foreground">({formatCount(counts!.condition!['used'])})</span>
                )}
              </div>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      )}

      {isFilterEnabled('fuel_type') && !hasOnlyNonMotorized && (
        <AccordionItem value="fuel">
          <AccordionTrigger className="text-sm font-semibold">{getFilterLabel('fuel_type', 'Fuel Type')}</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-3 pt-2">
              {(counts?.fuelType?.['gas'] === undefined || counts?.fuelType?.['gas'] > 0) && (
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="fuel-gas" 
                  data-testid="checkbox-fuel-gas"
                  checked={filters.fuelType.includes("gas")}
                  onCheckedChange={(checked) => {
                    const newFuelType = checked 
                      ? [...filters.fuelType, "gas"]
                      : filters.fuelType.filter(f => f !== "gas");
                    setFilters({ ...filters, fuelType: newFuelType });
                  }}
                />
                <Label htmlFor="fuel-gas" className="text-sm flex-1 cursor-pointer">
                  Gas
                </Label>
                {counts?.fuelType?.['gas'] !== undefined && (
                  <span className="text-xs text-muted-foreground">({formatCount(counts!.fuelType!['gas'])})</span>
                )}
              </div>
              )}
              {(counts?.fuelType?.['diesel'] === undefined || counts?.fuelType?.['diesel'] > 0) && (
              <div className="flex items-center gap-2">
                <Checkbox 
                  id="fuel-diesel" 
                  data-testid="checkbox-fuel-diesel"
                  checked={filters.fuelType.includes("diesel")}
                  onCheckedChange={(checked) => {
                    const newFuelType = checked 
                      ? [...filters.fuelType, "diesel"]
                      : filters.fuelType.filter(f => f !== "diesel");
                    setFilters({ ...filters, fuelType: newFuelType });
                  }}
                />
                <Label htmlFor="fuel-diesel" className="text-sm flex-1 cursor-pointer">
                  Diesel
                </Label>
                {counts?.fuelType?.['diesel'] !== undefined && (
                  <span className="text-xs text-muted-foreground">({formatCount(counts!.fuelType!['diesel'])})</span>
                )}
              </div>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      )}
    </>
  );
}
