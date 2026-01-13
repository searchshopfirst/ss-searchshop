"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Loader2, Sparkles, CheckCircle2, AlertCircle, Image as ImageIcon, RefreshCw, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { getOptimizedImageUrl } from "@/lib/imageUtils";
import { AdminLayout } from "@/components/admin/AdminLayout";

interface AnalysisResult {
  score: number;
  isExteriorShot: boolean;
  angle: string;
  wheelsVisible: boolean;
  wheelsClearlyVisible: boolean;
  hasHeavyTextOverlay: boolean;
  isBlurry: boolean;
  aspectRatio: string;
  reasoning: string;
}

interface Dealer {
  id: string;
  name: string;
  city: string | null;
  state: string | null;
  vehicleCount: number;
}

interface VehicleForAnalysis {
  id: string;
  year: number | null;
  make: string | null;
  model: string | null;
  floorplan: string | null;
  imageUrls: string[];
  imageCount: number;
  hasAnalysis: boolean;
  vertical: string | null;
  condition: string | null;
}

interface AnalysisStats {
  totalAnalyzed: number;
  exteriorShots: number;
  highQualityImages: number;
}

export default function ImageAnalysisPage() {
  const router = useRouter();
  const { toast } = useToast();

  const handleModuleChange = (moduleId: string) => {
    const moduleRoutes: Record<string, string> = {
      "alerts": "/admin",
      "data-sync": "/admin/data-sync",
      "image-analysis": "/admin/image-analysis",
      "system-audit": "/admin/system",
    };
    router.push(moduleRoutes[moduleId] || "/admin");
  };
  const [selectedDealerId, setSelectedDealerId] = useState<string>("");
  const [dealerSearch, setDealerSearch] = useState<string>("");
  const [selectedVehicles, setSelectedVehicles] = useState<Set<string>>(new Set());
  const [analyzingVehicle, setAnalyzingVehicle] = useState<string | null>(null);
  const [analysisResults, setAnalysisResults] = useState<Map<string, Map<string, AnalysisResult>>>(new Map());

  const { data: stats, isLoading: statsLoading } = useQuery<AnalysisStats>({
    queryKey: ["/api/admin/image-analysis/stats"],
  });

  const { data: dealersData, isLoading: dealersLoading } = useQuery<{ dealers: Dealer[] }>({
    queryKey: ["/api/admin/image-analysis/dealers"],
  });

  // Filter dealers client-side based on search
  const filteredDealers = useMemo(() => {
    if (!dealersData?.dealers) return [];
    if (!dealerSearch.trim()) return dealersData.dealers;
    const search = dealerSearch.toLowerCase();
    return dealersData.dealers.filter(d => 
      d.name.toLowerCase().includes(search) ||
      (d.city?.toLowerCase() || '').includes(search) ||
      (d.state?.toLowerCase() || '').includes(search)
    );
  }, [dealersData?.dealers, dealerSearch]);

  const { data: vehiclesData, isLoading: vehiclesLoading, refetch: refetchVehicles } = useQuery<{ 
    vehicles: VehicleForAnalysis[], 
    total: number 
  }>({
    queryKey: ["/api/admin/image-analysis/vehicles", selectedDealerId],
    enabled: !!selectedDealerId,
  });

  const analyzeMutation = useMutation({
    mutationFn: async ({ vehicleId, imageUrls }: { vehicleId: string, imageUrls: string[] }) => {
      setAnalyzingVehicle(vehicleId);
      const res = await fetch("/api/admin/image-analysis/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrls: imageUrls.slice(0, 10) }),
      });
      return res.json();
    },
    onSuccess: (data, { vehicleId }) => {
      setAnalyzingVehicle(null);
      if (data.analyses) {
        const vehicleResults = new Map<string, AnalysisResult>();
        data.analyses.forEach((a: { url: string, analysis: AnalysisResult }) => {
          vehicleResults.set(a.url, a.analysis);
        });
        setAnalysisResults(prev => new Map(prev).set(vehicleId, vehicleResults));
      }
      toast({
        title: "Analysis Complete",
        description: `Analyzed ${data.analyses?.length || 0} images`,
      });
    },
    onError: () => {
      setAnalyzingVehicle(null);
      toast({
        title: "Analysis Failed",
        description: "Could not analyze images",
        variant: "destructive",
      });
    },
  });

  const handleSelectAll = () => {
    if (!vehiclesData?.vehicles) return;
    const allIds = new Set(vehiclesData.vehicles.map(v => v.id));
    setSelectedVehicles(allIds);
  };

  const handleSelectNone = () => {
    setSelectedVehicles(new Set());
  };

  const toggleVehicleSelection = (vehicleId: string) => {
    setSelectedVehicles(prev => {
      const newSet = new Set(prev);
      if (newSet.has(vehicleId)) {
        newSet.delete(vehicleId);
      } else {
        newSet.add(vehicleId);
      }
      return newSet;
    });
  };

  const handleAnalyzeSelected = async () => {
    if (!vehiclesData?.vehicles) return;
    const selected = vehiclesData.vehicles.filter(v => selectedVehicles.has(v.id));
    for (const vehicle of selected) {
      await analyzeMutation.mutateAsync({ vehicleId: vehicle.id, imageUrls: vehicle.imageUrls });
    }
    toast({
      title: "Bulk Analysis Complete",
      description: `Analyzed ${selected.length} vehicles`,
    });
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "bg-green-500";
    if (score >= 60) return "bg-yellow-500";
    if (score >= 40) return "bg-orange-500";
    return "bg-red-500";
  };

  const selectedDealer = dealersData?.dealers?.find(d => d.id === selectedDealerId);

  return (
    <AdminLayout currentModule="image-analysis" onModuleChange={handleModuleChange}>
      <div className="container mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold" data-testid="text-page-title">AI Image Analysis</h1>
          <p className="text-muted-foreground">
            Analyze vehicle images using Google Gemini Vision to identify best primary photos
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Analyzed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-analyzed">
              {statsLoading ? "..." : stats?.totalAnalyzed || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Exterior Shots</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-exterior-count">
              {statsLoading ? "..." : stats?.exteriorShots || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">High Quality</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-high-quality">
              {statsLoading ? "..." : stats?.highQualityImages || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" />
            Vehicle Image Analysis
          </CardTitle>
          <CardDescription>
            Select a dealer to view and analyze their vehicle images
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="flex-1 max-w-md">
              <Select value={selectedDealerId} onValueChange={setSelectedDealerId}>
                <SelectTrigger data-testid="select-dealer">
                  <SelectValue placeholder={dealersLoading ? "Loading dealers..." : "Select a dealer"} />
                </SelectTrigger>
                <SelectContent className="max-h-[400px]">
                  <div className="p-2 sticky top-0 bg-popover border-b">
                    <div className="relative">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search dealers..."
                        value={dealerSearch}
                        onChange={(e) => setDealerSearch(e.target.value)}
                        className="pl-8"
                        data-testid="input-dealer-search"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      />
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {filteredDealers.length} dealers with inventory
                    </div>
                  </div>
                  {filteredDealers.map((dealer) => (
                    <SelectItem key={dealer.id} value={dealer.id}>
                      {dealer.name} {dealer.city && dealer.state && `(${dealer.city}, ${dealer.state})`} - {dealer.vehicleCount} vehicles
                    </SelectItem>
                  ))}
                  {filteredDealers.length === 0 && dealerSearch && (
                    <div className="p-4 text-center text-muted-foreground text-sm">
                      No dealers found matching "{dealerSearch}"
                    </div>
                  )}
                </SelectContent>
              </Select>
            </div>
            {selectedDealerId && (
              <Button variant="outline" size="icon" onClick={() => refetchVehicles()} data-testid="button-refresh">
                <RefreshCw className="h-4 w-4" />
              </Button>
            )}
          </div>

          {selectedDealerId && vehiclesLoading && (
            <div className="flex items-center gap-2 py-8 justify-center">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span>Loading vehicles...</span>
            </div>
          )}

          {selectedDealerId && vehiclesData?.vehicles && vehiclesData.vehicles.length > 0 && (
            <>
              <div className="flex items-center justify-between border-b pb-3">
                <div className="flex items-center gap-4">
                  <span className="text-sm text-muted-foreground">
                    {vehiclesData.total} vehicles with images
                  </span>
                  <Button variant="ghost" size="sm" onClick={handleSelectAll} data-testid="button-select-all">
                    Select All
                  </Button>
                  <Button variant="ghost" size="sm" onClick={handleSelectNone} data-testid="button-select-none">
                    Select None
                  </Button>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{selectedVehicles.size} selected</Badge>
                  <Button 
                    size="sm" 
                    disabled={selectedVehicles.size === 0 || analyzeMutation.isPending}
                    onClick={handleAnalyzeSelected}
                    data-testid="button-analyze-selected"
                  >
                    {analyzeMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4 mr-2" />
                        Analyze Selected
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {vehiclesData.vehicles.map((vehicle) => {
                  const vehicleAnalysis = analysisResults.get(vehicle.id);
                  const isAnalyzing = analyzingVehicle === vehicle.id;
                  
                  return (
                    <Card 
                      key={vehicle.id} 
                      className={`overflow-hidden ${selectedVehicles.has(vehicle.id) ? 'ring-2 ring-primary' : ''}`}
                    >
                      <CardHeader className="p-3 pb-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2">
                            <Checkbox
                              checked={selectedVehicles.has(vehicle.id)}
                              onCheckedChange={() => toggleVehicleSelection(vehicle.id)}
                              data-testid={`checkbox-vehicle-${vehicle.id}`}
                            />
                            <div>
                              <CardTitle className="text-sm font-medium">
                                {vehicle.year} {vehicle.make} {vehicle.model}
                              </CardTitle>
                              {vehicle.floorplan && (
                                <p className="text-xs text-muted-foreground">{vehicle.floorplan}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <Badge variant="outline" className="text-xs">
                              <ImageIcon className="h-3 w-3 mr-1" />
                              {vehicle.imageCount}
                            </Badge>
                            {vehicle.hasAnalysis && (
                              <Badge variant="secondary" className="text-xs">
                                <CheckCircle2 className="h-3 w-3" />
                              </Badge>
                            )}
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="p-3 pt-0 space-y-2">
                        <div className="flex gap-1 overflow-x-auto pb-1">
                          {vehicle.imageUrls.slice(0, 6).map((url, idx) => {
                            const analysis = vehicleAnalysis?.get(url);
                            return (
                              <div key={idx} className="relative flex-shrink-0">
                                <img
                                  src={getOptimizedImageUrl(url, 'thumbnail')}
                                  alt={`Image ${idx + 1}`}
                                  className="w-20 h-15 object-cover rounded border"
                                  loading="lazy"
                                />
                                <div className="absolute top-0.5 left-0.5 bg-black/70 text-white text-xs px-1 rounded">
                                  {idx + 1}
                                </div>
                                {analysis && (
                                  <div className={`absolute top-0.5 right-0.5 ${getScoreColor(analysis.score)} text-white text-xs px-1 rounded font-bold`}>
                                    {analysis.score}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                          {vehicle.imageCount > 6 && (
                            <div className="flex-shrink-0 w-20 h-15 bg-muted rounded border flex items-center justify-center text-xs text-muted-foreground">
                              +{vehicle.imageCount - 6} more
                            </div>
                          )}
                        </div>

                        {vehicleAnalysis && vehicleAnalysis.size > 0 && (
                          <div className="text-xs space-y-1 pt-1 border-t">
                            {Array.from(vehicleAnalysis.entries()).slice(0, 3).map(([url, result], idx) => (
                              <div key={url} className="flex items-center gap-1 text-muted-foreground">
                                <span className="font-medium">#{idx + 1}:</span>
                                <Badge variant={result.isExteriorShot ? "default" : "secondary"} className="text-xs py-0">
                                  {result.isExteriorShot ? "Ext" : "Int"}
                                </Badge>
                                <span>{result.angle}</span>
                                {result.isBlurry && <AlertCircle className="h-3 w-3 text-red-500" />}
                              </div>
                            ))}
                          </div>
                        )}

                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full"
                          disabled={isAnalyzing || analyzeMutation.isPending}
                          onClick={() => analyzeMutation.mutate({ vehicleId: vehicle.id, imageUrls: vehicle.imageUrls })}
                          data-testid={`button-analyze-${vehicle.id}`}
                        >
                          {isAnalyzing ? (
                            <>
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              Analyzing...
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-4 w-4 mr-2" />
                              Analyze Images
                            </>
                          )}
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </>
          )}

          {selectedDealerId && vehiclesData?.vehicles?.length === 0 && (
            <div className="py-12 text-center text-muted-foreground">
              No vehicles with images found for this dealer
            </div>
          )}

          {!selectedDealerId && (
            <div className="py-12 text-center text-muted-foreground">
              Select a dealer above to view their vehicles
            </div>
          )}
        </CardContent>
      </Card>
      </div>
    </AdminLayout>
  );
}
