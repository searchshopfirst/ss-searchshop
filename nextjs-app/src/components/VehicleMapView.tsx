"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { useMapEvents } from "react-leaflet";
import MarkerClusterGroup from "react-leaflet-cluster";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MapPin, DollarSign, Navigation, RefreshCw } from "lucide-react";
import { getBestFrontExteriorImage } from "@/lib/image-utils";
import { cleanVehicleTitle } from "@/lib/utils";
import { SmartImage } from "@/components/SmartImage";

// Fix Leaflet default icon issue
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

interface VehicleWithLocation {
  id: string;
  title: string;
  year?: number;
  make?: string;
  model?: string;
  advertisedPrice?: number | null;
  retailPrice?: number | null;
  imageUrls?: string[];
  dealerName?: string;
  city?: string;
  state?: string;
  dealerLatitude?: string | null;
  dealerLongitude?: string | null;
  distanceMiles?: number;
  vertical?: string;
}

interface MapBounds {
  northEast: { lat: number; lng: number };
  southWest: { lat: number; lng: number };
}

interface VehicleMapViewProps {
  vehicles: VehicleWithLocation[];
  userZipcode?: string;
  onMapBoundsChange?: (bounds: MapBounds) => void;
  isLoadingNewResults?: boolean;
}

// Component to fit bounds based on markers (only on initial load)
function FitBounds({ vehicles, shouldFit }: { vehicles: VehicleWithLocation[]; shouldFit: boolean }) {
  const map = useMap();
  
  useEffect(() => {
    if (vehicles.length > 0 && shouldFit) {
      const bounds = L.latLngBounds(
        vehicles.map(v => [
          parseFloat(v.dealerLatitude!),
          parseFloat(v.dealerLongitude!)
        ])
      );
      // Use different padding and max zoom for mobile vs desktop
      const isMobile = window.innerWidth < 768;
      map.fitBounds(bounds, { 
        padding: isMobile ? [30, 30] : [50, 50],
        maxZoom: isMobile ? 10 : 12 // Prevent zooming out too far on mobile
      });
    }
  }, [vehicles, shouldFit, map]);
  
  return null;
}

// Component to send initial bounds immediately when map loads
function InitialBoundsReporter({ onBoundsChange }: { onBoundsChange?: (bounds: MapBounds) => void }) {
  const map = useMap();
  const [hasSentInitial, setHasSentInitial] = useState(false);
  
  useEffect(() => {
    if (!onBoundsChange || hasSentInitial) return;
    
    // Send initial bounds immediately
    const sendBounds = () => {
      try {
        const bounds = map.getBounds();
        if (!bounds) return;
        
        const northEast = bounds.getNorthEast();
        const southWest = bounds.getSouthWest();
        
        if (!northEast || !southWest) return;
        
        onBoundsChange({
          northEast: { lat: northEast.lat, lng: northEast.lng },
          southWest: { lat: southWest.lat, lng: southWest.lng }
        });
        setHasSentInitial(true);
      } catch (error) {
        console.error('[InitialBoundsReporter] Error:', error);
      }
    };
    
    // Small delay to ensure map is fully initialized
    const timer = setTimeout(sendBounds, 100);
    return () => clearTimeout(timer);
  }, [map, onBoundsChange, hasSentInitial]);
  
  return null;
}

// Component to handle map events and trigger bounds updates
function MapEventHandler({ onBoundsChange }: { onBoundsChange?: (bounds: MapBounds) => void }) {
  const [moveTimeout, setMoveTimeout] = useState<NodeJS.Timeout | null>(null);
  
  // Clean up timeout on unmount
  useEffect(() => {
    return () => {
      if (moveTimeout) {
        clearTimeout(moveTimeout);
      }
    };
  }, [moveTimeout]);
  
  useMapEvents({
    moveend: (e) => {
      if (!onBoundsChange) return;
      
      // Clear any existing timeout
      if (moveTimeout) {
        clearTimeout(moveTimeout);
      }
      
      // Debounce the bounds update to avoid too many API calls
      const timeout = setTimeout(() => {
        try {
          const map = e.target;
          if (!map || !map.getBounds) return;
          
          const bounds = map.getBounds();
          if (!bounds) return;
          
          const northEast = bounds.getNorthEast();
          const southWest = bounds.getSouthWest();
          
          if (!northEast || !southWest) return;
          
          onBoundsChange({
            northEast: { lat: northEast.lat, lng: northEast.lng },
            southWest: { lat: southWest.lat, lng: southWest.lng }
          });
        } catch (error) {
          console.error('[MapEventHandler] Error processing map bounds:', error);
        }
      }, 500); // Wait 500ms after user stops moving
      
      setMoveTimeout(timeout);
    }
  });
  
  return null;
}

