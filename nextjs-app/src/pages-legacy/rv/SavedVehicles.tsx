import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useUser } from "@/hooks/use-user";
import { useVertical } from "@/hooks/useVertical";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Heart, Eye, Trash2, LogIn } from "lucide-react";
import VehicleCard from "@/components/VehicleCard";
import Footer from "@/components/Footer";
import { Link } from "wouter";

// Helper to get saved vehicles from localStorage
const getSavedVehiclesFromStorage = (): string[] => {
  const stored = localStorage.getItem('savedVehicles');
  return stored ? JSON.parse(stored) : [];
};

// Helper to get recently viewed from localStorage
const getRecentlyViewedFromStorage = (): Array<{ vehicleId: string; viewedAt: string }> => {
  const stored = localStorage.getItem('recentlyViewed');
  return stored ? JSON.parse(stored) : [];
};

// Helper to clear saved vehicles from localStorage
const clearSavedVehicles = () => {
  localStorage.removeItem('savedVehicles');
};

export default function SavedVehicles() {
  const { user } = useUser();
  const { vertical } = useVertical();
  const [anonymousSavedIds, setAnonymousSavedIds] = useState<string[]>([]);
  const [anonymousViewedIds, setAnonymousViewedIds] = useState<string[]>([]);

  // Set body background for framed effect
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  // Load anonymous data on mount and when page becomes visible
  useEffect(() => {
    if (!user) {
      setAnonymousSavedIds(getSavedVehiclesFromStorage());
      const recentlyViewed = getRecentlyViewedFromStorage();
      setAnonymousViewedIds(recentlyViewed.map(v => v.vehicleId));
    }
  }, [user]);

  // Re-load data when page becomes visible (handles navigation from detail page)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && !user) {
        setAnonymousSavedIds(getSavedVehiclesFromStorage());
        const recentlyViewed = getRecentlyViewedFromStorage();
        setAnonymousViewedIds(recentlyViewed.map(v => v.vehicleId));
      }
    };

    const handleFocus = () => {
      if (!user) {
        setAnonymousSavedIds(getSavedVehiclesFromStorage());
        const recentlyViewed = getRecentlyViewedFromStorage();
        setAnonymousViewedIds(recentlyViewed.map(v => v.vehicleId));
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, [user]);

  // Fetch saved vehicles for logged-in users
  const { data: savedVehicles = [], isLoading: savedLoading } = useQuery<any[]>({
    queryKey: ["/api/account/saved-vehicles"],
    enabled: !!user,
  });

  // Fetch recently viewed for logged-in users
  const { data: recentlyViewed = [], isLoading: viewedLoading } = useQuery<any[]>({
    queryKey: ["/api/user-activity/recently-viewed"],
    enabled: !!user,
  });

  // Fetch vehicle details for anonymous saved vehicles
  const { data: anonymousSavedVehicles = [], isLoading: anonymousSavedLoading } = useQuery({
    queryKey: ['/api/vehicles/by-ids', anonymousSavedIds],
    enabled: !user && anonymousSavedIds.length > 0,
    queryFn: async () => {
      const response = await fetch(`/api/vehicles/by-ids?ids=${anonymousSavedIds.join(',')}`);
      if (!response.ok) throw new Error('Failed to fetch vehicles');
      const data = await response.json();
      return data.vehicles || [];
    },
  });

  // Fetch vehicle details for anonymous recently viewed
  const { data: anonymousViewedVehicles = [], isLoading: anonymousViewedLoading } = useQuery({
    queryKey: ['/api/vehicles/by-ids', anonymousViewedIds],
    enabled: !user && anonymousViewedIds.length > 0,
    queryFn: async () => {
      const response = await fetch(`/api/vehicles/by-ids?ids=${anonymousViewedIds.join(',')}`);
      if (!response.ok) throw new Error('Failed to fetch vehicles');
      const data = await response.json();
      return data.vehicles || [];
    },
  });

  const handleClearSaved = () => {
    if (confirm("Are you sure you want to clear all saved vehicles?")) {
      clearSavedVehicles();
      setAnonymousSavedIds([]);
    }
  };

  // Determine which data to show
  const displayedSavedVehicles = user ? savedVehicles : anonymousSavedVehicles;
  const displayedRecentlyViewed = user ? recentlyViewed : anonymousViewedVehicles;
  const isLoadingSaved = user ? savedLoading : anonymousSavedLoading;
  const isLoadingViewed = user ? viewedLoading : anonymousViewedLoading;

  return (
    <>
      <div className="container mx-auto px-4 pb-8 md:py-8 pt-20" style={{ maxWidth: '1800px' }}>
        {/* Page Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2" data-testid="text-saved-title">
            {user ? 'My Garage' : 'Your Saved Vehicles'}
          </h1>
          <p className="text-muted-foreground">
            {user 
              ? 'View your saved vehicles and browsing history'
              : 'Your saved vehicles and recent views are stored locally. Sign in to save them to your account.'
            }
          </p>
        </div>

        {/* Anonymous user notice */}
        {!user && (
          <Card className="mb-6 border-primary/20 bg-primary/5">
            <CardContent className="p-4 flex items-start gap-4">
              <LogIn className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <h3 className="font-semibold mb-1">Sign in to sync your saved vehicles</h3>
                <p className="text-sm text-muted-foreground mb-3">
                  Create an account to save your vehicles across all devices and get email alerts when prices drop.
                </p>
                <div className="flex gap-2">
                  <Button asChild size="sm">
                    <Link href="/login" data-testid="button-login">
                      Sign In
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/register" data-testid="button-register">
                      Create Account
                    </Link>
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="saved" className="w-full">
          <TabsList className="mb-6" data-testid="tabs-saved-vehicles">
            <TabsTrigger value="saved" data-testid="tab-saved">
              <Heart className="w-4 h-4 mr-2" />
              Saved Vehicles
              {displayedSavedVehicles.length > 0 && (
                <span className="ml-2 text-xs bg-primary/20 px-2 py-0.5 rounded-full">
                  {displayedSavedVehicles.length}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="recent" data-testid="tab-recent">
              <Eye className="w-4 h-4 mr-2" />
              Recently Viewed
              {displayedRecentlyViewed.length > 0 && (
                <span className="ml-2 text-xs bg-primary/20 px-2 py-0.5 rounded-full">
                  {displayedRecentlyViewed.length}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Saved Vehicles Tab */}
          <TabsContent value="saved">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold">
                {displayedSavedVehicles.length} Saved {displayedSavedVehicles.length === 1 ? 'Vehicle' : 'Vehicles'}
              </h2>
              {!user && displayedSavedVehicles.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleClearSaved}
                  data-testid="button-clear-saved"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Clear All
                </Button>
              )}
            </div>

            {isLoadingSaved ? (
              <div className="flex items-center justify-center h-64">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                  <p className="mt-4 text-muted-foreground">Loading saved vehicles...</p>
                </div>
              </div>
            ) : displayedSavedVehicles.length === 0 ? (
              <Card>
                <CardContent className="p-12 text-center">
                  <Heart className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-semibold mb-2">No saved vehicles yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Start saving vehicles you're interested in by clicking the bookmark icon on vehicle cards.
                  </p>
                  <Button asChild>
                    <Link href={`/${vertical}/search`} data-testid="button-browse-vehicles">
                      Browse Vehicles
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {displayedSavedVehicles.map((vehicle: any) => {
                  // API returns flat structure for logged-in users, nested for anonymous
                  const vehicleData = vehicle;
                  // Skip if vehicle data is missing (vehicle may have been deleted)
                  if (!vehicleData || !vehicleData.id) return null;
                  const price = vehicleData.advertisedPrice ?? vehicleData.price;
                  return (
                    <VehicleCard
                      key={vehicleData.id}
                      id={vehicleData.id}
                      title={vehicleData.title}
                      year={vehicleData.year}
                      make={vehicleData.make}
                      model={vehicleData.model}
                      advertisedPrice={price ? Number(price) : undefined}
                      mileage={vehicleData.mileage}
                      length={vehicleData.length}
                      type={vehicleData.type}
                      floorplan={vehicleData.floorplan}
                      location={`${vehicleData.city || ''}, ${vehicleData.state || ''}`}
                      dealer={vehicleData.dealerName || vehicleData.dealer || ''}
                      dealerId={vehicleData.dealerId}
                      imageUrl={vehicleData.imageUrls?.[0] || vehicleData.imageUrl || ''}
                      imageUrls={vehicleData.imageUrls}
                      city={vehicleData.city}
                      state={vehicleData.state}
                      condition={vehicleData.condition}
                      status={vehicleData.status}
                      createdAt={vehicleData.createdAt}
                      vertical={vehicleData.vertical || vertical}
                    />
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Recently Viewed Tab */}
          <TabsContent value="recent">
            <div className="mb-4">
              <h2 className="text-xl font-semibold">
                {displayedRecentlyViewed.length} Recently Viewed {displayedRecentlyViewed.length === 1 ? 'Vehicle' : 'Vehicles'}
              </h2>
            </div>

            {isLoadingViewed ? (
              <div className="flex items-center justify-center h-64">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                  <p className="mt-4 text-muted-foreground">Loading recently viewed...</p>
                </div>
              </div>
            ) : displayedRecentlyViewed.length === 0 ? (
              <Card>
                <CardContent className="p-12 text-center">
                  <Eye className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                  <h3 className="text-lg font-semibold mb-2">No recently viewed vehicles</h3>
                  <p className="text-muted-foreground mb-4">
                    Vehicles you view will appear here for easy access later.
                  </p>
                  <Button asChild>
                    <Link href={`/${vertical}/search`} data-testid="button-browse-vehicles-recent">
                      Browse Vehicles
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {displayedRecentlyViewed.map((item: any) => {
                  // API returns flat structure for logged-in users, nested for anonymous
                  const vehicleData = item;
                  // Skip if vehicle data is missing (vehicle may have been deleted)
                  if (!vehicleData || !vehicleData.id) return null;
                  const price = vehicleData.advertisedPrice ?? vehicleData.price;
                  return (
                    <VehicleCard
                      key={vehicleData.id}
                      id={vehicleData.id}
                      title={vehicleData.title}
                      year={vehicleData.year}
                      make={vehicleData.make}
                      model={vehicleData.model}
                      advertisedPrice={price ? Number(price) : undefined}
                      mileage={vehicleData.mileage}
                      length={vehicleData.length}
                      type={vehicleData.type}
                      floorplan={vehicleData.floorplan}
                      location={`${vehicleData.city || ''}, ${vehicleData.state || ''}`}
                      dealer={vehicleData.dealerName || vehicleData.dealer || ''}
                      dealerId={vehicleData.dealerId}
                      imageUrl={vehicleData.imageUrls?.[0] || vehicleData.imageUrl || ''}
                      imageUrls={vehicleData.imageUrls}
                      city={vehicleData.city}
                      state={vehicleData.state}
                      condition={vehicleData.condition}
                      status={vehicleData.status}
                      createdAt={vehicleData.createdAt}
                      vertical={vehicleData.vertical || vertical}
                    />
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
      <Footer />
    </>
  );
}
