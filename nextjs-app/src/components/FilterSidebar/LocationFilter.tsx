import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { MapPin, Loader2 } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useZipcode } from "@/hooks/use-zipcode";
import type { LocationFilterProps } from "./types";

export function LocationFilter({ filters, setFilters }: LocationFilterProps) {
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const { toast } = useToast();
  const { saveZipcode } = useZipcode();
  const zipcodeTimerRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    return () => {
      if (zipcodeTimerRef.current) {
        clearTimeout(zipcodeTimerRef.current);
      }
    };
  }, []);

  const handleUseCurrentLocation = async () => {
    if (!navigator.geolocation) {
      toast({
        title: "Geolocation not supported",
        description: "Your browser doesn't support geolocation.",
        variant: "destructive",
      });
      return;
    }

    setIsLoadingLocation(true);

    const timeoutId = setTimeout(() => {
      setIsLoadingLocation(false);
      toast({
        title: "Location request timed out",
        description: "Please enter your zip code manually.",
        variant: "destructive",
      });
    }, 10000);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        clearTimeout(timeoutId);
        try {
          const { latitude, longitude } = position.coords;
          
          const response = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
          );
          
          if (!response.ok) throw new Error('Failed to get location data');
          
          const data = await response.json();
          const zipcode = data.postcode || data.postalCode;
          
          if (zipcode) {
            setFilters({ ...filters, zipcode: zipcode.toString() });
            await saveZipcode(zipcode.toString());
            localStorage.setItem('userZipCode', zipcode.toString());
            toast({
              title: "Location detected",
              description: `Zip code set to ${zipcode}`,
            });
          } else {
            toast({
              title: "Could not find zip code",
              description: "Please enter your zip code manually.",
              variant: "destructive",
            });
          }
        } catch (error) {
          toast({
            title: "Error getting location",
            description: "Please enter your zip code manually.",
            variant: "destructive",
          });
        } finally {
          setIsLoadingLocation(false);
        }
      },
      (error) => {
        clearTimeout(timeoutId);
        setIsLoadingLocation(false);
        let message = "Your zip code has been set from your IP address.";
        if (error.code === 1) {
          message = "Browser location blocked. Your zip code is already set from your IP address.";
        } else if (error.code === 2) {
          message = "GPS unavailable. Your zip code is already set from your IP address.";
        } else if (error.code === 3) {
          message = "GPS request timed out. Your zip code is already set from your IP address.";
        }
        // Only show warning if there's no zipcode already set
        if (!filters.zipcode) {
          toast({
            title: "GPS location unavailable",
            description: "Please enter your zip code manually.",
            variant: "destructive",
          });
        }
        // If zip is already set, don't show any toast - it's already working
      },
      {
        enableHighAccuracy: false,
        timeout: 8000,
        maximumAge: 300000
      }
    );
  };

  return (
    <AccordionItem value="location">
      <AccordionTrigger className="text-sm font-semibold" data-testid="accordion-location">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4" />
          Location
          {filters.zipcode && filters.distance !== 'nationwide' && (
            <span className="text-xs font-normal text-muted-foreground">
              ({filters.zipcode}, {filters.distance}mi)
            </span>
          )}
        </div>
      </AccordionTrigger>
      <AccordionContent>
        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <Label htmlFor="zipcode" className="text-sm">Zip Code</Label>
            <div className="flex gap-2">
              <Input
                id="zipcode"
                type="text"
                placeholder="Enter zip code"
                value={filters.zipcode}
                onChange={(e) => {
                  const value = e.target.value;
                  setFilters({ ...filters, zipcode: value });
                  
                  if (zipcodeTimerRef.current) {
                    clearTimeout(zipcodeTimerRef.current);
                  }
                  
                  if (value && /^\d{5}$/.test(value)) {
                    zipcodeTimerRef.current = setTimeout(async () => {
                      await saveZipcode(value);
                      localStorage.setItem('userZipCode', value);
                    }, 500);
                  }
                }}
                className="flex-1"
                data-testid="input-zipcode"
              />
              <Button
                variant="outline"
                size="icon"
                onClick={handleUseCurrentLocation}
                disabled={isLoadingLocation}
                title="Use current location"
                data-testid="button-use-location"
              >
                {isLoadingLocation ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <MapPin className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="distance" className="text-sm">Distance</Label>
            <Select 
              value={filters.distance} 
              onValueChange={async (value) => {
                setFilters({ ...filters, distance: value });
                
                try {
                  await fetch('/api/user/profile', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ preferredSearchDistance: value })
                  });
                } catch {
                  // Silently ignore preference save errors
                }
              }}
            >
              <SelectTrigger id="distance" data-testid="select-distance" className="h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="nationwide">Nationwide</SelectItem>
                <SelectItem value="25">Within 25 miles</SelectItem>
                <SelectItem value="50">Within 50 miles</SelectItem>
                <SelectItem value="100">Within 100 miles</SelectItem>
                <SelectItem value="200">Within 200 miles</SelectItem>
                <SelectItem value="300">Within 300 miles</SelectItem>
                <SelectItem value="500">Within 500 miles</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}
