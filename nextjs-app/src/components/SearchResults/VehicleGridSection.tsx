"use client";

import { Card, CardContent } from "@/components/ui/card";
import VehicleCard from "../VehicleCard";
import AdCard from "../AdCard";
import { AdZone } from "../AdZone";
import { VehicleCardSkeleton } from "../Skeletons";
import type { Vehicle } from "@/lib/db/schema";
import type { MarketComparison } from "./types";

interface VehicleGridSectionProps {
  vehicles: Vehicle[];
  vehiclesLoading: boolean;
  vertical: string;
  buildMarketComparison: (vehicle: any) => MarketComparison | undefined;
}

export function VehicleGridSection({
  vehicles,
  vehiclesLoading,
  vertical,
  buildMarketComparison,
}: VehicleGridSectionProps) {
  return (
    <div style={{ display: 'grid', gap: '20px', gridTemplateColumns: '1fr', paddingTop: '2px' }} data-testid="vehicle-grid-container">
      {/* Section 1: First 6 items (4 vehicles + 1 ad + 1 vehicle) with auto-fill */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px', contain: 'layout' }}>
        {vehiclesLoading && vehicles.length === 0 && Array.from({ length: 6 }).map((_, idx) => (
          <VehicleCardSkeleton key={`skeleton-${idx}`} />
        ))}
        {vehicles.slice(0, 4).map((vehicle, idx) => (
          <VehicleCard 
            key={vehicle.id}
            id={vehicle.id}
            title={vehicle.title}
            year={vehicle.year || 2020}
            make={vehicle.make || ""}
            model={vehicle.model || ""}
            advertisedPrice={vehicle.advertisedPrice ? Number(vehicle.advertisedPrice) : undefined}
            retailPrice={vehicle.retailPrice ? Number(vehicle.retailPrice) : undefined}
            mileage={vehicle.mileage}
            length={vehicle.length ? Number(vehicle.length) : undefined}
            floorplan={(vehicle as any).floorplan}
            description={(vehicle as any).description}
            location={typeof vehicle.location === 'string' ? vehicle.location : ""}
            city={(vehicle as any).dealerCity || (vehicle as any).city}
            state={(vehicle as any).dealerState || (vehicle as any).state}
            distance={(vehicle as any).distanceMiles || (vehicle as any).distance}
            dealer={(vehicle as any).dealerName || ""}
            dealerId={vehicle.dealerId ?? undefined}
            dealerPhone={(vehicle as any).dealerPhone || undefined}
            dealerIsVerified={(vehicle as any).dealerIsVerified || false}
            imageUrl={vehicle.imageUrls?.[0] || ""}
            imageUrls={vehicle.imageUrls || []}
            type={(vehicle as any).type}
            featured={vehicle.featured ? "Featured" : undefined}
            condition={vehicle.condition as "new" | "used"}
            status={(vehicle as any).status}
            createdAt={(vehicle as any).createdAt}
            marketComparison={buildMarketComparison(vehicle)}
            vertical={vertical}
            priority={idx < 4}
          />
        ))}
        {/* Ad in position 5 - no card border */}
        <div className="overflow-hidden flex flex-col h-full" data-testid="card-inline-ad">
          <AdZone 
            zoneKey="search-inline-card" 
            className="flex items-center justify-center flex-1"
            placeholder="Loading ad..."
          />
        </div>
        {vehicles.slice(4, 5).map((vehicle) => (
          <VehicleCard 
            key={vehicle.id} 
            id={vehicle.id}
            title={vehicle.title}
            year={vehicle.year || 2020}
            make={vehicle.make || ""}
            model={vehicle.model || ""}
            advertisedPrice={vehicle.advertisedPrice ? Number(vehicle.advertisedPrice) : undefined}
            retailPrice={vehicle.retailPrice ? Number(vehicle.retailPrice) : undefined}
            mileage={vehicle.mileage}
            length={vehicle.length ? Number(vehicle.length) : undefined}
            floorplan={(vehicle as any).floorplan}
            description={(vehicle as any).description}
            location={typeof vehicle.location === 'string' ? vehicle.location : ""}
            city={(vehicle as any).dealerCity || (vehicle as any).city}
            state={(vehicle as any).dealerState || (vehicle as any).state}
            distance={(vehicle as any).distanceMiles || (vehicle as any).distance}
            dealer={(vehicle as any).dealerName || ""}
            dealerId={vehicle.dealerId ?? undefined}
            dealerPhone={(vehicle as any).dealerPhone || undefined}
            dealerIsVerified={(vehicle as any).dealerIsVerified || false}
            imageUrl={vehicle.imageUrls?.[0] || ""}
            imageUrls={vehicle.imageUrls || []}
            type={(vehicle as any).type}
            featured={vehicle.featured ? "Featured" : undefined}
            condition={vehicle.condition as "new" | "used"}
            status={(vehicle as any).status}
            createdAt={(vehicle as any).createdAt}
            marketComparison={buildMarketComparison(vehicle)}
            vertical={vertical}
          />
        ))}
        {(() => {
          const vehiclesInSection = vehicles.slice(0, 5).length + 1;
          const columns = 4;
          const remainder = vehiclesInSection % columns;
          const blanksToFill = remainder > 0 ? columns - remainder : 0;
          return Array.from({ length: blanksToFill }).map((_, idx) => (
            <AdCard key={`ad-fill-section1-${idx}`} />
          ));
        })()}
      </div>

      {/* Section 2: Next 6 items with auto-fill */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px', contain: 'layout' }}>
        {vehicles.slice(6, 12).map((vehicle) => (
          <VehicleCard 
            key={vehicle.id} 
            id={vehicle.id}
            title={vehicle.title}
            year={vehicle.year || 2020}
            make={vehicle.make || ""}
            model={vehicle.model || ""}
            advertisedPrice={vehicle.advertisedPrice ? Number(vehicle.advertisedPrice) : undefined}
            retailPrice={vehicle.retailPrice ? Number(vehicle.retailPrice) : undefined}
            mileage={vehicle.mileage}
            length={vehicle.length ? Number(vehicle.length) : undefined}
            floorplan={(vehicle as any).floorplan}
            description={(vehicle as any).description}
            location={typeof vehicle.location === 'string' ? vehicle.location : ""}
            city={(vehicle as any).dealerCity || (vehicle as any).city}
            state={(vehicle as any).dealerState || (vehicle as any).state}
            distance={(vehicle as any).distanceMiles || (vehicle as any).distance}
            dealer={(vehicle as any).dealerName || ""}
            dealerId={vehicle.dealerId ?? undefined}
            dealerPhone={(vehicle as any).dealerPhone || undefined}
            dealerIsVerified={(vehicle as any).dealerIsVerified || false}
            imageUrl={vehicle.imageUrls?.[0] || ""}
            imageUrls={vehicle.imageUrls || []}
            type={(vehicle as any).type}
            featured={vehicle.featured ? "Featured" : undefined}
            condition={vehicle.condition as "new" | "used"}
            status={(vehicle as any).status}
            createdAt={(vehicle as any).createdAt}
            marketComparison={buildMarketComparison(vehicle)}
            vertical={vertical}
          />
        ))}
        {(() => {
          const vehiclesInSection = vehicles.slice(6, 12).length;
          const columns = 4;
          const remainder = vehiclesInSection % columns;
          const blanksToFill = remainder > 0 ? columns - remainder : 0;
          return Array.from({ length: blanksToFill }).map((_, idx) => (
            <AdCard key={`ad-fill-section2-${idx}`} />
          ));
        })()}
      </div>

      {/* Banner Ad after Row 4 */}
      <div className="my-6" style={{ contain: 'layout', minHeight: '90px' }}>
        <AdZone 
          zoneKey="search-banner-2" 
          className="flex justify-center"
          placeholder="Loading ad..."
        />
      </div>

      {/* Section 3: Last items with auto-fill ads for blank spaces */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px', contain: 'layout' }}>
        {vehicles.slice(12, 18).map((vehicle) => (
          <VehicleCard 
            key={vehicle.id} 
            id={vehicle.id}
            title={vehicle.title}
            year={vehicle.year || 2020}
            make={vehicle.make || ""}
            model={vehicle.model || ""}
            advertisedPrice={vehicle.advertisedPrice ? Number(vehicle.advertisedPrice) : undefined}
            retailPrice={vehicle.retailPrice ? Number(vehicle.retailPrice) : undefined}
            mileage={vehicle.mileage}
            length={vehicle.length ? Number(vehicle.length) : undefined}
            floorplan={(vehicle as any).floorplan}
            description={(vehicle as any).description}
            location={typeof vehicle.location === 'string' ? vehicle.location : ""}
            city={(vehicle as any).dealerCity || (vehicle as any).city}
            state={(vehicle as any).dealerState || (vehicle as any).state}
            distance={(vehicle as any).distanceMiles || (vehicle as any).distance}
            dealer={(vehicle as any).dealerName || ""}
            dealerId={vehicle.dealerId ?? undefined}
            dealerPhone={(vehicle as any).dealerPhone || undefined}
            dealerIsVerified={(vehicle as any).dealerIsVerified || false}
            imageUrl={vehicle.imageUrls?.[0] || ""}
            imageUrls={vehicle.imageUrls || []}
            type={(vehicle as any).type}
            featured={vehicle.featured ? "Featured" : undefined}
            condition={vehicle.condition as "new" | "used"}
            status={(vehicle as any).status}
            createdAt={(vehicle as any).createdAt}
            marketComparison={buildMarketComparison(vehicle)}
            vertical={vertical}
          />
        ))}
      </div>

      {/* Remaining vehicles beyond first 18 */}
      {vehicles.length > 18 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px', marginTop: '20px', contain: 'layout' }}>
          {vehicles.slice(18).map((vehicle) => (
            <VehicleCard 
              key={vehicle.id} 
              id={vehicle.id}
              title={vehicle.title}
              year={vehicle.year || 2020}
              make={vehicle.make || ""}
              model={vehicle.model || ""}
              advertisedPrice={vehicle.advertisedPrice ? Number(vehicle.advertisedPrice) : undefined}
              retailPrice={vehicle.retailPrice ? Number(vehicle.retailPrice) : undefined}
              mileage={vehicle.mileage}
              length={vehicle.length ? Number(vehicle.length) : undefined}
              floorplan={(vehicle as any).floorplan}
              description={(vehicle as any).description}
              location={typeof vehicle.location === 'string' ? vehicle.location : ""}
              city={(vehicle as any).city}
              state={(vehicle as any).state}
              distance={(vehicle as any).distanceMiles}
              dealer={(vehicle as any).dealerName || ""}
              dealerId={vehicle.dealerId ?? undefined}
              dealerPhone={(vehicle as any).dealerPhone || undefined}
              dealerIsVerified={(vehicle as any).dealerIsVerified || false}
              imageUrl={vehicle.imageUrls?.[0] || ""}
              imageUrls={vehicle.imageUrls || []}
              type={(vehicle as any).type}
              featured={vehicle.featured ? "Featured" : undefined}
              condition={vehicle.condition as "new" | "used"}
              status={(vehicle as any).status}
              createdAt={(vehicle as any).createdAt}
              marketComparison={buildMarketComparison(vehicle)}
              vertical={vertical}
            />
          ))}
        </div>
      )}
    </div>
  );
}
