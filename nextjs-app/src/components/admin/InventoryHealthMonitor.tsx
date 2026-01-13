import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, Package, Image, TrendingUp, AlertTriangle } from "lucide-react";

interface InventoryHealthData {
  staleListings: Array<{
    id: string;
    make: string;
    model: string;
    year: number;
    daysOld: number;
    vertical: string;
  }>;
  missingImages: Array<{
    id: string;
    make: string;
    model: string;
    year: number;
    photoCount: number;
    vertical: string;
  }>;
  inventoryTurnover: {
    total: number;
    lastWeek: number;
    lastMonth: number;
    avgDaysListed: number;
  };
  qualityScores: {
    avgPhotosPerListing: number;
    percentWithDescription: number;
    percentWithSpecs: number;
    percentWithPricing: number;
  };
  verticalBreakdown: Record<string, {
    total: number;
    stale: number;
    missingPhotos: number;
    avgPrice: number;
  }>;
}

export function InventoryHealthMonitor() {
  const { data, isLoading } = useQuery<InventoryHealthData>({
    queryKey: ["/api/admin/inventory-health"],
    refetchInterval: 60000,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) return null;

  const formatPercent = (value: number) => `${(value * 100).toFixed(1)}%`;

  return (
    <div className="space-y-6" data-testid="inventory-health-monitor">
      <div>
        <h3 className="text-lg font-semibold">Inventory Health</h3>
        <p className="text-sm text-muted-foreground">Monitor listing quality, staleness, and turnover</p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card data-testid="card-total-inventory">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Inventory</CardTitle>
            <Package className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.inventoryTurnover.total.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              +{data.inventoryTurnover.lastWeek} this week
            </p>
          </CardContent>
        </Card>

        <Card data-testid="card-stale-listings">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Stale Listings</CardTitle>
            <AlertTriangle className="w-4 h-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.staleListings.length}</div>
            <p className="text-xs text-muted-foreground">&gt;90 days old</p>
          </CardContent>
        </Card>

        <Card data-testid="card-missing-photos">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Missing Photos</CardTitle>
            <Image className="w-4 h-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.missingImages.length}</div>
            <p className="text-xs text-muted-foreground">&lt;3 photos</p>
          </CardContent>
        </Card>

        <Card data-testid="card-avg-photos">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Photos</CardTitle>
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.qualityScores.avgPhotosPerListing.toFixed(1)}</div>
            <p className="text-xs text-muted-foreground">per listing</p>
          </CardContent>
        </Card>
      </div>

      {/* Quality Scores */}
      <Card>
        <CardHeader>
          <CardTitle>Listing Quality Scores</CardTitle>
          <CardDescription>Percentage of listings with complete information</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm">With Description</span>
                <Badge variant="outline">{formatPercent(data.qualityScores.percentWithDescription)}</Badge>
              </div>
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                <div 
                  className="h-full bg-primary" 
                  style={{ width: `${data.qualityScores.percentWithDescription * 100}%` }}
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm">With Specifications</span>
                <Badge variant="outline">{formatPercent(data.qualityScores.percentWithSpecs)}</Badge>
              </div>
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                <div 
                  className="h-full bg-primary" 
                  style={{ width: `${data.qualityScores.percentWithSpecs * 100}%` }}
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm">With Pricing</span>
                <Badge variant="outline">{formatPercent(data.qualityScores.percentWithPricing)}</Badge>
              </div>
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                <div 
                  className="h-full bg-primary" 
                  style={{ width: `${data.qualityScores.percentWithPricing * 100}%` }}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stale Listings */}
      {data.staleListings.length > 0 && (
        <Card className="border-orange-500/30 bg-orange-500/5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-500" />
              <CardTitle>Stale Listings (&gt;90 Days)</CardTitle>
            </div>
            <CardDescription>Listings that haven't been updated recently</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vehicle</TableHead>
                  <TableHead>Vertical</TableHead>
                  <TableHead className="text-right">Days Old</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.staleListings.slice(0, 10).map((listing: any, idx: number) => (
                  <TableRow key={idx} data-testid={`stale-listing-${idx}`}>
                    <TableCell className="font-medium">
                      {listing.year} {listing.make} {listing.model}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{listing.vertical}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono">{listing.daysOld}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Vertical Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Inventory by Vertical</CardTitle>
          <CardDescription>Health metrics across vehicle categories</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vertical</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Stale</TableHead>
                <TableHead className="text-right">Missing Photos</TableHead>
                <TableHead className="text-right">Avg Price</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Object.entries(data.verticalBreakdown).map(([vertical, stats]: [string, any]) => (
                <TableRow key={vertical} data-testid={`vertical-${vertical}`}>
                  <TableCell className="font-medium capitalize">{vertical}</TableCell>
                  <TableCell className="text-right font-mono">{stats.total.toLocaleString()}</TableCell>
                  <TableCell className="text-right">
                    <Badge variant={stats.stale > 0 ? 'destructive' : 'outline'}>
                      {stats.stale}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge variant={stats.missingPhotos > 0 ? 'secondary' : 'outline'}>
                      {stats.missingPhotos}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono">${stats.avgPrice.toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
