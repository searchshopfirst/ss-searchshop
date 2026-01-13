import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SlidersHorizontal, Search, ChevronLeft, ChevronRight, BarChart3, ExternalLink, Image, DollarSign, Tag, AlertTriangle } from "lucide-react";
import VehicleCard, { VehicleCardSkeleton } from "@/components/VehicleCard";
import type { Vehicle, Dealer } from "@/lib/db/schema";

const notLiveReasonLabels: Record<string, string> = {
  sold: "Sold",
  inactive: "Inactive",
  no_images: "No Images",
  only_one_image: "Only 1 Image",
  missing_price: "Missing Price",
  bad_status: "Bad Status",
  missing_type: "Missing Type",
  missing_floorplan: "Missing Floorplan",
  missing_type_id: "Missing Type/Floorplan",
};

export default function Vehicles() {
  const [, setLocation] = useLocation();
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [conditionFilter, setConditionFilter] = useState("all");
  const [dealerFilter, setDealerFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [sortBy, setSortBy] = useState("recent");
  const [currentPage, setCurrentPage] = useState(1);
  const [showSummary, setShowSummary] = useState(false);
  const itemsPerPage = 25;

  // Get notLiveReason from URL params using Next.js hook for proper reactivity
  const notLiveReason = searchParams.get('notLiveReason');

  // Reset page when notLiveReason filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [notLiveReason]);

  // Build query string based on filters - use server-side pagination when notLiveReason is present
  const buildQueryString = () => {
    const params = new URLSearchParams();
    if (notLiveReason) {
      params.set("notLiveReason", notLiveReason);
      params.set("limit", String(itemsPerPage));
      params.set("offset", String((currentPage - 1) * itemsPerPage));
    } else {
      params.set("isAdminRequest", "true");
      params.set("includeInactive", "true");
      params.set("limit", "100");
      params.set("offset", "0");
      if (statusFilter !== "all") params.set("statusFilter", statusFilter);
      if (sourceFilter !== "all") params.set("sourceFilter", sourceFilter);
    }
    return params.toString();
  };

  // Extended vehicle type for admin API response
  type AdminVehicle = Vehicle & { dealerName?: string | null };

  // Fetch vehicles - use admin API when notLiveReason is present
  const vehicleQueryUrl = notLiveReason 
    ? `/api/admin/vehicles?${buildQueryString()}`
    : `/api/vehicles?${buildQueryString()}`;
    
  const { data: vehiclesData, isLoading: vehiclesLoading } = useQuery<{ 
    vehicles: AdminVehicle[], 
    dealers?: { id: string; name: string }[],
    total?: number, 
    totalPages?: number 
  }>({
    queryKey: notLiveReason 
      ? ['/api/admin/vehicles', notLiveReason, currentPage]
      : ['/api/vehicles', 'admin', statusFilter, sourceFilter],
    queryFn: async () => {
      const res = await fetch(vehicleQueryUrl, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch vehicles');
      return res.json();
    },
  });

  // Fetch dealers with active inventory only (for non-notLiveReason views)
  const { data: dealersData } = useQuery<{ dealers: Dealer[] }>({
    queryKey: ["/api/dealers?withInventory=true"],
    enabled: !notLiveReason,
  });

  const vehicles = vehiclesData?.vehicles || [];
  const allDealers = dealersData?.dealers || [];
  
  // For notLiveReason views, use dealers from admin API; otherwise filter from all dealers
  const dealersForFilter = notLiveReason 
    ? (vehiclesData?.dealers || [])
    : allDealers.filter(d => vehicles.some(v => v.dealerId === d.id));

  // Calculate status statistics based on the new categories
  const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
  
  const inStockLiveCount = vehicles.filter(v => 
    (v.status?.toLowerCase() === "in stock" || v.status?.toLowerCase() === "in-stock") && v.isActive
  ).length;
  
  const soldLiveCount = vehicles.filter(v => {
    if (!v.updatedAt) return false;
    const updatedAt = new Date(v.updatedAt);
    const hasValidImages = v.imageUrls && v.imageUrls.length >= 2;
    const isRecent = updatedAt >= tenDaysAgo;
    return (
      (v.status?.toLowerCase() === "sold" && v.isActive && isRecent) ||
      (!v.isActive && hasValidImages && isRecent)
    );
  }).length;
  
  const soldNotLiveCount = vehicles.filter(v => {
    if (!v.updatedAt) return v.status?.toLowerCase() === "sold";
    const updatedAt = new Date(v.updatedAt);
    const hasValidImages = v.imageUrls && v.imageUrls.length >= 2;
    const isOld = updatedAt < tenDaysAgo;
    return (
      v.status?.toLowerCase() === "sold" ||
      (!v.isActive && hasValidImages && isOld)
    );
  }).length;
  
  const pendingMissingInfoCount = vehicles.filter(v => 
    !v.imageUrls || v.imageUrls.length < 2
  ).length;
  
  const totalCount = vehicles.length;
  
  // Source statistics
  const scraperCount = vehicles.filter(v => !(v as any).feedConfigId).length;
  const feedsCount = vehicles.filter(v => (v as any).feedConfigId).length;

  // Filter and sort vehicles with null safety
  const filteredVehicles = vehicles
    .filter((v) => {
      const matchesSearch = 
        searchQuery === "" || 
        (v.title && v.title.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (v.make && v.make.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (v.model && v.model.toLowerCase().includes(searchQuery.toLowerCase()));
      
      const matchesType = typeFilter === "all" || v.type === typeFilter;
      const matchesCondition = conditionFilter === "all" || v.condition === conditionFilter;
      const matchesDealer = dealerFilter === "all" || v.dealerId === dealerFilter;
      
      return matchesSearch && matchesType && matchesCondition && matchesDealer;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "price-low":
          return (Number(a.advertisedPrice) || 0) - (Number(b.advertisedPrice) || 0);
        case "price-high":
          return (Number(b.advertisedPrice) || 0) - (Number(a.advertisedPrice) || 0);
        case "year-new":
          return (b.year || 0) - (a.year || 0);
        case "year-old":
          return (a.year || 0) - (b.year || 0);
        case "recent":
        default:
          return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
    });

  // Get unique types for filter
  const uniqueTypes = Array.from(new Set(vehicles.map(v => v.type).filter(Boolean)));

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, typeFilter, conditionFilter, dealerFilter, statusFilter, sourceFilter, sortBy]);

  // Calculate pagination - use server-side pagination for notLiveReason, client-side otherwise
  const serverTotal = vehiclesData?.total || 0;
  const serverTotalPages = vehiclesData?.totalPages || Math.ceil(serverTotal / itemsPerPage);
  
  const totalPages = notLiveReason ? serverTotalPages : Math.ceil(filteredVehicles.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedVehicles = notLiveReason ? filteredVehicles : filteredVehicles.slice(startIndex, endIndex);
  const displayTotal = notLiveReason ? serverTotal : filteredVehicles.length;

  const handleVehicleClick = (id: string) => {
    setLocation(`/vehicle/${id}`);
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Set framed layout background
  useEffect(() => {
    document.body.style.backgroundColor = 'var(--muted)';
    return () => {
      document.body.style.backgroundColor = '';
    };
  }, []);

  // Helper to get dealer name
  const getDealerName = (dealerId: string | null) => {
    if (!dealerId) return "Unknown";
    const dealer = allDealers.find(d => d.id === dealerId);
    return dealer?.name || "Unknown";
  };

  // Helper to format price
  const formatPrice = (price: any) => {
    if (!price) return "No Price";
    const num = Number(price);
    if (isNaN(num) || num <= 0) return "No Price";
    return `$${num.toLocaleString()}`;
  };

  // Helper to get issue description
  const getIssueDescription = (vehicle: Vehicle) => {
    const issues: string[] = [];
    if (!vehicle.imageUrls || vehicle.imageUrls.length === 0) issues.push("No images");
    else if (vehicle.imageUrls.length === 1) issues.push("1 image");
    if (!vehicle.advertisedPrice || Number(vehicle.advertisedPrice) <= 0) issues.push("No price");
    if (!vehicle.isActive) issues.push("Inactive");
    if (vehicle.status?.toLowerCase() === "sold") issues.push("Sold");
    return issues.join(", ") || "Unknown";
  };

  return (
    <div className="p-4 md:p-6">
      <main className="container mx-auto">
        <div className="flex flex-col gap-4 mb-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold" data-testid="heading-admin-vehicles">
                {notLiveReason ? `Not Live: ${notLiveReasonLabels[notLiveReason] || notLiveReason}` : 'Vehicle Inventory'}
              </h1>
              {notLiveReason && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setLocation('/admin?tab=data')}
                  data-testid="button-back-to-admin"
                >
                  Back to Admin
                </Button>
              )}
            </div>
            <Dialog open={showSummary} onOpenChange={setShowSummary}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2" data-testid="button-show-summary">
                  <BarChart3 className="w-4 h-4" />
                  Summary
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Inventory Summary</DialogTitle>
                  <DialogDescription>
                    Overview of vehicle inventory by source and status
                  </DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg">Scraper</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{scraperCount.toLocaleString()}</div>
                      <div className="text-sm text-muted-foreground">vehicles from scraper</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg">Dealer Feeds</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{feedsCount.toLocaleString()}</div>
                      <div className="text-sm text-muted-foreground">vehicles from dealer feeds</div>
                    </CardContent>
                  </Card>
                </div>
              </DialogContent>
            </Dialog>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <p className="text-muted-foreground">
              {displayTotal.toLocaleString()} {displayTotal === 1 ? 'vehicle' : 'vehicles'} available
              {displayTotal > 0 && ` • Showing ${startIndex + 1}-${Math.min(startIndex + paginatedVehicles.length, displayTotal)} of ${displayTotal.toLocaleString()}`}
            </p>
            {!notLiveReason && (
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="secondary" className="text-xs" data-testid="badge-in-stock-live-count">
                  {inStockLiveCount.toLocaleString()} In Stock
                </Badge>
                <Badge variant="outline" className="text-xs" data-testid="badge-sold-live-count">
                  {soldLiveCount.toLocaleString()} Sold (Live)
                </Badge>
                <Badge variant="outline" className="text-xs" data-testid="badge-pending-count">
                  {pendingMissingInfoCount.toLocaleString()} Pending
                </Badge>
                <Badge variant="outline" className="text-xs" data-testid="badge-total-count">
                  {totalCount.toLocaleString()} Total
                </Badge>
              </div>
            )}
          </div>
        </div>

        {/* Filters - simplified for notLiveReason view */}
        <Card className="mb-6">
          <CardContent className="p-4">
            <div className={`grid gap-4 ${notLiveReason ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-4' : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-8'}`}>
              <div className={notLiveReason ? "" : "sm:col-span-2"}>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <Input
                    placeholder="Search by make, model, or title..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                    data-testid="input-search-vehicles"
                  />
                </div>
              </div>
              <Select value={dealerFilter} onValueChange={setDealerFilter}>
                <SelectTrigger data-testid="select-dealer-filter">
                  <SelectValue placeholder="All Dealers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Dealers</SelectItem>
                  {dealersForFilter.map((dealer) => (
                    <SelectItem key={dealer.id} value={dealer.id}>{dealer.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!notLiveReason && (
                <>
                  <Select value={sourceFilter} onValueChange={setSourceFilter}>
                    <SelectTrigger data-testid="select-source-filter">
                      <SelectValue placeholder="All Sources" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Sources</SelectItem>
                      <SelectItem value="scraper">Scraper</SelectItem>
                      <SelectItem value="feeds">Dealer Feeds</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger data-testid="select-status-filter">
                      <SelectValue placeholder="All Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="in-stock-live">In Stock (Live)</SelectItem>
                      <SelectItem value="sold-live">Sold (Live)</SelectItem>
                      <SelectItem value="sold-not-live">Sold (Not Live)</SelectItem>
                      <SelectItem value="pending-missing-info">Pending (Missing Info)</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={typeFilter} onValueChange={setTypeFilter}>
                    <SelectTrigger data-testid="select-type-filter">
                      <SelectValue placeholder="All Types" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      {uniqueTypes.map((type) => (
                        <SelectItem key={type} value={type}>{type}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={conditionFilter} onValueChange={setConditionFilter}>
                    <SelectTrigger data-testid="select-condition-filter">
                      <SelectValue placeholder="All Conditions" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Conditions</SelectItem>
                      <SelectItem value="new">New</SelectItem>
                      <SelectItem value="used">Used</SelectItem>
                    </SelectContent>
                  </Select>
                </>
              )}
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger data-testid="select-sort">
                  <SelectValue placeholder="Sort By" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recent">Most Recent</SelectItem>
                  <SelectItem value="price-low">Price: Low to High</SelectItem>
                  <SelectItem value="price-high">Price: High to Low</SelectItem>
                  <SelectItem value="year-new">Year: Newest First</SelectItem>
                  <SelectItem value="year-old">Year: Oldest First</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Results */}
        {vehiclesLoading ? (
          notLiveReason ? (
            <Card>
              <CardContent className="py-12 text-center">
                <div className="animate-pulse space-y-4">
                  <div className="h-4 bg-muted rounded w-3/4 mx-auto"></div>
                  <div className="h-4 bg-muted rounded w-1/2 mx-auto"></div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <VehicleCardSkeleton key={i} />
              ))}
            </div>
          )
        ) : filteredVehicles.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <SlidersHorizontal className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-50" />
              <h3 className="text-lg font-semibold mb-2">No vehicles found</h3>
              <p className="text-muted-foreground">Try adjusting your filters or search query</p>
            </CardContent>
          </Card>
        ) : notLiveReason ? (
          // Admin Table View for "not live" vehicles
          <>
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[80px]">ID</TableHead>
                    <TableHead>Vehicle</TableHead>
                    <TableHead>Dealer</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-center">Images</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Issue</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedVehicles.map((vehicle) => {
                    const imageCount = vehicle.imageUrls?.length || 0;
                    const dealerName = (vehicle as any).dealerName || "Unknown";
                    
                    return (
                      <TableRow 
                        key={vehicle.id} 
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleVehicleClick(vehicle.id)}
                        data-testid={`row-vehicle-${vehicle.id}`}
                      >
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {vehicle.id.slice(0, 8)}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">
                              {vehicle.year} {vehicle.make} {vehicle.model}
                            </span>
                            <span className="text-xs text-muted-foreground truncate max-w-[300px]">
                              {vehicle.title}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">
                          {dealerName}
                        </TableCell>
                        <TableCell className="text-right">
                          {vehicle.advertisedPrice && Number(vehicle.advertisedPrice) > 0 ? (
                            <span className="font-medium">${Number(vehicle.advertisedPrice).toLocaleString()}</span>
                          ) : (
                            <span className="text-red-500 flex items-center justify-end gap-1">
                              <DollarSign className="w-3 h-3" />
                              None
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge 
                            variant={imageCount >= 2 ? "secondary" : "destructive"}
                            className="gap-1"
                          >
                            <Image className="w-3 h-3" />
                            {imageCount}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge 
                            variant={vehicle.isActive ? "secondary" : "outline"}
                            className={!vehicle.isActive ? "text-muted-foreground" : ""}
                          >
                            {vehicle.status || (vehicle.isActive ? "Active" : "Inactive")}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="gap-1 text-yellow-600 border-yellow-300 bg-yellow-50">
                            <AlertTriangle className="w-3 h-3" />
                            {notLiveReasonLabels[notLiveReason] || notLiveReason}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.open(`/vehicle/${vehicle.id}`, '_blank');
                            }}
                            data-testid={`button-view-vehicle-${vehicle.id}`}
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="mt-6 flex items-center justify-between">
                <div className="text-sm text-muted-foreground">
                  Page {currentPage} of {totalPages.toLocaleString()}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    data-testid="button-prev-page"
                  >
                    <ChevronLeft className="w-4 h-4 mr-1" />
                    Previous
                  </Button>
                  
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum;
                      if (totalPages <= 5) {
                        pageNum = i + 1;
                      } else if (currentPage <= 3) {
                        pageNum = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i;
                      } else {
                        pageNum = currentPage - 2 + i;
                      }
                      
                      return (
                        <Button
                          key={pageNum}
                          variant={currentPage === pageNum ? "default" : "outline"}
                          size="sm"
                          onClick={() => handlePageChange(pageNum)}
                          className="w-10"
                          data-testid={`button-page-${pageNum}`}
                        >
                          {pageNum}
                        </Button>
                      );
                    })}
                  </div>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    data-testid="button-next-page"
                  >
                    Next
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          // Original VehicleCard grid view
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {paginatedVehicles.map((vehicle) => {
              const dealer = dealersForFilter.find((d: Dealer) => d.id === vehicle.dealerId);
              const imageUrl = vehicle.imageUrls && vehicle.imageUrls.length > 0 
                ? vehicle.imageUrls[0] 
                : "";
              
              return (
                <VehicleCard
                  key={vehicle.id}
                  id={vehicle.id}
                  title={vehicle.title}
                  year={vehicle.year}
                  make={vehicle.make || ""}
                  model={vehicle.model || ""}
                  advertisedPrice={vehicle.advertisedPrice ? Number(vehicle.advertisedPrice) : undefined}
                  retailPrice={vehicle.retailPrice ? Number(vehicle.retailPrice) : undefined}
                  mileage={vehicle.mileage || 0}
                  length={vehicle.length ? Number(vehicle.length) : undefined}
                  floorplan={(vehicle as any).floorplan}
                  description={(vehicle as any).description}
                  location={vehicle.location || dealer?.city || ""}
                  dealer={dealer?.name || ""}
                  dealerPhone={dealer?.phone}
                  imageUrl={imageUrl}
                  imageUrls={vehicle.imageUrls || []}
                  featured={vehicle.featured ? "Featured" : undefined}
                  condition={vehicle.condition as "new" | "used"}
                  status={(vehicle as any).status}
                  soldDate={(vehicle as any).soldDate}
                />
              );
            })}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-between">
                <div className="text-sm text-muted-foreground">
                  Page {currentPage} of {totalPages}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    data-testid="button-prev-page"
                  >
                    <ChevronLeft className="w-4 h-4 mr-1" />
                    Previous
                  </Button>
                  
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum;
                      if (totalPages <= 5) {
                        pageNum = i + 1;
                      } else if (currentPage <= 3) {
                        pageNum = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i;
                      } else {
                        pageNum = currentPage - 2 + i;
                      }
                      
                      return (
                        <Button
                          key={pageNum}
                          variant={currentPage === pageNum ? "default" : "outline"}
                          size="sm"
                          onClick={() => handlePageChange(pageNum)}
                          className="w-10"
                          data-testid={`button-page-${pageNum}`}
                        >
                          {pageNum}
                        </Button>
                      );
                    })}
                  </div>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    data-testid="button-next-page"
                  >
                    Next
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
