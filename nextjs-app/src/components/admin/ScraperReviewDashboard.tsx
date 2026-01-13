import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CheckCircle2, Eye, Package, AlertCircle, CheckCheck, ChevronLeft, ChevronRight } from "lucide-react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/lib/utils";
import { getOptimizedImageUrl } from '@/lib/imageUtils';

interface PendingVehicle {
  id: string;
  title: string;
  description: string | null;
  vin: string | null;
  stockNumber: string | null;
  year: number | null;
  make: string | null;
  model: string | null;
  type: string | null;
  condition: string | null;
  vertical: string;
  advertisedPrice: number | null;
  retailPrice: number | null;
  mileage: number | null;
  length: number | null;
  sleeps: number | null;
  fuelType: string | null;
  trim: string | null;
  floorplan: string | null;
  engine: string | null;
  transmission: string | null;
  exteriorColor: string | null;
  interiorColor: string | null;
  features: string[] | null;
  standardFeatures: string[] | null;
  dealerId: string;
  dealerName: string | null;
  feedConfigId: string | null;
  scraperName: string | null;
  rawApiData: Record<string, any> | null;
  imageUrls: string[] | null;
  createdAt: Date;
}

interface DealerWithMapped {
  id: string;
  name: string;
  vehicleCount: number;
}

interface ScraperReviewDashboardProps {
  onCreateMapping?: (apiDealerName: string) => void;
}

