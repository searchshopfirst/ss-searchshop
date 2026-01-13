"use client";

import { memo } from 'react';
import VehicleCard from './VehicleCard';
import { VehicleCardSkeleton } from './Skeletons';
import type { Vehicle } from '@/lib/db/schema';

interface OptimizedVehicleGridProps {
  vehicles: Vehicle[];
  vertical?: string;
  buildMarketComparison?: (vehicle: Vehicle) => any;
  isLoading?: boolean;
  skeletonCount?: number;
}

const VehicleCardWrapper = memo(function VehicleCardWrapper({ 
  vehicle, 
  vertical,
  marketComparison,
  priority = false,
}: { 
  vehicle: Vehicle; 
  vertical: string;
  marketComparison?: any;
  priority?: boolean;
}) {
  return (
    <VehicleCard 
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
      marketComparison={marketComparison}
      vertical={vertical}
      priority={priority}
    />
  );
});

export function OptimizedVehicleGrid({
  vehicles,
  vertical = "rv",
  buildMarketComparison,
  isLoading = false,
  skeletonCount = 12,
}: OptimizedVehicleGridProps) {
  if (isLoading && vehicles.length === 0) {
    return (
      <div 
        className="grid gap-5" 
        style={{ 
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
          contain: 'layout',
        }}
        data-testid="optimized-vehicle-grid-loading"
      >
        {Array.from({ length: skeletonCount }).map((_, idx) => (
          <VehicleCardSkeleton key={`skeleton-${idx}`} />
        ))}
      </div>
    );
  }

  return (
    <div 
      className="grid gap-5" 
      style={{ 
        gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
        contain: 'layout',
      }}
      data-testid="optimized-vehicle-grid"
    >
      {vehicles.map((vehicle, idx) => {
        const marketComp = buildMarketComparison ? buildMarketComparison(vehicle) : undefined;
        const isOffscreen = idx > 8;
        
        return (
          <div 
            key={vehicle.id} 
            className="vehicle-card-container"
            style={{ 
              contentVisibility: isOffscreen ? 'auto' : 'visible',
              containIntrinsicSize: isOffscreen ? '0 480px' : undefined,
            }}
          >
            <VehicleCardWrapper 
              vehicle={vehicle} 
              vertical={vertical} 
              marketComparison={marketComp}
              priority={idx < 4}
            />
          </div>
        );
      })}
    </div>
  );
}

export default OptimizedVehicleGrid;
