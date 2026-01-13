"use client";

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Phone, Mail, MapPin, Star, Loader2 } from 'lucide-react';
import { Button } from './ui/button';
import Link from 'next/link';
import { createRoot } from 'react-dom/client';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

interface Dealer {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  phone: string;
  email: string;
  rating: number | null;
  latitude: number | null;
  longitude: number | null;
  distance?: number;
  status: string;
  logoUrl: string | null;
  mainPhone: string | null;
  mainEmail: string | null;
  maskMainPhone: boolean;
  maskMainEmail: boolean;
}

export interface DealerMapClientProps {
  dealers: Dealer[];
  centerLat: number;
  centerLng: number;
  radiusMiles: number | null;
  selectedDealerId?: string | null;
  onDealerSelect?: (dealerId: string) => void;
  className?: string;
}

function getZoomLevel(radiusMiles: number | null): number {
  if (radiusMiles === null) return 4;
  if (radiusMiles <= 50) return 9;
  if (radiusMiles <= 100) return 8;
  if (radiusMiles <= 200) return 7;
  if (radiusMiles <= 500) return 6;
  if (radiusMiles <= 1000) return 5;
  return 4;
}

export default function DealerMapClient({ 
  dealers, 
  centerLat, 
  centerLng, 
  radiusMiles, 
  selectedDealerId, 
  onDealerSelect, 
  className 
}: DealerMapClientProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.Marker[]>([]);
  const circleRef = useRef<L.Circle | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const [isMapReady, setIsMapReady] = useState(false);
  const initAttemptRef = useRef(0);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const intersectionObserverRef = useRef<IntersectionObserver | null>(null);

  const validDealers = dealers.filter(d => d.latitude != null && d.longitude != null);

  const userIcon = L.icon({
    iconUrl: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMiIgaGVpZ2h0PSIzMiIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiMzYjgyZjYiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48Y2lyY2xlIGN4PSIxMiIgY3k9IjEyIiByPSIxMCIvPjxwYXRoIGQ9Ik0xMiA4djgiLz48cGF0aCBkPSJNOCAxMmg4Ii8+PC9zdmc+',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });

  const dealerIcon = L.icon({
    iconUrl: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMiIgaGVpZ2h0PSIzMiIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSIjZWY0NDQ0IiBzdHJva2U9IiNmZmZmZmYiIHN0cm9rZS13aWR0aD0iMS41Ij48cGF0aCBkPSJNMjEgMTBjMCA3LTkgMTMtOSAxM3MtOS02LTktMTNhOSA5IDAgMCAxIDE4IDB6Ii8+PGNpcmNsZSBjeD0iMTIiIGN5PSIxMCIgcj0iMyIgZmlsbD0iI2ZmZmZmZiIvPjwvc3ZnPg==',
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });

  const selectedDealerIcon = L.icon({
    iconUrl: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSIjMjU2M2ViIiBzdHJva2U9IiNmZmZmZmYiIHN0cm9rZS13aWR0aD0iMiI+PHBhdGggZD0iTTIxIDEwYzAgNy05IDEzLTkgMTNzLTktNi05LTEzYTkgOSAwIDAgMSAxOCAweiIvPjxjaXJjbGUgY3g9IjEyIiBjeT0iMTAiIHI9IjMiIGZpbGw9IiNmZmZmZmYiLz48L3N2Zz4=',
    iconSize: [40, 40],
    iconAnchor: [20, 40],
    popupAnchor: [0, -40],
  });

  // Initialize map with retry logic - doesn't wait for visibility state
  useEffect(() => {
    if (!containerRef.current) return;
    
    // Clean up any existing map first
    if (mapRef.current) {
      return;
    }

    const tryInitMap = () => {
      if (!containerRef.current || mapRef.current) return;
      
      const rect = containerRef.current.getBoundingClientRect();
      
      // If container has no dimensions yet, retry (up to 20 attempts over 2 seconds)
      if (rect.width < 50 || rect.height < 50) {
        initAttemptRef.current++;
        if (initAttemptRef.current < 20) {
          setTimeout(tryInitMap, 100);
        }
        return;
      }

      try {
        const map = L.map(containerRef.current, {
          center: [centerLat, centerLng],
          zoom: getZoomLevel(radiusMiles),
          scrollWheelZoom: true,
          attributionControl: false,
        });

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: ''
        }).addTo(map);

        mapRef.current = map;
        
        // Aggressive invalidateSize calls to ensure proper rendering
        const invalidate = () => {
          if (mapRef.current) {
            mapRef.current.invalidateSize({ animate: false, pan: false });
          }
        };
        
        setTimeout(() => { invalidate(); setIsMapReady(true); }, 50);
        setTimeout(invalidate, 150);
        setTimeout(invalidate, 300);
        setTimeout(invalidate, 600);
        setTimeout(invalidate, 1000);
      } catch (e) {
        // Map initialization failed - will retry
        initAttemptRef.current++;
        if (initAttemptRef.current < 20) {
          setTimeout(tryInitMap, 100);
        }
      }
    };

    // Start initialization immediately
    tryInitMap();
    
    // Set up resize observer to handle container size changes
    resizeObserverRef.current = new ResizeObserver(() => {
      if (mapRef.current) {
        mapRef.current.invalidateSize({ animate: false, pan: false });
      }
    });
    resizeObserverRef.current.observe(containerRef.current);
    
    // Set up intersection observer to trigger invalidateSize when container becomes visible
    intersectionObserverRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && mapRef.current) {
            setTimeout(() => mapRef.current?.invalidateSize({ animate: false, pan: false }), 50);
            setTimeout(() => mapRef.current?.invalidateSize({ animate: false, pan: false }), 200);
          }
        });
      },
      { threshold: [0, 0.1] }
    );
    intersectionObserverRef.current.observe(containerRef.current);

    return () => {
      resizeObserverRef.current?.disconnect();
      intersectionObserverRef.current?.disconnect();
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    map.setView([centerLat, centerLng], getZoomLevel(radiusMiles));

    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
    }
    userMarkerRef.current = L.marker([centerLat, centerLng], { icon: userIcon })
      .addTo(map)
      .bindPopup('<div class="text-sm font-semibold">Your Location</div>');

    if (circleRef.current) {
      circleRef.current.remove();
    }
    if (radiusMiles) {
      circleRef.current = L.circle([centerLat, centerLng], {
        radius: radiusMiles * 1609.34,
        color: '#3b82f6',
        fillColor: '#3b82f6',
        fillOpacity: 0.1,
        weight: 2,
      }).addTo(map);
    }
  }, [centerLat, centerLng, radiusMiles]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    validDealers.forEach((dealer) => {
      const icon = selectedDealerId === dealer.id ? selectedDealerIcon : dealerIcon;
      const marker = L.marker([dealer.latitude!, dealer.longitude!], { icon })
        .addTo(map);

      const popupContent = `
        <div class="space-y-2 p-1" data-testid="map-popup-${dealer.id}">
          ${dealer.logoUrl ? `<img src="${dealer.logoUrl}" alt="${dealer.name}" class="w-full h-16 object-contain mb-2" />` : ''}
          <div>
            <h3 class="font-bold text-base mb-1">${dealer.name}</h3>
            ${dealer.rating != null && Number(dealer.rating) > 0 ? `
              <div class="flex items-center gap-1 mb-2">
                <span class="text-yellow-500">★</span>
                <span class="text-sm font-semibold">${Number(dealer.rating).toFixed(1)}</span>
              </div>
            ` : ''}
          </div>
          <div class="space-y-1 text-sm">
            <div class="text-gray-600">
              ${dealer.address}<br/>
              ${dealer.city}, ${dealer.state} ${dealer.zipCode}
            </div>
            ${dealer.distance != null ? `
              <div class="text-blue-600 font-medium">${Number(dealer.distance).toFixed(1)} miles away</div>
            ` : ''}
            ${dealer.mainPhone && !dealer.maskMainPhone ? `
              <div><a href="tel:${dealer.mainPhone}" class="text-blue-600 hover:underline">${dealer.mainPhone}</a></div>
            ` : ''}
          </div>
          <a href="/dealers/${dealer.id}" class="block mt-2 px-3 py-1.5 bg-blue-600 text-white text-center rounded text-sm hover:bg-blue-700">View Details</a>
        </div>
      `;

      marker.bindPopup(popupContent, { maxWidth: 300 });
      marker.on('click', () => {
        marker.openPopup();
        onDealerSelect?.(dealer.id);
      });
      markersRef.current.push(marker);
    });
  }, [dealers, selectedDealerId, onDealerSelect]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedDealerId) return;

    const dealer = validDealers.find(d => d.id === selectedDealerId);
    if (dealer?.latitude && dealer?.longitude) {
      map.flyTo([dealer.latitude, dealer.longitude], 12, { duration: 0.5 });
    }
  }, [selectedDealerId]);

  return (
    <div className="relative w-full" style={{ height: '100%', minHeight: '500px' }}>
      {/* Loading overlay - shown until map is ready */}
      {!isMapReady && (
        <div className="absolute inset-0 bg-muted rounded-lg flex items-center justify-center z-10">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <p className="text-muted-foreground text-sm">Loading map...</p>
          </div>
        </div>
      )}
      {/* No dealers overlay - shown when map is ready but no dealers have valid coordinates */}
      {isMapReady && validDealers.length === 0 && (
        <div className="absolute inset-0 bg-muted/80 rounded-lg flex items-center justify-center z-10 pointer-events-none">
          <div className="bg-card px-4 py-3 rounded-lg shadow-sm">
            <p className="text-muted-foreground text-sm">No dealers found with valid locations in this area</p>
          </div>
        </div>
      )}
      <div 
        ref={containerRef}
        className="w-full h-full"
        style={{ minHeight: '500px' }}
      />
    </div>
  );
}
