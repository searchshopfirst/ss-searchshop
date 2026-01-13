"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { getOptimizedImageUrl } from "@/lib/imageUtils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Heart, MapPin } from "lucide-react";
import Link from "next/link";
import { getLocalSavedVehicles, removeVehicleLocally } from "@/components/vehicles/save-vehicle-button";
import { AdZone } from "@/components/AdZone";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";

interface SavedVehicle {
  id: string;
  savedId?: string;
  year: number;
  make: string;
  model: string;
  price: number;
  mileage: number | null;
  imageUrls: string[];
  imageUrl: string;
  city: string | null;
  state: string | null;
  condition: string | null;
  vertical: string;
  dealerId: string | null;
  dealerName: string | null;
  type: string | null;
  savedAt?: string;
  status: string;
}

function SavedVehiclesSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((i) => (
        <Card key={i} className="overflow-hidden">
          <Skeleton className="aspect-[5/3] w-full" />
          <CardContent className="p-4 space-y-2">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-2/3" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function SavedVehiclesPage() {
  const { toast } = useToast();
  const [removingIds, setRemovingIds] = useState<Set<string>>(new Set());
  const [localSavedIds, setLocalSavedIds] = useState<string[]>([]);

  useEffect(() => {
    setLocalSavedIds(getLocalSavedVehicles());
    const handleChange = () => setLocalSavedIds(getLocalSavedVehicles());
    window.addEventListener("savedVehiclesChanged", handleChange);
    return () => window.removeEventListener("savedVehiclesChanged", handleChange);
  }, []);

  const { data: authData, isLoading: authLoading } = useQuery<{ user: { id: string } | null }>({
    queryKey: ["/api/auth/me"],
  });

  const { data: savedVehicles, isLoading } = useQuery<SavedVehicle[]>({
    queryKey: ["/api/account/saved-vehicles"],
    enabled: !!authData?.user,
  });

  const { data: localVehicles, isLoading: localLoading } = useQuery<SavedVehicle[]>({
    queryKey: ["local-saved-vehicles", localSavedIds],
    queryFn: async () => {
      if (localSavedIds.length === 0) return [];
      const res = await fetch(`/api/vehicles/by-ids?ids=${localSavedIds.join(",")}`);
      if (!res.ok) return [];
      const data = await res.json();
      return data.vehicles || [];
    },
    enabled: !authData?.user && localSavedIds.length > 0,
  });

  const removeMutation = useMutation({
    mutationFn: async (vehicleId: string) => {
      return await apiRequest("DELETE", `/api/account/saved-vehicles?vehicleId=${vehicleId}`, {});
    },
    onMutate: async (vehicleId: string) => {
      setRemovingIds(prev => new Set(prev).add(vehicleId));
      await queryClient.cancelQueries({ queryKey: ["/api/account/saved-vehicles"] });
      const previousVehicles = queryClient.getQueryData<SavedVehicle[]>(["/api/account/saved-vehicles"]);
      queryClient.setQueryData<SavedVehicle[]>(
        ["/api/account/saved-vehicles"],
        (old) => old?.filter((v) => v.id !== vehicleId) ?? []
      );
      return { previousVehicles };
    },
    onError: (_err, vehicleId, context) => {
      setRemovingIds(prev => {
        const next = new Set(prev);
        next.delete(vehicleId);
        return next;
      });
      if (context?.previousVehicles) {
        queryClient.setQueryData(["/api/account/saved-vehicles"], context.previousVehicles);
      }
      toast({
        title: "Error",
        description: "Failed to remove vehicle. Please try again.",
        variant: "destructive",
      });
    },
    onSuccess: (_data, vehicleId) => {
      setRemovingIds(prev => {
        const next = new Set(prev);
        next.delete(vehicleId);
        return next;
      });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/account/saved-vehicles"] });
    },
  });

  const handleRemove = (vehicleId: string) => {
    if (removingIds.has(vehicleId)) return;
    
    // Check if this vehicle is stored locally (guest mode)
    const isLocalVehicle = localSavedIds.includes(vehicleId);
    
    // If user is authenticated and vehicle is in database, use API
    // Otherwise use local storage removal
    if (authData?.user && !isLocalVehicle) {
      removeMutation.mutate(vehicleId);
    } else if (isLocalVehicle) {
      setRemovingIds(prev => new Set(prev).add(vehicleId));
      removeVehicleLocally(vehicleId);
      const updatedIds = getLocalSavedVehicles();
      setLocalSavedIds(updatedIds);
      queryClient.invalidateQueries({ queryKey: ["local-saved-vehicles"] });
      setRemovingIds(prev => {
        const next = new Set(prev);
        next.delete(vehicleId);
        return next;
      });
      toast({
        title: "Removed from saved",
        description: "Vehicle removed from your saved list",
      });
    } else {
      // Fallback: try API removal for authenticated users
      removeMutation.mutate(vehicleId);
    }
  };

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(price);
  };

  const getVerticalPath = (vertical: string) => {
    const paths: Record<string, string> = {
      rv: "rv",
      boat: "boat",
      cycle: "cycle",
      atv: "atv",
      auto: "auto",
      snowmobile: "snowmobile",
    };
    return paths[vertical] || "rv";
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background pt-16">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center gap-3 mb-6">
            <Skeleton className="h-10 w-10 rounded-lg" />
            <div>
              <Skeleton className="h-6 w-40 mb-1" />
              <Skeleton className="h-4 w-24" />
            </div>
          </div>
          <SavedVehiclesSkeleton />
        </div>
      </div>
    );
  }

  const isGuest = !authData?.user;
  const displayVehicles = isGuest ? (localVehicles || []) : (savedVehicles || []);
  const displayLoading = isGuest ? localLoading : isLoading;
  const vehicleCount = displayVehicles.length;

  return (
    <div className="min-h-screen bg-background pt-16">
      <div className="w-full flex justify-center py-4 px-4" style={{ backgroundColor: '#3481BD' }}>
        <AdZone zoneKey="saved-top-banner" className="w-full max-w-7xl" />
      </div>

      <div className="container mx-auto px-4 py-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-red-500/10 rounded-lg">
            <Heart className="h-6 w-6 text-red-500 fill-red-500" />
          </div>
          <div>
            <h1 className="text-2xl font-bold" data-testid="text-saved-vehicles-title">
              Saved Vehicles
            </h1>
            <p className="text-muted-foreground">
              {vehicleCount} vehicle{vehicleCount !== 1 ? "s" : ""} saved
              {isGuest && vehicleCount > 0 && " (on this device)"}
            </p>
          </div>
        </div>

        {isGuest && vehicleCount > 0 && (
          <div className="mb-6 p-4 bg-muted rounded-lg flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              Sign in to sync your saved vehicles across devices
            </p>
            <Button asChild size="sm">
              <Link href="/auth/signin">Sign In</Link>
            </Button>
          </div>
        )}

        {displayLoading ? (
          <SavedVehiclesSkeleton />
        ) : displayVehicles.length === 0 ? (
          <div className="text-center py-12">
            <Heart className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold mb-2">No saved vehicles yet</h2>
            <p className="text-muted-foreground mb-6">
              Browse vehicles and tap the heart icon to save them here.
            </p>
            <Button asChild>
              <Link href="/">Browse Vehicles</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {displayVehicles.map((vehicle) => (
              <Card 
                key={vehicle.id} 
                className="group"
                data-testid={`card-saved-vehicle-${vehicle.id}`}
              >
                <div className="relative aspect-[5/3] bg-muted rounded-t-lg overflow-hidden">
                  <Link href={`/${getVerticalPath(vehicle.vertical)}/vehicle/${vehicle.id}`}>
                    <img
                      src={getOptimizedImageUrl(vehicle.imageUrls?.[0] || vehicle.imageUrl, "card") || '/placeholder-vehicle.svg'}
                      alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        if (target.src !== '/placeholder-vehicle.svg' && !target.src.endsWith('/placeholder-vehicle.svg')) {
                          target.src = '/placeholder-vehicle.svg';
                        }
                      }}
                    />
                  </Link>
                  <button
                    className="absolute top-3 right-3 z-20 bg-white dark:bg-gray-800 rounded-full p-2.5 shadow-md transition-transform hover:scale-105 active:scale-95"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleRemove(vehicle.id);
                    }}
                    disabled={removingIds.has(vehicle.id)}
                    aria-label="Remove from saved"
                    data-testid={`button-remove-saved-${vehicle.id}`}
                  >
                    <Heart className={`w-5 h-5 ${removingIds.has(vehicle.id) ? 'text-gray-400' : 'text-red-500 fill-red-500'}`} />
                  </button>
                  {vehicle.status === "sold" && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10">
                      <span className="text-white font-bold text-lg">SOLD</span>
                    </div>
                  )}
                </div>
                <CardContent className="p-4">
                  <Link href={`/${getVerticalPath(vehicle.vertical)}/vehicle/${vehicle.id}`}>
                    <h3 className="font-semibold text-sm line-clamp-1 hover:underline">
                      {vehicle.year} {vehicle.make} {vehicle.model}
                    </h3>
                  </Link>
                  <p className="text-lg font-bold text-primary mt-1">
                    {formatPrice(vehicle.price)}
                  </p>
                  {(vehicle.city || vehicle.state) && (
                    <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                      <MapPin className="w-3 h-3" />
                      {[vehicle.city, vehicle.state].filter(Boolean).join(", ")}
                    </p>
                  )}
                  {vehicle.dealerName && (
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                      {vehicle.dealerName}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
      <Footer />
      <BackToTop />
    </div>
  );
}
