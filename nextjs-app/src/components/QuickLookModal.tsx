"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { X, ChevronLeft, ChevronRight, MapPin, Ruler, Gauge, Calendar, Heart, Building2, Phone, ExternalLink, Camera, Share2, Fuel, Users, Bed, Cog, Anchor, Bike, Car, Truck, Snowflake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { formatCurrency } from "@/lib/utils";
import { useUser } from "@/hooks/use-user";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface QuickLookModalProps {
  vehicleId: string;
  isOpen: boolean;
  onClose: () => void;
  vertical?: string;
}

import { filterValidImages } from '@/lib/image-utils';
import { SmartImage } from './SmartImage';
import { ShareVehicleModal } from "./ShareVehicleModal";

export function QuickLookModal({ vehicleId, isOpen, onClose, vertical = 'rv' }: QuickLookModalProps) {
  const router = useRouter();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const { user } = useUser();
  const { toast } = useToast();
  
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);
  const minSwipeDistance = 50;

  const { data: vehicleResponse, isLoading, error } = useQuery<any>({
    queryKey: ["/api/vehicles", vehicleId],
    enabled: isOpen && !!vehicleId,
  });
  
  // Extract vehicle from response - handle both wrapped { vehicle: {...} } and direct object response
  const vehicle = vehicleResponse?.vehicle ?? vehicleResponse;

  const { data: savedVehicles = [] } = useQuery<any[]>({
    queryKey: ["/api/account/saved-vehicles"],
    enabled: !!user,
  });

  const isSaved = user 
    ? savedVehicles.some((sv) => sv.vehicleId === vehicleId)
    : false;

  const saveMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/account/saved-vehicles", {
        vehicleId: vehicleId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/account/saved-vehicles"] });
      toast({
        title: "Vehicle Saved!",
        description: "This vehicle has been added to your saved list.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save vehicle. Please try again.",
        variant: "destructive",
      });
    },
  });

  const unsaveMutation = useMutation({
    mutationFn: async () => {
      const savedVehicle = savedVehicles.find((sv) => sv.vehicleId === vehicleId);
      if (savedVehicle) {
        return await apiRequest("DELETE", `/api/account/saved-vehicles/${savedVehicle.id}`, {});
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/account/saved-vehicles"] });
      toast({
        title: "Vehicle Removed",
        description: "This vehicle has been removed from your saved list.",
      });
    },
  });

  const handleSaveToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isSaved) {
      unsaveMutation.mutate();
    } else {
      saveMutation.mutate();
    }
  };

  useEffect(() => {
    setCurrentImageIndex(0);
  }, [vehicleId]);

  if (!isOpen) return null;

  // Filter out placeholder images using centralized utility
  const filteredImages = filterValidImages(vehicle?.imageUrls);
  const images = filteredImages.length > 0 
    ? filteredImages
    : vehicle?.imageUrl 
      ? [vehicle.imageUrl]
      : [];

  const currentImage = images[currentImageIndex] || null;

  const goToPrevImage = useCallback(() => {
    if (images.length <= 1) return;
    setCurrentImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  }, [images.length]);

  const goToNextImage = useCallback(() => {
    if (images.length <= 1) return;
    setCurrentImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  }, [images.length]);

  const handlePrevImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    goToPrevImage();
  };

  const handleNextImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    goToNextImage();
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchEndX.current = null;
    touchStartX.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (!touchStartX.current || !touchEndX.current) return;
    const distance = touchStartX.current - touchEndX.current;
    const isLeftSwipe = distance > minSwipeDistance;
    const isRightSwipe = distance < -minSwipeDistance;
    
    if (isLeftSwipe) {
      goToNextImage();
    } else if (isRightSwipe) {
      goToPrevImage();
    }
    
    touchStartX.current = null;
    touchEndX.current = null;
  };

  const handleViewDetails = () => {
    onClose();
    router.push(`/${vehicle?.vertical || vertical}/vehicle/${vehicleId}`);
  };

  const effectivePrice = vehicle?.advertisedPrice && vehicle.advertisedPrice > 0 
    ? vehicle.advertisedPrice 
    : vehicle?.retailPrice && vehicle.retailPrice > 0 
      ? vehicle.retailPrice 
      : 0;

  const isMotorized = () => {
    if (vehicle?.vertical !== 'rv') return true;
    const searchText = [vehicle?.type, vehicle?.title].filter(Boolean).join(' ').toLowerCase();
    const towableTypes = ['travel trailer', 'fifth wheel', '5th wheel', 'toy hauler', 'pop-up', 'pop up', 'teardrop'];
    return !towableTypes.some(t => searchText.includes(t));
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-5xl max-w-[95vw] w-[95vw] md:w-[90vw] p-0 gap-0" data-testid="quick-look-modal">
        <VisuallyHidden>
          <DialogTitle>Quick Look Vehicle Details</DialogTitle>
          <DialogDescription>Preview of vehicle information with photos and pricing</DialogDescription>
        </VisuallyHidden>
        {isLoading ? (
          <div className="p-8">
            <div className="flex flex-col md:flex-row gap-6">
              <Skeleton className="w-full md:w-1/2 aspect-[4/3] rounded-lg" />
              <div className="flex-1 space-y-4">
                <Skeleton className="h-8 w-3/4" />
                <Skeleton className="h-10 w-1/2" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-10 w-full mt-4" />
              </div>
            </div>
          </div>
        ) : error ? (
          <div className="p-8 text-center">
            <p className="text-muted-foreground">Failed to load vehicle details</p>
            <Button variant="outline" onClick={onClose} className="mt-4">Close</Button>
          </div>
        ) : vehicle ? (
          <div className="flex flex-col md:flex-row">
            <div className="relative w-full md:w-[55%] bg-muted flex-shrink-0">
              <div 
                className="aspect-[4/3] relative overflow-hidden group cursor-grab active:cursor-grabbing"
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
              >
                {currentImage ? (
                  <SmartImage
                    originalUrl={currentImage}
                    preset="detail"
                    alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                    className="w-full h-full object-cover select-none pointer-events-none"
                    vehicleId={vehicleId}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-muted">
                    <Camera className="w-16 h-16 text-muted-foreground/30" />
                  </div>
                )}

                {images.length > 1 && (
                  <>
                    <Button
                      variant="secondary"
                      size="icon"
                      className="absolute left-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/90 hover:bg-white shadow-lg"
                      onClick={handlePrevImage}
                      data-testid="quick-look-prev-image"
                    >
                      <ChevronLeft className="h-5 w-5 text-gray-800" />
                    </Button>
                    <Button
                      variant="secondary"
                      size="icon"
                      className="absolute right-3 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/90 hover:bg-white shadow-lg"
                      onClick={handleNextImage}
                      data-testid="quick-look-next-image"
                    >
                      <ChevronRight className="h-5 w-5 text-gray-800" />
                    </Button>
                  </>
                )}

                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                  {images.length > 1 && (
                    <Badge variant="secondary" className="bg-background">
                      <Camera className="w-3 h-3 mr-1" />
                      {currentImageIndex + 1} / {images.length}
                    </Badge>
                  )}
                  <div className="flex gap-2">
                    {vehicle.condition && (
                      <Badge variant={vehicle.condition === 'new' ? 'default' : 'secondary'}>
                        {vehicle.condition === 'new' ? 'New' : 'Used'}
                      </Badge>
                    )}
                    {vehicleResponse?.marketComparison?.dealTier && (
                      <Badge className="bg-green-600 text-white">Great Deal</Badge>
                    )}
                  </div>
                </div>
              </div>

              {images.length > 1 && (
                <div className="flex gap-1 p-2 overflow-x-auto">
                  {images.slice(0, 6).map((img: string, idx: number) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setCurrentImageIndex(idx);
                      }}
                      className={`flex-shrink-0 w-14 h-10 rounded overflow-hidden border-2 transition-all bg-muted ${
                        idx === currentImageIndex ? 'border-primary' : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                      data-testid={`quick-look-thumbnail-${idx}`}
                    >
                      <SmartImage
                        originalUrl={img}
                        preset="thumb"
                        alt={`Thumbnail ${idx + 1}`}
                        className="w-full h-full object-cover"
                        vehicleId={vehicleId}
                      />
                    </button>
                  ))}
                  {images.length > 6 && (
                    <div className="flex-shrink-0 w-14 h-10 rounded bg-muted flex items-center justify-center text-xs text-muted-foreground">
                      +{images.length - 6}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex-1 min-w-[280px] p-6 flex flex-col">
              <div className="flex items-start justify-between gap-2 mb-4 px-2">
                <div className="min-w-0 flex-1">
                  <h2 className="text-2xl font-extrabold leading-tight tracking-tight text-gray-900 dark:text-gray-100" data-testid="quick-look-title">
                    {vehicle.year} {vehicle.make} {vehicle.model}
                  </h2>
                  {vehicle.floorplan && (
                    <p className="text-base font-medium text-primary mt-1">{vehicle.floorplan}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setShareModalOpen(true)}
                    className="rounded-full shadow-sm hover:bg-primary/5 border-border/50"
                    data-testid="quick-look-share"
                  >
                    <Share2 className="h-5 w-5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={handleSaveToggle}
                    className={`rounded-full shadow-sm border-border/50 ${isSaved ? 'text-red-500 bg-red-50 hover:bg-red-100 border-red-200' : 'hover:bg-primary/5'}`}
                    data-testid="quick-look-save"
                  >
                    <Heart className={`h-5 w-5 ${isSaved ? 'fill-current' : ''}`} />
                  </Button>
                </div>
              </div>

              <div className="mb-6 px-2">
                {effectivePrice > 0 ? (
                  <div className="flex items-baseline gap-3">
                    <div className="text-4xl font-black text-primary tracking-tight" data-testid="quick-look-price">
                      {formatCurrency(effectivePrice)}
                    </div>
                    {vehicle.retailPrice && vehicle.advertisedPrice && vehicle.retailPrice > vehicle.advertisedPrice && (
                      <div className="flex flex-col">
                        <span className="text-sm line-through text-muted-foreground font-medium">
                          {formatCurrency(vehicle.retailPrice)}
                        </span>
                        <Badge variant="secondary" className="bg-green-100 text-green-700 border-green-200 hover:bg-green-100 font-bold text-[10px] py-0 px-1.5 h-4">
                          SAVE {formatCurrency(vehicle.retailPrice - vehicle.advertisedPrice)}
                        </Badge>
                      </div>
                    )}
                  </div>
                ) : (
                  <span className="text-2xl font-bold text-muted-foreground bg-muted/50 px-3 py-1 rounded-md">Contact for Price</span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 mb-6 p-4 bg-gray-50 dark:bg-muted/20 border border-border/40 rounded-xl">
                {vehicle.type && vehicle.type !== '0' && vehicle.type.toLowerCase() !== 'other' && (
                  <div className="flex items-center gap-3 p-2 bg-white dark:bg-background rounded-lg shadow-sm border border-border/50">
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Cog className="w-5 h-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">Type</div>
                      <div className="text-sm font-bold text-gray-900 dark:text-gray-100 truncate">{vehicle.type}</div>
                    </div>
                  </div>
                )}
                {isMotorized() && vehicle.mileage != null && Number(vehicle.mileage) > 0 && (
                  <div className="flex items-center gap-3 p-2 bg-white dark:bg-background rounded-lg shadow-sm border border-border/50">
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Gauge className="w-5 h-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">Mileage</div>
                      <div className="text-sm font-bold text-gray-900 dark:text-gray-100">{Number(vehicle.mileage).toLocaleString()} mi</div>
                    </div>
                  </div>
                )}
                {vehicle.length && Number(vehicle.length) > 0 && (
                  <div className="flex items-center gap-3 p-2 bg-white dark:bg-background rounded-lg shadow-sm border border-border/50">
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Ruler className="w-5 h-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">Length</div>
                      <div className="text-sm font-bold text-gray-900 dark:text-gray-100">{vehicle.length} ft</div>
                    </div>
                  </div>
                )}
                {vehicle.sleeps && Number(vehicle.sleeps) > 0 && (
                  <div className="flex items-center gap-3 p-2 bg-white dark:bg-background rounded-lg shadow-sm border border-border/50">
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Bed className="w-5 h-5 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">Sleeps</div>
                      <div className="text-sm font-bold text-gray-900 dark:text-gray-100">{vehicle.sleeps}</div>
                    </div>
                  </div>
                )}
              </div>

              {vehicle.dealer && (
                <div className="p-4 bg-primary/5 border border-primary/10 rounded-xl mb-6 group hover:bg-primary/10 transition-colors">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center shadow-sm border border-border/50">
                      <Building2 className="w-6 h-6 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">Dealer</div>
                      <span className="font-bold text-gray-900 dark:text-gray-100 line-clamp-1">{vehicle.dealer.name || vehicle.dealer}</span>
                    </div>
                  </div>
                  {vehicle.dealer.phone && (
                    <div className="flex items-center gap-2 text-sm text-primary font-bold ml-13">
                      <Phone className="w-4 h-4" />
                      <span>{vehicle.dealer.phone}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-auto pt-4 flex flex-col gap-3">
                <Button 
                  size="lg" 
                  onClick={handleViewDetails}
                  className="w-full text-base font-bold shadow-md hover:shadow-lg transition-all active-elevate-2"
                  data-testid="quick-look-view-details"
                >
                  <ExternalLink className="w-5 h-5 mr-2" />
                  View Full Details
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={onClose}
                  className="w-full text-base font-medium border-border/50 hover:bg-muted/50"
                  data-testid="quick-look-close"
                >
                  Continue Browsing
                </Button>
              </div>
            </div>
          </div>
        ) : null}
        
        {vehicle && (
          <ShareVehicleModal
            open={shareModalOpen}
            onOpenChange={setShareModalOpen}
            vehicle={{
              title: vehicle.title,
              year: vehicle.year,
              make: vehicle.make,
              model: vehicle.model,
              price: effectivePrice,
              mileage: vehicle.mileage,
              condition: vehicle.condition,
              dealerName: vehicle.dealer?.name,
              dealerCity: vehicle.city,
              dealerState: vehicle.state,
              imageUrl: images[0],
              url: typeof window !== 'undefined' ? `${window.location.origin}/${vehicle.vertical || vertical}/vehicle/${vehicleId}` : '',
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
