import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight, ExternalLink, TrendingUp, TrendingDown } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Vehicle, Dealer } from "@/lib/db/schema";
import { formatCurrency } from "@/lib/utils";
import genericRVImage from '@assets/generated_images/RV_hero_banner_image_4cdb1747.png';

interface VehicleDetailPageProps {
  vehicleId?: string;
}

// Image Carousel Component
function ImageCarousel({ images, vehicleTitle }: { images: string[]; vehicleTitle: string }) {
  const [currentIndex, setCurrentIndex] = useState(0);

  if (!images || images.length === 0) {
    return (
      <Card className="mb-6">
        <CardContent className="py-12">
          <div className="aspect-[4/3] w-full max-w-3xl mx-auto bg-muted flex items-center justify-center rounded-lg">
            <div className="text-center text-muted-foreground">
              <p className="text-lg font-medium">No Images Available</p>
              <p className="text-sm">This vehicle has no images in the feed data</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const isValidUrl = (url: string) => url && url.trim() !== '';
  const currentUrl = images[currentIndex];
  const displayUrl = isValidUrl(currentUrl) ? currentUrl.trim() : genericRVImage;

  const goToPrevious = () => {
    setCurrentIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const goToNext = () => {
    setCurrentIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  return (
    <Card className="mb-6">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Images ({images.length})</CardTitle>
          <div className="text-sm text-muted-foreground">
            {currentIndex + 1} / {images.length}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* Main Image */}
        <div className="relative bg-muted rounded-lg overflow-hidden mb-4 max-w-3xl mx-auto">
          <div className="aspect-[4/3] relative">
            <img
              src={displayUrl}
              alt={`${vehicleTitle} - Image ${currentIndex + 1}`}
              className="w-full h-full object-contain"
              loading="lazy"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.src = genericRVImage;
                target.onerror = null;
              }}
            />
          </div>

          {/* Navigation Arrows */}
          {images.length > 1 && (
            <>
              <Button
                variant="outline"
                size="icon"
                className="absolute left-4 top-1/2 -translate-y-1/2 bg-background/80 backdrop-blur-sm hover:bg-background/90"
                onClick={goToPrevious}
                data-testid="button-previous-image"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="absolute right-4 top-1/2 -translate-y-1/2 bg-background/80 backdrop-blur-sm hover:bg-background/90"
                onClick={goToNext}
                data-testid="button-next-image"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </>
          )}
        </div>

        {/* Thumbnail Strip */}
        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-2">
            {images.map((url, idx) => {
              const thumbUrl = isValidUrl(url) ? url.trim() : genericRVImage;
              return (
                <button
                  key={idx}
                  onClick={() => setCurrentIndex(idx)}
                  className={`flex-shrink-0 w-20 h-16 rounded border-2 overflow-hidden transition-all ${
                    idx === currentIndex
                      ? 'border-primary ring-2 ring-primary/20'
                      : 'border-border hover:border-primary/50'
                  }`}
                  data-testid={`thumbnail-${idx}`}
                >
                  <img
                    src={thumbUrl}
                    alt={`Thumbnail ${idx + 1}`}
                    className="w-full h-full object-cover"
                    loading="lazy"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.src = genericRVImage;
                      target.onerror = null;
                    }}
                  />
                </button>
              );
            })}
          </div>
        )}

        {/* Image URL Display */}
        {isValidUrl(currentUrl) && (
          <div className="mt-4 p-2 bg-muted rounded text-xs text-muted-foreground truncate" title={currentUrl}>
            URL: {currentUrl}
          </div>
        )}
        {!isValidUrl(currentUrl) && (
          <div className="mt-4 p-2 bg-red-100 dark:bg-red-900 rounded text-xs text-red-600 dark:text-red-300">
            ⚠️ Empty image URL
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function VehicleDetailPage({ vehicleId }: VehicleDetailPageProps) {
  const id = vehicleId;
  const router = useRouter();

  // Fetch all vehicles to determine next/previous
  const { data: allVehiclesData } = useQuery<{ vehicles: Vehicle[]; total: number }>({
    queryKey: ['/api/vehicles'],
    queryFn: async () => {
      const res = await fetch('/api/vehicles', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch vehicles');
      return res.json();
    },
  });

  // Fetch vehicle with explicit queryFn
  const { data: vehicleData, isLoading: vehicleLoading } = useQuery<Vehicle & { 
    extendedAttributes?: Array<{ 
      id: string; 
      vehicleId: string; 
      attributeId: string; 
      value: string; 
      definition?: { id: string; name: string; displayName: string; dataType: string } 
    }> 
  }>({
    queryKey: ['/api/vehicles', id],
    queryFn: async () => {
      const res = await fetch(`/api/vehicles/${id}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch vehicle');
      return res.json();
    },
    enabled: !!id,
  });

  // Fetch dealer with explicit queryFn - API returns vehicle directly, not wrapped
  const vehicle = vehicleData;
  const extendedAttributes = vehicleData?.extendedAttributes || [];
  const { data: dealerData } = useQuery<{ dealer: Dealer }>({
    queryKey: ['/api/dealers', vehicle?.dealerId],
    queryFn: async () => {
      const res = await fetch(`/api/dealers/${vehicle?.dealerId}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch dealer');
      return res.json();
    },
    enabled: !!vehicle?.dealerId,
  });

  const dealer = dealerData?.dealer;

  // Fetch feed configs for this dealer to link to column mappings
  const { data: feedsData } = useQuery<{ feeds: any[] }>({
    queryKey: ['/api/dealers', vehicle?.dealerId, 'feeds'],
    queryFn: async () => {
      const res = await fetch(`/api/dealers/${vehicle?.dealerId}/feeds`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch feeds');
      return res.json();
    },
    enabled: !!vehicle?.dealerId,
  });

  const feeds = feedsData?.feeds || [];

  // Price history type
  interface PriceHistoryEntry {
    date: string;
    price: number;
    previousPrice: number | null;
    change: number | null;
    changePercent: number | null;
    source: string;
  }

  // Fetch price history
  const { data: priceHistoryData } = useQuery<{ 
    priceHistory: PriceHistoryEntry[];
    currentPrice: number | null;
    retailPrice: number | null;
  }>({
    queryKey: ["/api/vehicles", id, "price-history"],
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
  });
  
  const priceHistory = priceHistoryData?.priceHistory || [];

  // Calculate next/previous vehicles
  const allVehicles = allVehiclesData?.vehicles || [];
  const currentIndex = allVehicles.findIndex(v => v.id === id);
  const hasPrevious = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < allVehicles.length - 1;
  const previousVehicle = hasPrevious ? allVehicles[currentIndex - 1] : null;
  const nextVehicle = hasNext ? allVehicles[currentIndex + 1] : null;

  const handleModuleChange = (moduleId: string, subpageId?: string) => {
    const url = subpageId 
      ? `/admin?module=${moduleId}&subpage=${subpageId}`
      : `/admin?module=${moduleId}`;
    router.push(url);
  };

  if (vehicleLoading) {
    return (
      <AdminLayout currentModule="vehicles" onModuleChange={handleModuleChange}>
        <div className="space-y-6">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-96 w-full" />
        </div>
      </AdminLayout>
    );
  }

  if (!vehicle) {
    return (
      <AdminLayout currentModule="vehicles" onModuleChange={handleModuleChange}>
        <Card>
          <CardContent className="py-12 text-center">
            <h2 className="text-2xl font-bold mb-2">Vehicle Not Found</h2>
            <p className="text-muted-foreground mb-4">The vehicle you're looking for doesn't exist.</p>
            <Button onClick={() => router.push("/admin?module=vehicles")}>
              Back to Vehicles
            </Button>
          </CardContent>
        </Card>
      </AdminLayout>
    );
  }

  // Pricing field labels that should be formatted as currency
  const pricingFields = new Set([
    "Price", 
    "Retail Price", 
    "Advertised Price", 
    "Invoice Price", 
    "MSRP", 
    "Sticker Price"
  ]);

  // Helper to format field values
  const formatValue = (val: any, fieldLabel?: string): string => {
    if (val === null || val === undefined || val === "") return "";
    
    // Format pricing fields as currency
    if (fieldLabel && pricingFields.has(fieldLabel)) {
      return formatCurrency(val);
    }
    
    if (typeof val === "boolean") return val ? "Yes" : "No";
    if (Array.isArray(val)) return val.length > 0 ? val.join(", ") : "";
    if (val instanceof Date || (typeof val === 'string' && val.includes('T') && val.includes('Z'))) {
      try {
        return new Date(val).toLocaleString();
      } catch {
        return String(val);
      }
    }
    return String(val);
  };

  // Helper to check if value exists
  const hasValue = (val: any) => {
    if (val === null || val === undefined || val === "") return false;
    if (Array.isArray(val)) return val.length > 0;
    return true;
  };

  // Helper to get length in feet - prioritize feet field, fallback to inches converted to feet
  const getLengthInFeet = () => {
    // First, check if vehicle.length (feet) exists
    if (hasValue(vehicle.length)) {
      return vehicle.length;
    }
    
    // If not, look for length_inches extended attribute and convert to feet
    const lengthInchesAttr = extendedAttributes.find(
      attr => attr.definition?.name === 'length_inches'
    );
    
    if (lengthInchesAttr && hasValue(lengthInchesAttr.value)) {
      const inches = parseFloat(lengthInchesAttr.value);
      if (!isNaN(inches)) {
        // Convert inches to feet and round to 1 decimal place
        return Math.round((inches / 12) * 10) / 10;
      }
    }
    
    return null;
  };

  // Define all field groups with ALL fields
  type FieldDefinition = {
    label: string;
    value: any;
  };

  const allFields: { [section: string]: FieldDefinition[] } = {
    "Basic Information": [
      { label: "ID", value: vehicle.id },
      { label: "Title", value: vehicle.title },
      { label: "Year", value: vehicle.year },
      { label: "Make", value: vehicle.make },
      { label: "Model", value: vehicle.model },
      { label: "Floorplan", value: (vehicle as any).floorplan ? (vehicle as any).floorplan.toUpperCase() : undefined },
      { label: "Condition", value: vehicle.condition },
      { label: "Type", value: vehicle.type },
      { label: "Trim", value: vehicle.trim },
    ],
    "Identification": [
      { label: "Dealer ID", value: vehicle.dealerId },
      { label: "Stock Number", value: vehicle.stockNumber },
      { label: "VIN", value: vehicle.vin },
      { label: "Model Code", value: vehicle.modelCode },
    ],
    "Pricing": [
      { label: "Price", value: vehicle.price },
      { label: "Retail Price", value: vehicle.retailPrice },
      { label: "Advertised Price", value: vehicle.advertisedPrice },
      { label: "Invoice Price", value: vehicle.invoicePrice },
      { label: "MSRP", value: vehicle.msrp },
      { label: "Sticker Price", value: vehicle.stickerPrice },
    ],
    "Dimensions": [
      { label: "Length (ft)", value: getLengthInFeet() },
      { label: "Width (in)", value: vehicle.width },
      { label: "Interior Height (in)", value: vehicle.interiorHeight },
      { label: "Exterior Height (in)", value: vehicle.exteriorHeight },
      { label: "Seat Height (in)", value: vehicle.seatHeight },
      { label: "Ground Clearance (in)", value: vehicle.groundClearance },
      { label: "Wheelbase (in)", value: vehicle.wheelbase },
      { label: "Weight (lbs)", value: vehicle.weight },
    ],
    "Engine & Drivetrain": [
      { label: "Engine", value: vehicle.engine },
      { label: "Engine Type", value: vehicle.engineType },
      { label: "Engine Description", value: vehicle.engineDescription },
      { label: "Engine CC", value: vehicle.engineCC },
      { label: "Transmission", value: vehicle.transmission },
      { label: "Drive Train", value: vehicle.driveTrain },
      { label: "Drive", value: vehicle.drive },
      { label: "Starter", value: vehicle.starter },
      { label: "Horsepower", value: vehicle.horsepower },
    ],
    "Fuel & Efficiency": [
      { label: "Fuel Type", value: vehicle.fuelType },
      { label: "MPG City", value: vehicle.mpgCity },
      { label: "MPG Highway", value: vehicle.mpgHighway },
    ],
    "Capacity & Performance": [
      { label: "Mileage", value: vehicle.mileage },
      { label: "Sleeps", value: vehicle.sleeps },
      { label: "Seats", value: vehicle.seats },
      { label: "Doors", value: vehicle.doors },
    ],
    "Colors": [
      { label: "Interior Color", value: vehicle.interiorColor },
      { label: "Exterior Color", value: vehicle.exteriorColor },
    ],
    "Features": [
      { label: "Description", value: vehicle.description },
      { label: "Features", value: vehicle.features },
      { label: "Standard Features", value: vehicle.standardFeatures },
      { label: "Optional Features", value: vehicle.optionalFeatures },
    ],
    "Media": [
      { label: "Image URLs", value: vehicle.imageUrls },
      { label: "Video Link", value: vehicle.videoLink },
      { label: "Video Embed Code", value: vehicle.videoEmbedCode },
      { label: "Inventory URL", value: vehicle.inventoryUrl },
    ],
    "Special Attributes": [
      { label: "OEM Certified", value: vehicle.oemCertified },
      { label: "CARFAX Highlights", value: vehicle.carfaxHighlights },
    ],
    "Location & Availability": [
      { label: "Location", value: vehicle.location },
      { label: "Inventory Since", value: vehicle.inventorySince },
      { label: "Status", value: vehicle.status },
      { label: "Sold Date", value: vehicle.soldDate },
    ],
    "Marketing Flags": [
      { label: "Featured", value: vehicle.featured },
      { label: "Home Delivery", value: vehicle.homeDelivery },
    ],
    "Engagement Metrics": [
      { label: "Views", value: vehicle.views },
      { label: "Saves", value: vehicle.saves },
    ],
    "Timestamps": [
      { label: "Created At", value: vehicle.createdAt },
      { label: "Updated At", value: vehicle.updatedAt },
    ],
  };

  // Add Extended Attributes section dynamically if they exist
  if (extendedAttributes.length > 0) {
    allFields["Extended Attributes (From Feed)"] = extendedAttributes.map(attr => ({
      label: attr.definition?.displayName || attr.definition?.name || attr.attributeId,
      value: attr.value
    }));
  }

  // Calculate total field count and populated count
  const totalFields = Object.values(allFields).flat().length;
  const populatedFields = Object.values(allFields).flat().filter(field => hasValue(field.value)).length;
  const populatedPercentage = Math.round((populatedFields / totalFields) * 100);

  const imageUrl = vehicle.imageUrls && vehicle.imageUrls.length > 0 
    ? vehicle.imageUrls[0] 
    : genericRVImage;

  return (
    <AdminLayout currentModule="vehicles" onModuleChange={handleModuleChange}>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => router.push(`/vehicle/${vehicle.id}`)}
                data-testid="button-view-public"
              >
                <ExternalLink className="w-4 h-4 mr-2" />
                View Public Page
              </Button>
            </div>
            
            {/* Next/Previous Navigation */}
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => previousVehicle && router.push(`/admin/vehicle/${previousVehicle.id}`)}
                disabled={!hasPrevious}
                data-testid="button-previous-vehicle"
              >
                <ChevronLeft className="w-4 h-4 mr-2" />
                Previous
              </Button>
              <div className="text-sm text-muted-foreground px-2">
                {currentIndex >= 0 ? `${currentIndex + 1} / ${allVehicles.length}` : '- / -'}
              </div>
              <Button
                variant="outline"
                onClick={() => nextVehicle && router.push(`/admin/vehicle/${nextVehicle.id}`)}
                disabled={!hasNext}
                data-testid="button-next-vehicle"
              >
                Next
                <ChevronRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </div>
          
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-3xl font-bold" data-testid="page-title">
              Vehicle Field Mapping View
            </h1>
            <div className="flex items-center gap-2">
              {vehicle.status === "Sold" && (
                <Badge className="bg-red-600 text-white dark:bg-red-600 dark:text-white text-base px-4 py-2">
                  Sold
                </Badge>
              )}
              <Badge variant="outline" className="text-base px-4 py-2">
                {populatedFields} / {totalFields} Fields ({populatedPercentage}%)
              </Badge>
            </div>
          </div>
          <p className="text-muted-foreground">
            All target fields for: <strong>{vehicle.title}</strong>
          </p>
          </div>

          {/* Image Carousel */}
          <ImageCarousel images={vehicle.imageUrls || []} vehicleTitle={vehicle.title} />

          {/* Dealer Info */}
          {dealer && (
            <Card className="mb-6">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle>Dealer Information</CardTitle>
                {feeds.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push(`/admin/feeds/${feeds[0].id}?tab=mappings`)}
                    data-testid="button-view-column-mappings"
                  >
                    View Column Mappings
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">Name:</span>
                    <p className="font-medium">{dealer.name}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">Location:</span>
                    <p className="font-medium">{dealer.city}, {dealer.state}</p>
                  </div>
                  {feeds.length > 0 && (
                    <div>
                      <span className="text-sm font-medium text-muted-foreground">Feed Type:</span>
                      <p className="font-medium">{feeds[0].feedType.toUpperCase()}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Legend */}
          <Card className="mb-6">
            <CardContent className="py-4">
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-green-100 dark:bg-green-900 border border-green-500"></div>
                  <span className="text-sm font-medium">Populated Field (Green)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded bg-red-100 dark:bg-red-900 border border-red-500"></div>
                  <span className="text-sm font-medium">Empty Field (Red)</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Price History */}
          <Card className="mb-6">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Price History</CardTitle>
                <Badge variant="outline">
                  {priceHistory.length} {priceHistory.length === 1 ? 'change' : 'changes'}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              {priceHistory.length > 0 ? (
                <Table data-testid="admin-price-history-table">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Change</TableHead>
                      <TableHead>Source</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {priceHistory.map((entry, index) => {
                      const priceDifference = entry.change || 0;
                      
                      return (
                        <TableRow key={`${entry.date}-${index}`} data-testid={`admin-price-history-row-${index}`}>
                          <TableCell>
                            {new Date(entry.date).toLocaleDateString('en-US', { 
                              year: 'numeric', 
                              month: 'short', 
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </TableCell>
                          <TableCell className="font-medium">
                            {formatCurrency(entry.price)}
                          </TableCell>
                          <TableCell>
                            {entry.previousPrice !== null ? (
                              <div className="flex items-center gap-1">
                                {priceDifference < 0 ? (
                                  <>
                                    <TrendingDown className="w-4 h-4 text-green-600 dark:text-green-400" />
                                    <span className="text-green-600 dark:text-green-400 font-medium">
                                      -${Math.abs(priceDifference).toLocaleString()}
                                    </span>
                                  </>
                                ) : priceDifference > 0 ? (
                                  <>
                                    <TrendingUp className="w-4 h-4 text-destructive" />
                                    <span className="text-destructive font-medium">
                                      +${priceDifference.toLocaleString()}
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-muted-foreground">No change</span>
                                )}
                              </div>
                            ) : (
                              <span className="text-muted-foreground">Initial</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="text-xs">
                              {entry.source}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No price history recorded yet.</p>
                  <p className="text-sm mt-1">Price changes will be tracked automatically during imports and updates.</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* All Fields Display */}
          <div className="space-y-6">
            {Object.entries(allFields).map(([section, fields]) => {
              const sectionPopulated = fields.filter(f => hasValue(f.value)).length;
              const sectionTotal = fields.length;
              const sectionPercentage = Math.round((sectionPopulated / sectionTotal) * 100);

              return (
                <Card key={section}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>{section}</CardTitle>
                      <Badge variant="outline">
                        {sectionPopulated} / {sectionTotal} ({sectionPercentage}%)
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {fields.map((field) => {
                        const populated = hasValue(field.value);
                        const displayValue = formatValue(field.value, field.label);
                        
                        return (
                          <div
                            key={field.label}
                            className={`p-3 rounded-md border ${
                              populated
                                ? 'bg-green-50 dark:bg-green-950 border-green-500'
                                : 'bg-red-50 dark:bg-red-950 border-red-500'
                            }`}
                            data-testid={`field-${field.label.toLowerCase().replace(/\s+/g, '-')}`}
                          >
                            <div className="text-sm font-medium text-muted-foreground mb-1">
                              {field.label}
                            </div>
                            <div className={`font-medium ${
                              populated 
                                ? 'text-green-900 dark:text-green-100' 
                                : 'text-red-900 dark:text-red-100'
                            }`}>
                              {displayValue || '—'}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </AdminLayout>
  );
}
