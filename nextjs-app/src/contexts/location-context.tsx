"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export interface LocationState {
  city: string | null;
  state: string | null;
  regionCode: string | null;
  postal: string | null;
}

interface LocationContextType {
  location: LocationState;
  updateLocation: (newLocation: LocationState) => void;
  displayText: string;
}

const LocationContext = createContext<LocationContextType | undefined>(undefined);

export function LocationProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState<LocationState>({
    city: null,
    state: null,
    regionCode: null,
    postal: null,
  });

  useEffect(() => {
    const initLocation = async () => {
      const savedZip = localStorage.getItem("userZipCode");
      
      if (savedZip) {
        try {
          const response = await fetch(`https://api.zippopotam.us/us/${savedZip}`);
          if (response.ok) {
            const data = await response.json();
            if (data.places && data.places[0]) {
              setLocation({
                city: data.places[0]["place name"],
                state: data.places[0]["state"],
                regionCode: data.places[0]["state abbreviation"],
                postal: savedZip,
              });
              return;
            }
          }
        } catch (e) {
          console.error("Failed to lookup saved zip:", e);
        }
      }

      try {
        const response = await fetch("/api/location/detect");
        if (response.ok) {
          const data = await response.json();
          if (data.city && (data.regionCode || data.state)) {
            setLocation({
              city: data.city,
              state: data.state,
              regionCode: data.regionCode,
              postal: data.postal,
            });
          }
        }
      } catch (e) {
        console.error("Failed to detect location:", e);
      }
    };

    initLocation();
  }, []);

  const updateLocation = (newLocation: LocationState) => {
    setLocation(newLocation);
    if (newLocation.postal) {
      localStorage.setItem("userZipCode", newLocation.postal);
    }
  };

  const displayText = location.city && (location.regionCode || location.state)
    ? `${location.city}, ${location.regionCode || location.state}`
    : location.postal || "Set location";

  return (
    <LocationContext.Provider value={{ location, updateLocation, displayText }}>
      {children}
    </LocationContext.Provider>
  );
}

export function useLocation() {
  const context = useContext(LocationContext);
  if (context === undefined) {
    throw new Error("useLocation must be used within a LocationProvider");
  }
  return context;
}
