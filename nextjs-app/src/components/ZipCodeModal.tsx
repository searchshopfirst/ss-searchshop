import { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MapPin, Loader2, Navigation } from "lucide-react";
import { useZipcode } from "@/hooks/use-zipcode";
import { useLocation } from "@/contexts/location-context";

interface ZipCodeModalProps {
  onZipCodeSet: (zipCode: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export default function ZipCodeModal({ onZipCodeSet, open: controlledOpen, onOpenChange }: ZipCodeModalProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [zipCode, setZipCode] = useState("");
  const [error, setError] = useState("");
  const [hasInitialized, setHasInitialized] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const { savedZipcode, isLoading, saveZipcode } = useZipcode();
  const { updateLocation } = useLocation();
  
  const onZipCodeSetRef = useRef(onZipCodeSet);
  onZipCodeSetRef.current = onZipCodeSet;

  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = onOpenChange || setInternalOpen;

  useEffect(() => {
    if (isLoading || hasInitialized) return;
    
    const effectiveZipcode = savedZipcode || localStorage.getItem("userZipCode");
    
    if (!effectiveZipcode && controlledOpen === undefined) {
      setInternalOpen(true);
    } else if (effectiveZipcode) {
      onZipCodeSetRef.current(effectiveZipcode);
    }
    
    setHasInitialized(true);
  }, [savedZipcode, isLoading, controlledOpen, hasInitialized]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!/^\d{5}$/.test(zipCode)) {
      setError("Please enter a valid 5-digit zip code");
      return;
    }

    try {
      await saveZipcode(zipCode);
      
      // Fetch city/state and update context directly
      try {
        const response = await fetch(`https://api.zippopotam.us/us/${zipCode}`);
        if (response.ok) {
          const data = await response.json();
          if (data.places && data.places[0]) {
            updateLocation({
              city: data.places[0]['place name'],
              regionCode: data.places[0]['state abbreviation'],
              state: data.places[0]['state'],
              postal: zipCode,
            });
          }
        }
      } catch (e) {
        console.error("Zip code lookup failed:", e);
      }
      
      onZipCodeSet(zipCode);
      setOpen(false);
    } catch (err) {
      setError("Failed to save zip code. Please try again.");
    }
  };

  const handleUseCurrentLocation = async () => {
    setIsLocating(true);
    setError("");
    
    try {
      const ipResponse = await fetch("/api/location/detect");
      if (ipResponse.ok) {
        const ipData = await ipResponse.json();
        if (ipData.postal && /^\d{5}$/.test(ipData.postal)) {
          setZipCode(ipData.postal);
          await saveZipcode(ipData.postal);
          
          // Update context directly with the IP data
          if (ipData.city && (ipData.regionCode || ipData.state)) {
            updateLocation({
              city: ipData.city,
              regionCode: ipData.regionCode || ipData.state?.substring(0, 2),
              state: ipData.state,
              postal: ipData.postal,
            });
          }
          
          onZipCodeSet(ipData.postal);
          setOpen(false);
          setIsLocating(false);
          return;
        }
      }
    } catch (err) {
      console.error("IP location detection failed:", err);
    }
    
    if (!("geolocation" in navigator)) {
      setIsLocating(false);
      setError("Could not detect location. Please enter your zip code manually.");
      return;
    }
    
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const response = await fetch(
            `/api/geocode/reverse?lat=${latitude}&lng=${longitude}`
          );
          const data = await response.json();
          
          if (data.zipCode) {
            setZipCode(data.zipCode);
            await saveZipcode(data.zipCode);
            
            // Update context directly with the geocoded data
            if (data.city && (data.state || data.stateCode)) {
              updateLocation({
                city: data.city,
                regionCode: data.stateCode,
                state: data.state,
                postal: data.zipCode,
              });
            }
            
            onZipCodeSet(data.zipCode);
            setOpen(false);
          } else {
            setError("Could not determine your zip code. Please enter manually.");
          }
        } catch (err) {
          setError("Failed to get location. Please enter manually.");
        } finally {
          setIsLocating(false);
        }
      },
      (err) => {
        setIsLocating(false);
        if (err.code === 1) {
          setError("Location access denied. Please enter your zip code manually.");
        } else if (err.code === 2) {
          setError("Location unavailable. Please enter your zip code manually.");
        } else {
          setError("Location request timed out. Please enter your zip code manually.");
        }
      },
      { timeout: 5000, enableHighAccuracy: false }
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent 
        className="w-[calc(100%-2rem)] max-w-sm mx-auto rounded-xl p-6 gap-0 animate-in fade-in-0 zoom-in-95 duration-200"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader className="pb-4 text-center">
          <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-3">
            <MapPin className="w-6 h-6 text-primary" />
          </div>
          <DialogTitle className="text-xl font-semibold">
            Set Your Location
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            We'll show you vehicles near you and calculate distances.
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Input
              id="zipCode"
              type="text"
              inputMode="numeric"
              placeholder="Enter 5-digit zip code"
              value={zipCode}
              onChange={(e) => {
                setZipCode(e.target.value.replace(/\D/g, "").slice(0, 5));
                setError("");
              }}
              maxLength={5}
              className="h-12 text-center text-lg tracking-widest font-medium"
              data-testid="input-zipcode"
              autoComplete="postal-code"
            />
            {error && <p className="text-xs text-destructive text-center">{error}</p>}
          </div>

          <div className="flex flex-col gap-2">
            <Button 
              type="submit" 
              className="w-full h-11" 
              data-testid="button-submit-zipcode"
              disabled={zipCode.length < 5}
            >
              Continue
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full text-muted-foreground"
              onClick={handleUseCurrentLocation}
              disabled={isLocating}
              data-testid="button-use-location"
            >
              {isLocating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Detecting...
                </>
              ) : (
                <>
                  <Navigation className="w-4 h-4 mr-2" />
                  Use Current Location
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
