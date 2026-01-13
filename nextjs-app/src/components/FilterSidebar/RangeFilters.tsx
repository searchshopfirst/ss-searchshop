import { Slider } from "@/components/ui/slider";
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import type { RangeFilterProps } from "./types";

export function RangeFilters({ 
  filters, 
  setFilters, 
  isFilterEnabled, 
  getFilterLabel,
  hasOnlyNonMotorized,
  vertical 
}: RangeFilterProps) {
  return (
    <>
      {isFilterEnabled('price') && (
        <AccordionItem value="price">
          <AccordionTrigger className="text-sm font-semibold">{getFilterLabel('price', 'Price Range')}</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-4 pt-2">
              <Slider
                min={0}
                max={500000}
                step={5000}
                value={filters.priceRange}
                onValueChange={(value) => {
                  setFilters({ ...filters, priceRange: value as [number, number] });
                }}
                data-testid="slider-price"
              />
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  ${filters.priceRange[0].toLocaleString()}
                </span>
                <span className="text-muted-foreground">
                  ${filters.priceRange[1].toLocaleString()}
                </span>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
      )}

      {isFilterEnabled('year') && (
        <AccordionItem value="year">
          <AccordionTrigger className="text-sm font-semibold">{getFilterLabel('year', 'Year')}</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-4 pt-2">
              <Slider
                min={2000}
                max={2024}
                step={1}
                value={filters.yearRange}
                onValueChange={(value) => {
                  setFilters({ ...filters, yearRange: value as [number, number] });
                }}
                data-testid="slider-year"
              />
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">{filters.yearRange[0]}</span>
                <span className="text-muted-foreground">{filters.yearRange[1]}</span>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
      )}

      {isFilterEnabled('mileage') && !hasOnlyNonMotorized && (
        <AccordionItem value="mileage">
          <AccordionTrigger className="text-sm font-semibold">{getFilterLabel('mileage', 'Mileage')}</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-4 pt-2">
              <Slider
                min={0}
                max={200000}
                step={5000}
                value={filters.mileageRange}
                onValueChange={(value) => {
                  setFilters({ ...filters, mileageRange: value as [number, number] });
                }}
                data-testid="slider-mileage"
              />
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {filters.mileageRange[0].toLocaleString()} mi
                </span>
                <span className="text-muted-foreground">
                  {filters.mileageRange[1].toLocaleString()} mi
                </span>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
      )}

      {isFilterEnabled('length') && (
        <AccordionItem value="length">
          <AccordionTrigger className="text-sm font-semibold">{getFilterLabel('length', 'Length')}</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-4 pt-2">
              <Slider
                min={15}
                max={45}
                step={1}
                value={filters.lengthRange}
                onValueChange={(value) => {
                  setFilters({ ...filters, lengthRange: value as [number, number] });
                }}
                data-testid="slider-length"
              />
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {filters.lengthRange[0]} ft
                </span>
                <span className="text-muted-foreground">
                  {filters.lengthRange[1]} ft
                </span>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
      )}

      {isFilterEnabled('sleeps') && vertical === 'rv' && (
        <AccordionItem value="sleeping">
          <AccordionTrigger className="text-sm font-semibold">{getFilterLabel('sleeps', 'Sleeping Capacity')}</AccordionTrigger>
          <AccordionContent>
            <div className="space-y-4 pt-2">
              <Slider
                min={1}
                max={10}
                step={1}
                value={filters.sleepingCapacity}
                onValueChange={(value) => {
                  setFilters({ ...filters, sleepingCapacity: value as [number, number] });
                }}
                data-testid="slider-sleeping"
              />
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  {filters.sleepingCapacity[0]} {filters.sleepingCapacity[0] === 1 ? 'person' : 'people'}
                </span>
                <span className="text-muted-foreground">
                  {filters.sleepingCapacity[1]} people
                </span>
              </div>
            </div>
          </AccordionContent>
        </AccordionItem>
      )}
    </>
  );
}