export function ScraperReviewDashboard({ onCreateMapping }: ScraperReviewDashboardProps = {}) {
  const { toast } = useToast();
  const [mappingStatusFilter, setMappingStatusFilter] = useState<string>("all");
  const [dealerFilter, setDealerFilter] = useState<string>("all");
  const [dealerNameFilter, setDealerNameFilter] = useState<string>("all");
  const [selectedVehicles, setSelectedVehicles] = useState<Set<string>>(new Set());
  const [previewVehicleId, setPreviewVehicleId] = useState<string | null>(null);

  // Fetch full vehicle details (including rawApiData) when preview is opened
  const { data: previewVehicleData, isLoading: previewLoading, error: previewError } = useQuery<{ vehicle: PendingVehicle }>({
    queryKey: ["/api/admin/scraper/vehicles", previewVehicleId],
    queryFn: async () => {
      const response = await fetch(`/api/admin/scraper/vehicles/${previewVehicleId}`);
      if (!response.ok) throw new Error("Failed to fetch vehicle details");
      const data = await response.json();
      return data;
    },
    enabled: !!previewVehicleId,
  });
  const previewVehicle = previewVehicleData?.vehicle || null;

  // Fetch unique dealer names for filter dropdown
  const { data: dealerNamesData } = useQuery<{
    dealerNames: { name: string; count: number }[];
  }>({
    queryKey: ["/api/admin/scraper/dealer-names"],
    queryFn: async () => {
      const response = await fetch("/api/admin/scraper/dealer-names");
      if (!response.ok) throw new Error("Failed to fetch dealer names");
      return response.json();
    },
  });
  const dealerNames = dealerNamesData?.dealerNames || [];

  // Build query URL with filters
  const buildQueryUrl = () => {
    const params = new URLSearchParams();
    if (mappingStatusFilter !== "all") {
      params.append("mappingStatus", mappingStatusFilter);
    }
    if (dealerFilter !== "all" && mappingStatusFilter === "mapped") {
      params.append("dealerId", dealerFilter);
    }
    if (dealerNameFilter !== "all") {
      params.append("dealerName", dealerNameFilter);
    }
    const paramString = params.toString();
    return paramString 
      ? `/api/admin/scraper/vehicles/pending?${paramString}`
      : "/api/admin/scraper/vehicles/pending";
  };

  const { data: pendingData, isLoading: pendingLoading } = useQuery<{ 
    vehicles: PendingVehicle[]; 
    total: number;
    mappedCount: number;
    unmappedCount: number;
    dealersWithMapped: DealerWithMapped[];
  }>({
    queryKey: ["/api/admin/scraper/vehicles/pending", mappingStatusFilter, dealerFilter, dealerNameFilter],
    queryFn: async () => {
      const response = await fetch(buildQueryUrl());
      if (!response.ok) throw new Error("Failed to fetch pending vehicles");
      return response.json();
    },
  });

  // Marketplace stats - how many scraped vehicles are live
  const { data: marketplaceStats } = useQuery<{
    marketplaceReady: number;
    totalScraper: number;
    byVertical: Record<string, { ready: number; total: number }>;
  }>({
    queryKey: ["/api/admin/scraper/marketplace-stats"],
    queryFn: async () => {
      const response = await fetch("/api/admin/scraper/marketplace-stats");
      if (!response.ok) throw new Error("Failed to fetch marketplace stats");
      return response.json();
    },
  });

  // Dealer breakdown for summary stats
  const { data: dealerBreakdown } = useQuery<{
    summary: {
      mappedDealers: number;
      totalApiDealers: number;
      mappedVehicles: number;
      unmappedVehicles: number;
    };
  }>({
    queryKey: ["/api/admin/scraper/dealer-breakdown"],
    queryFn: async () => {
      const response = await fetch("/api/admin/scraper/dealer-breakdown");
      if (!response.ok) throw new Error("Failed to fetch dealer breakdown");
      return response.json();
    },
  });

  // Marketplace gap - vehicles with issues
  const { data: marketplaceGap } = useQuery<{ gap: number }>({
    queryKey: ["/api/admin/scraper/marketplace-gap"],
    queryFn: async () => {
      const response = await fetch("/api/admin/scraper/marketplace-gap");
      if (!response.ok) throw new Error("Failed to fetch marketplace gap");
      return response.json();
    },
  });

  const activateMutation = useMutation({
    mutationFn: (vehicleIds: string[]) =>
      apiRequest("POST", "/api/admin/scraper/vehicles/activate", { vehicleIds }),
    onSuccess: (data: any) => {
      toast({
        title: "Vehicles Activated",
        description: data.message || "Vehicles have been activated successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/scraper/vehicles/pending"] });
      setSelectedVehicles(new Set());
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Activation Failed",
        description: error.message || "Failed to activate vehicles",
      });
    },
  });

  const vehicles = pendingData?.vehicles || [];
  const total = pendingData?.total || 0;
  const mappedCount = pendingData?.mappedCount || 0;
  const unmappedCount = pendingData?.unmappedCount || 0;
  const dealersWithMapped = pendingData?.dealersWithMapped || [];

  // Reset dealer filter when mapping status changes
  const handleMappingStatusChange = (value: string) => {
    setMappingStatusFilter(value);
    setDealerFilter("all"); // Reset dealer filter when changing mapping status
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedVehicles(new Set(vehicles.map(v => v.id)));
    } else {
      setSelectedVehicles(new Set());
    }
  };

  const handleSelectVehicle = (vehicleId: string, checked: boolean) => {
    const newSelected = new Set(selectedVehicles);
    if (checked) {
      newSelected.add(vehicleId);
    } else {
      newSelected.delete(vehicleId);
    }
    setSelectedVehicles(newSelected);
  };

  const handleActivateSelected = () => {
    if (selectedVehicles.size === 0) {
      toast({
        variant: "destructive",
        title: "No Vehicles Selected",
        description: "Please select at least one vehicle to activate",
      });
      return;
    }

    const count = selectedVehicles.size;
    if (window.confirm(`Are you sure you want to activate ${count} vehicle${count > 1 ? 's' : ''}? They will become visible on the marketplace.`)) {
      activateMutation.mutate(Array.from(selectedVehicles));
    }
  };

  const handleActivateSingle = (vehicleId: string) => {
    if (window.confirm("Activate this vehicle? It will become visible on the marketplace.")) {
      activateMutation.mutate([vehicleId]);
    }
  };

  const isAllSelected = vehicles.length > 0 && selectedVehicles.size === vehicles.length;

  const getFirstImage = (vehicle: PendingVehicle) => {
    const vehicleAny = vehicle as any;
    
    // Use pre-extracted firstImageUrl from backend (already processed)
    if (vehicleAny.firstImageUrl) {
      return vehicleAny.firstImageUrl;
    }
    
    // Fallback to imageUrls array
    if (vehicle.imageUrls && vehicle.imageUrls.length > 0) {
      const firstUrl = vehicle.imageUrls[0];
      // Check if it's a pipe-separated string and extract first URL
      if (firstUrl && firstUrl.includes('|')) {
        return firstUrl.split('|')[0].trim();
      }
      return firstUrl;
    }
    return null;
  };

  const getPriceDisplay = (vehicle: PendingVehicle) => {
    if (vehicle.advertisedPrice) {
      return formatCurrency(vehicle.advertisedPrice);
    } else if (vehicle.retailPrice) {
      return formatCurrency(vehicle.retailPrice);
    }
    return "Call for Price";
  };

  return (
    <div className="space-y-6">
      {/* Summary Stats Row - Same as Dealer Mappings page */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Mapped Dealers */}
        <Card className="text-center">
          <CardContent className="pt-6 pb-4">
            <div className={`text-3xl font-bold ${(dealerBreakdown?.summary?.mappedDealers || 0) === (dealerBreakdown?.summary?.totalApiDealers || 0) ? 'text-green-600' : 'text-amber-600'}`}>
              {dealerBreakdown?.summary?.mappedDealers || 0}/{dealerBreakdown?.summary?.totalApiDealers || 0}
            </div>
            <div className="text-sm font-medium mt-1">Mapped Dealers</div>
            <div className="text-xs text-muted-foreground">
              {(dealerBreakdown?.summary?.totalApiDealers || 0) > 0 
                ? Math.round(((dealerBreakdown?.summary?.mappedDealers || 0) / (dealerBreakdown?.summary?.totalApiDealers || 1)) * 100) 
                : 0}% complete
            </div>
          </CardContent>
        </Card>

        {/* Vehicles Mapped */}
        <Card className="text-center">
          <CardContent className="pt-6 pb-4">
            <div className="text-3xl font-bold text-blue-600">
              {(dealerBreakdown?.summary?.mappedVehicles || 0).toLocaleString()}
            </div>
            <div className="text-sm font-medium mt-1">Vehicles Mapped</div>
            <div className="text-xs text-muted-foreground">
              + {(dealerBreakdown?.summary?.unmappedVehicles || 0).toLocaleString()} pending
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              = {((dealerBreakdown?.summary?.mappedVehicles || 0) + (dealerBreakdown?.summary?.unmappedVehicles || 0)).toLocaleString()} total
            </div>
          </CardContent>
        </Card>

        {/* Live in Marketplace */}
        <Card className="text-center border-green-500/30 bg-green-500/5">
          <CardContent className="pt-6 pb-4">
            <div className="text-3xl font-bold text-green-600">
              {(marketplaceStats?.marketplaceReady || 0).toLocaleString()}
            </div>
            <div className="text-sm font-medium mt-1">Live in Marketplace</div>
            <div className="text-xs text-muted-foreground">
              {(dealerBreakdown?.summary?.mappedVehicles || 0) > 0 
                ? Math.round(((marketplaceStats?.marketplaceReady || 0) / (dealerBreakdown?.summary?.mappedVehicles || 1)) * 100) 
                : 0}% of mapped
            </div>
          </CardContent>
        </Card>

        {/* Gap Analysis */}
        <Card className="text-center border-red-500/30 bg-red-500/5">
          <CardContent className="pt-6 pb-4">
            <div className="text-3xl font-bold text-red-600">
              {(marketplaceGap?.gap || 0).toLocaleString()}
            </div>
            <div className="text-sm font-medium mt-1">Marketplace Gap</div>
            <div className="text-xs text-muted-foreground">
              vehicles with issues
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Vertical Breakdown Badges */}
      {marketplaceStats?.byVertical && Object.keys(marketplaceStats.byVertical).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {Object.entries(marketplaceStats.byVertical)
            .filter(([_, data]) => data.total > 0)
            .sort((a, b) => b[1].ready - a[1].ready)
            .map(([vertical, data]) => (
              <Badge key={vertical} variant="outline" className="text-xs">
                {vertical.toUpperCase()}: {data.ready.toLocaleString()} / {data.total.toLocaleString()}
              </Badge>
            ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="space-y-1.5">
              <CardTitle className="text-xl flex items-center gap-2">
                <Package className="w-5 h-5" />
                Review & Activate Vehicles
              </CardTitle>
              <CardDescription>
                Review imported vehicles and activate them to make them visible on the marketplace
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Select value={dealerNameFilter} onValueChange={setDealerNameFilter}>
                <SelectTrigger className="w-[280px]" data-testid="select-dealer-name-filter">
                  <SelectValue placeholder="Filter by dealer..." />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  <SelectItem value="all">All Dealers ({dealerNames.length})</SelectItem>
                  {dealerNames.map((dealer) => (
                    <SelectItem key={dealer.name} value={dealer.name}>
                      {dealer.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={mappingStatusFilter} onValueChange={handleMappingStatusChange}>
                <SelectTrigger className="w-[180px]" data-testid="select-mapping-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Vehicles ({total})</SelectItem>
                  <SelectItem value="mapped">Mapped ({mappedCount})</SelectItem>
                  <SelectItem value="unmapped">Unmapped ({unmappedCount})</SelectItem>
                </SelectContent>
              </Select>
              {mappingStatusFilter === "mapped" && dealersWithMapped.length > 0 && (
                <Select value={dealerFilter} onValueChange={setDealerFilter}>
                  <SelectTrigger className="w-[220px]" data-testid="select-dealer-filter">
                    <SelectValue placeholder="Filter by dealer..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Dealers ({mappedCount})</SelectItem>
                    {dealersWithMapped.map((dealer) => (
                      <SelectItem key={dealer.id} value={dealer.id}>
                        {dealer.name} ({dealer.vehicleCount})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {selectedVehicles.size > 0 && (
                <Button
                  onClick={handleActivateSelected}
                  disabled={activateMutation.isPending}
                  data-testid="button-activate-selected"
                >
                  <CheckCheck className="w-4 h-4 mr-2" />
                  Activate {selectedVehicles.size} Selected
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {pendingLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              Loading pending vehicles...
            </div>
          ) : vehicles.length === 0 ? (
            <div className="text-center py-12 border border-dashed rounded-lg">
              <CheckCircle2 className="w-12 h-12 mx-auto text-green-500 mb-4" />
              <h3 className="text-lg font-medium mb-2">All Clear!</h3>
              <p className="text-sm text-muted-foreground">
                {mappingStatusFilter === "all" 
                  ? "No vehicles pending activation" 
                  : `No ${mappingStatusFilter} vehicles pending activation`}
              </p>
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <Checkbox
                        checked={isAllSelected}
                        onCheckedChange={handleSelectAll}
                        data-testid="checkbox-select-all"
                      />
                    </TableHead>
                    <TableHead className="w-24">Image</TableHead>
                    <TableHead>Stock #</TableHead>
                    <TableHead>VIN</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Vertical</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Dealer</TableHead>
                    <TableHead>Imported</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vehicles.map((vehicle) => {
                    const isUnmapped = vehicle.dealerName === "Scraper Imports (Unmapped)";
                    const imageUrl = getFirstImage(vehicle);
                    
                    return (
                      <TableRow key={vehicle.id} data-testid={`row-vehicle-${vehicle.id}`}>
                        <TableCell>
                          <Checkbox
                            checked={selectedVehicles.has(vehicle.id)}
                            onCheckedChange={(checked) => handleSelectVehicle(vehicle.id, checked as boolean)}
                            data-testid={`checkbox-vehicle-${vehicle.id}`}
                          />
                        </TableCell>
                        <TableCell>
                          {imageUrl ? (
                            <img 
                              src={getOptimizedImageUrl(imageUrl, 'thumbnail')} 
                              alt={vehicle.title}
                              className="w-16 h-12 object-cover rounded bg-muted"
                              data-testid={`img-vehicle-${vehicle.id}`}
                              onError={(e) => {
                                const target = e.target as HTMLImageElement;
                                target.style.display = 'none';
                                target.nextElementSibling?.classList.remove('hidden');
                              }}
                            />
                          ) : null}
                          <div 
                            className={`w-16 h-12 bg-muted rounded flex items-center justify-center text-xs text-muted-foreground ${imageUrl ? 'hidden' : ''}`}
                            data-testid={`text-no-image-${vehicle.id}`}
                          >
                            No Image
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="text-xs" data-testid={`text-stock-${vehicle.id}`}>
                            {getTableDisplayValue(vehicle, 'Stock_Number') || vehicle.stockNumber || "—"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="font-mono text-xs" data-testid={`text-vin-${vehicle.id}`}>
                            {getTableDisplayValue(vehicle, 'VIN') || vehicle.vin || "N/A"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span className="text-xs" data-testid={`text-type-${vehicle.id}`}>
                            {getTableDisplayValue(vehicle, 'Body_Style') || vehicle.type || "—"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge 
                            variant="outline" 
                            className="text-xs capitalize"
                            data-testid={`badge-vertical-${vehicle.id}`}
                          >
                            {vehicle.vertical}
                          </Badge>
                        </TableCell>
                        <TableCell>{getPriceDisplay(vehicle)}</TableCell>
                        <TableCell>
                          <Badge 
                            variant="secondary" 
                            className="bg-purple-500/10 text-purple-700 dark:text-purple-400 text-xs"
                            data-testid={`badge-source-${vehicle.id}`}
                          >
                            {vehicle.scraperName || "Scraper Import"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {isUnmapped ? (
                            <Badge variant="secondary" className="bg-orange-500/10 text-orange-700 dark:text-orange-400" data-testid={`badge-dealer-${vehicle.id}`}>
                              {vehicle.dealerName}
                            </Badge>
                          ) : (
                            <span className="text-sm" data-testid={`text-dealer-${vehicle.id}`}>{vehicle.dealerName}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <span className="text-xs text-muted-foreground" data-testid={`text-created-${vehicle.id}`}>
                            {new Date(vehicle.createdAt).toLocaleDateString()}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="border-blue-500/30 text-blue-700 dark:text-blue-400">
                            Pending
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setPreviewVehicleId(vehicle.id)}
                              data-testid={`button-preview-${vehicle.id}`}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => handleActivateSingle(vehicle.id)}
                              disabled={activateMutation.isPending}
                              data-testid={`button-activate-${vehicle.id}`}
                            >
                              <CheckCircle2 className="w-4 h-4 mr-2" />
                              Activate
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {vehicles.length > 0 && unmappedCount > 0 && (
        <Card className="border-orange-500/30 bg-orange-500/5">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-orange-500" />
              Unmapped Vehicles Detected
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              <strong>{unmappedCount} vehicle{unmappedCount > 1 ? 's' : ''}</strong> could not be automatically 
              assigned to a dealer. These vehicles are assigned to "Scraper Imports (Unmapped)" and can still 
              be activated if desired.
            </p>
            <p>
              <strong>Recommendation:</strong> Create mapping rules in the "Dealer Mappings" tab to automatically 
              assign future imports to the correct dealers, or manually reassign these vehicles from the Data tab.
            </p>
          </CardContent>
        </Card>
      )}

      {previewVehicleId && (
        <Dialog open={!!previewVehicleId} onOpenChange={() => setPreviewVehicleId(null)}>
          <DialogContent className="max-w-7xl w-[95vw] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Vehicle Preview</DialogTitle>
              <DialogDescription>
                Review all vehicle details before activation
              </DialogDescription>
            </DialogHeader>
            {previewLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : previewError ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <AlertCircle className="w-12 h-12 text-destructive mb-4" />
                <p className="text-lg font-medium text-destructive">Failed to load vehicle details</p>
                <p className="text-sm text-muted-foreground mt-2">Please try again or close this dialog.</p>
              </div>
            ) : !previewVehicle ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <AlertCircle className="w-12 h-12 text-muted-foreground mb-4" />
                <p className="text-lg font-medium">Vehicle not found</p>
                <p className="text-sm text-muted-foreground mt-2">This vehicle may have been deleted.</p>
              </div>
            ) : (
            <div className="space-y-6">
              {/* Raw API Images - Image Carousel */}
              {previewVehicle.rawApiData?.Images && (() => {
                const imageUrls = (typeof previewVehicle.rawApiData.Images === 'string' 
                  ? previewVehicle.rawApiData.Images.split(',') 
                  : previewVehicle.rawApiData.Images
                ).filter((url: string) => url && typeof url === 'string' && url.trim());
                
                return imageUrls.length > 0 && (
                  <div className="space-y-3">
                    <div className="text-sm font-medium text-muted-foreground">
                      Images ({imageUrls.length} photos)
                    </div>
                    <div className="relative px-12">
                      <Carousel className="w-full">
                        <CarouselContent>
                          {imageUrls.map((url: string, index: number) => {
                            const trimmedUrl = url.trim();
                            return (
                              <CarouselItem key={index} className="md:basis-1/2 lg:basis-1/3">
                                <div className="p-1">
                                  <img 
                                    src={getOptimizedImageUrl(trimmedUrl, 'card')} 
                                    alt={`Image ${index + 1}`}
                                    className="w-full h-64 object-cover rounded-lg border bg-muted"
                                    onError={(e) => {
                                      const target = e.target as HTMLImageElement;
                                      target.style.opacity = '0.3';
                                    }}
                                  />
                                </div>
                              </CarouselItem>
                            );
                          })}
                        </CarouselContent>
                        <CarouselPrevious className="left-0" />
                        <CarouselNext className="right-0" />
                      </Carousel>
                    </div>
                  </div>
                );
              })()}
              
              {/* Dealer & Source Info - Prominent Section */}
              <div className="bg-muted/50 p-4 rounded-lg border space-y-3">
                <div>
                  <div className="text-sm font-medium text-muted-foreground mb-1">Assigned Dealer</div>
                  <div className="text-lg font-bold" data-testid="text-dealer-name">
                    {previewVehicle.dealerName || "Unknown Dealer"}
                  </div>
                </div>
                {previewVehicle.scraperName && (
                  <div>
                    <div className="text-sm font-medium text-muted-foreground mb-1">Import Source</div>
                    <Badge variant="secondary" className="text-sm" data-testid="badge-scraper-name">
                      {previewVehicle.scraperName}
                    </Badge>
                  </div>
                )}
              </div>

              {/* Raw API Data - All Fields */}
              {previewVehicle.rawApiData && (
                <div className="border-t pt-4">
                  <div className="text-sm font-medium text-muted-foreground mb-3">
                    Raw API Data (All Fields as Received)
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {Object.entries(previewVehicle.rawApiData)
                      .filter(([key]) => key !== 'Images') // Skip Images as we show them above
                      .sort(([keyA], [keyB]) => keyA.localeCompare(keyB))
                      .map(([key, value]) => (
                        <div key={key} className="bg-muted/30 p-3 rounded-lg">
                          <div className="text-xs font-medium text-muted-foreground mb-1 uppercase tracking-wide">
                            {key.replace(/_/g, ' ')}
                          </div>
                          <div className="text-sm break-words">
                            {value === null || value === undefined || value === '' ? (
                              <span className="text-muted-foreground italic">Not provided</span>
                            ) : typeof value === 'object' ? (
                              <pre className="text-xs overflow-auto max-h-32 font-mono">
                                {JSON.stringify(value, null, 2)}
                              </pre>
                            ) : (
                              <span className="font-medium">{String(value)}</span>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Fallback if no raw API data */}
              {!previewVehicle.rawApiData && (
                <div className="border-t pt-4">
                  <div className="text-sm text-muted-foreground italic text-center py-8">
                    No raw API data available for this vehicle
                  </div>
                </div>
              )}
              
              {/* Note about mapped fields */}
              <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-4 mt-4">
                <p className="text-sm text-muted-foreground">
                  <strong>Note:</strong> The fields above show the original data exactly as received from the scraper API.
                  These values will be mapped to our standardized schema when you activate this vehicle.
                </p>
              </div>

              {/* Activation Actions at bottom */}
              <div className="flex items-center justify-between gap-3 pt-4 border-t">
                <Button
                  variant="outline"
                  onClick={() => setPreviewVehicleId(null)}
                  data-testid="button-close-preview"
                >
                  Close
                </Button>
                <Button
                  onClick={() => {
                    if (previewVehicle) {
                      handleActivateSingle(previewVehicle.id);
                    }
                    setPreviewVehicleId(null);
                  }}
                  disabled={activateMutation.isPending}
                  data-testid="button-activate-single"
                >
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  Activate Vehicle
                </Button>
              </div>
            </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

// Extract ONLY the first image URL from any format (pipe-separated, array, etc.)
function extractFirstImageUrl(input: string | string[] | null | undefined): string | null {
  if (!input) return null;
  
  // If it's an array, get first element and recurse
  if (Array.isArray(input)) {
    if (input.length === 0) return null;
    return extractFirstImageUrl(input[0]);
  }
  
  // Must be a string at this point
  if (typeof input !== 'string') return null;
  
  let str = input.trim();
  
  // Remove PostgreSQL array brackets if present
  if (str.startsWith('{') && str.endsWith('}')) {
    str = str.slice(1, -1);
  }
  
  // Split by pipe - most common format from scraper
  if (str.includes('|')) {
    const firstUrl = str.split('|')[0].trim();
    if (firstUrl.startsWith('http') && firstUrl.length < 500) {
      return firstUrl;
    }
  }
  
  // Split by comma - fallback format
  if (str.includes(',http')) {
    const firstUrl = str.split(',')[0].trim();
    if (firstUrl.startsWith('http') && firstUrl.length < 500) {
      return firstUrl;
    }
  }
  
  // Use regex to extract first URL if other methods fail
  const urlMatch = str.match(/https?:\/\/[^\s|,]+?\.(jpg|jpeg|png|gif|webp)(\?[^\s|,]*)?/i);
  if (urlMatch && urlMatch[0].length < 500) {
    return urlMatch[0];
  }
  
  // Last resort - if it's a single valid URL, use it
  if (str.startsWith('http') && str.length < 500 && !str.includes('|')) {
    return str;
  }
  
  return null;
}

// Helper function to format price display
function getPriceDisplay(vehicle: PendingVehicle) {
  // Try to show raw API price first
  const rawPrice = vehicle.rawApiData?.Price || vehicle.rawApiData?.MSRP;
  if (rawPrice) {
    const priceStr = typeof rawPrice === 'string' 
      ? rawPrice.replace(/[^0-9.]/g, '') 
      : String(rawPrice);
    const price = parseFloat(priceStr);
    if (!isNaN(price)) {
      return (
        <span className="text-sm font-medium" data-testid={`text-price-${vehicle.id}`}>
          {formatCurrency(price)}
        </span>
      );
    }
  }
  
  // Fallback to mapped prices
  if (vehicle.advertisedPrice) {
    return (
      <span className="text-sm font-medium" data-testid={`text-price-${vehicle.id}`}>
        {formatCurrency(Number(vehicle.advertisedPrice))}
      </span>
    );
  }
  
  if (vehicle.retailPrice) {
    return (
      <span className="text-sm font-medium" data-testid={`text-price-${vehicle.id}`}>
        {formatCurrency(Number(vehicle.retailPrice))}
      </span>
    );
  }
  
  return (
    <span className="text-xs text-muted-foreground" data-testid={`text-price-${vehicle.id}`}>
      Call for Price
    </span>
  );
}

// Helper to extract table display values from raw API data
function getTableDisplayValue(vehicle: PendingVehicle, field: string): string {
  // Try raw API data first
  if (vehicle.rawApiData && vehicle.rawApiData[field]) {
    return String(vehicle.rawApiData[field]);
  }
  // Fallback to mapped field
  const value = (vehicle as any)[field.toLowerCase()];
  return value ? String(value) : "—";
}

function getDisplayTitle(vehicle: PendingVehicle): string {
  // Try raw API title first
  if (vehicle.rawApiData?.Title) return vehicle.rawApiData.Title;
  if (vehicle.rawApiData?.Description) return vehicle.rawApiData.Description.substring(0, 100);
  return vehicle.title || `${vehicle.year || ''} ${vehicle.make || ''} ${vehicle.model || ''}`.trim();
}

function getDisplayDetail(vehicle: PendingVehicle): string {
  const year = vehicle.rawApiData?.Year || vehicle.year || '';
  const make = vehicle.rawApiData?.Make || vehicle.make || '';
  const model = vehicle.rawApiData?.Model || vehicle.model || '';
  return `${year} ${make} ${model}`.trim();
}