export default function VehicleMapView({ vehicles, userZipcode, onMapBoundsChange, isLoadingNewResults }: VehicleMapViewProps) {
  const router = useRouter();
  const [hasFitBounds, setHasFitBounds] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  // Responsive cluster radius - smaller on mobile for better clustering
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const clusterRadius = isMobile ? 20 : 60;
  
  // Show loading overlay briefly while map initializes
  useEffect(() => {
    const timer = setTimeout(() => {
      setMapReady(true);
    }, 800); // Give map 800ms to load tiles
    return () => clearTimeout(timer);
  }, []);
  
  // Only fit bounds on first load
  useEffect(() => {
    if (vehicles.length > 0 && !hasFitBounds) {
      setHasFitBounds(true);
    }
  }, [vehicles.length, hasFitBounds]);

  // Filter vehicles that have valid coordinates
  const vehiclesWithCoords = vehicles.filter(
    (v) => {
      if (!v.dealerLatitude || !v.dealerLongitude) return false;
      const lat = parseFloat(v.dealerLatitude);
      const lng = parseFloat(v.dealerLongitude);
      return !isNaN(lat) && !isNaN(lng);
    }
  );

  const formatPrice = (price?: number | null) => {
    if (!price) return null;
    return `$${price.toLocaleString()}`;
  };

  const handleViewDetails = (vehicleId: string, vertical?: string) => {
    router.push(`/${vertical || 'rv'}/vehicle/${vehicleId}`);
  };

  // Custom cluster icon with responsive sizing
  const createClusterCustomIcon = (cluster: any) => {
    const count = cluster.getChildCount();
    let size = 'small';
    
    if (count > 100) {
      size = 'large';
    } else if (count > 10) {
      size = 'medium';
    }
    
    // Larger touch targets for mobile
    const sizeMap = {
      small: 'w-10 h-10 text-sm',    // Increased from w-8 h-8 for better touch targets
      medium: 'w-12 h-12 text-base',  // Increased from w-10 h-10
      large: 'w-14 h-14 text-lg'      // Increased from w-12 h-12
    };

    return L.divIcon({
      html: `<div class="flex items-center justify-center ${sizeMap[size as keyof typeof sizeMap]} rounded-full bg-primary text-primary-foreground font-bold shadow-lg border-2 border-background">${count}</div>`,
      className: 'custom-marker-cluster',
      iconSize: L.point(48, 48, true), // Larger for better touch interaction
    });
  };

  // Default center (center of US)
  const defaultCenter: [number, number] = [39.8283, -98.5795];

  return (
    <div className="relative w-full h-[500px] md:h-[600px] lg:h-[700px] z-0">
      {/* Results Count - Mobile optimized positioning */}
      <Card className="absolute top-2 left-2 md:top-4 md:left-4 z-10 shadow-sm">
        <div className="px-2 py-1.5 md:px-3 md:py-2 text-xs md:text-sm font-medium flex items-center gap-2" data-testid="map-results-count">
          {isLoadingNewResults && (
            <RefreshCw className="w-3 h-3 md:w-3.5 md:h-3.5 animate-spin text-primary" />
          )}
          <span className="hidden sm:inline">{vehiclesWithCoords.length} {vehiclesWithCoords.length === 1 ? 'vehicle' : 'vehicles'} in view</span>
          <span className="sm:hidden">{vehiclesWithCoords.length} vehicles</span>
        </div>
      </Card>

      {/* Loading overlay until map is ready OR while waiting for initial vehicle data */}
      {(!mapReady || isLoadingNewResults) && vehiclesWithCoords.length === 0 && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-muted/80 rounded-md md:rounded-lg">
          <div className="w-10 h-10 border-3 border-primary/30 border-t-primary rounded-full animate-spin mb-3" />
          <p className="text-sm text-muted-foreground">Loading map...</p>
        </div>
      )}

      <MapContainer
        center={defaultCenter}
        zoom={4}
        className="w-full h-full rounded-md md:rounded-lg border border-border shadow-sm"
        data-testid="vehicle-map"
        scrollWheelZoom={true}
        touchZoom={true}
        dragging={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <InitialBoundsReporter onBoundsChange={onMapBoundsChange} />
        <FitBounds vehicles={vehiclesWithCoords} shouldFit={!hasFitBounds} />
        <MapEventHandler onBoundsChange={onMapBoundsChange} />

        <MarkerClusterGroup
          chunkedLoading
          iconCreateFunction={createClusterCustomIcon}
          maxClusterRadius={clusterRadius}
          spiderfyOnMaxZoom={true}
          showCoverageOnHover={false}
          zoomToBoundsOnClick={true}
        >
          {vehiclesWithCoords.map((vehicle) => {
            const lat = parseFloat(vehicle.dealerLatitude!);
            const lng = parseFloat(vehicle.dealerLongitude!);

            return (
              <Marker
                key={vehicle.id}
                position={[lat, lng]}
              >
                <Popup 
                  maxWidth={window.innerWidth < 640 ? 280 : 350} 
                  minWidth={window.innerWidth < 640 ? 260 : 300}
                  closeButton={true}
                  className="vehicle-popup"
                >
                  <div className="p-1 md:p-2">
                    <h3 className="font-semibold text-sm md:text-base mb-2 leading-tight" data-testid="map-popup-title">
                      {vehicle.year} {vehicle.make} {vehicle.model}
                    </h3>

                    {vehicle.imageUrls && vehicle.imageUrls.length > 0 && (
                      <div className="w-full h-28 md:h-32 rounded-md overflow-hidden mb-2">
                        <SmartImage
                          originalUrl={getBestFrontExteriorImage(vehicle.imageUrls)}
                          preset="thumb"
                          alt={cleanVehicleTitle(vehicle.title)}
                          className="w-full h-full"
                          vehicleId={vehicle.id}
                        />
                      </div>
                    )}

                    <div className="space-y-1 text-xs md:text-sm mb-3">
                      {(vehicle.advertisedPrice || vehicle.retailPrice) && (
                        <div className="flex items-center gap-1.5 md:gap-2 text-primary font-semibold text-sm md:text-base">
                          <DollarSign className="w-3.5 h-3.5 md:w-4 md:h-4" />
                          {formatPrice(vehicle.advertisedPrice || vehicle.retailPrice)}
                        </div>
                      )}

                      {vehicle.dealerName && (
                        <div className="flex items-start gap-1.5 md:gap-2 text-muted-foreground">
                          <MapPin className="w-3 h-3 md:w-3.5 md:h-3.5 flex-shrink-0 mt-0.5" />
                          <span className="text-xs leading-tight break-words">{vehicle.dealerName}</span>
                        </div>
                      )}

                      {vehicle.city && vehicle.state && (
                        <div className="text-muted-foreground text-xs ml-4 md:ml-5">
                          {vehicle.city}, {vehicle.state}
                        </div>
                      )}

                      {vehicle.distanceMiles !== undefined && (
                        <div className="flex items-center gap-1.5 md:gap-2 text-muted-foreground">
                          <Navigation className="w-3 h-3 md:w-3.5 md:h-3.5" />
                          <span className="text-xs">{Math.round(vehicle.distanceMiles)} mi away</span>
                        </div>
                      )}
                    </div>

                    <Button
                      className="w-full text-xs md:text-sm h-8 md:h-9"
                      size="sm"
                      onClick={() => handleViewDetails(vehicle.id, vehicle.vertical)}
                      data-testid="button-view-details"
                    >
                      View Details
                    </Button>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MarkerClusterGroup>
      </MapContainer>
    </div>
  );
}
