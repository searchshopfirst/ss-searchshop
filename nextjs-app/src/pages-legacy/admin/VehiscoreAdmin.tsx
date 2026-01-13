import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { TrendingUp, Users, Target, Database, RefreshCw, BarChart3, Save, RotateCcw, AlertCircle, Check } from "lucide-react";
import { useLocation } from "wouter";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useToast } from "@/hooks/use-toast";
import { LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

interface SessionStats {
  totalSessions: number;
  completedSessions: number;
  averageScore: number;
  topShopType: string;
  recentSessions: Array<{
    sessionId: string;
    shopType: string;
    resultsCount: number;
    topMatchScore: number;
    createdAt: string;
  }>;
}

interface VehicleStats {
  totalVehicles: number;
  byShopType: Record<string, number>;
  lastSynced: string;
}

interface CompletionTrend {
  date: string;
  total: number;
  completed: number;
  completionRate: number;
}

interface ConversionMetrics {
  totalSessions: number;
  savedSearches: number;
  totalInteractions: number;
  detailViews: number;
  saveRate: number;
  engagementRate: number;
}

interface ScoringCriterion {
  id: string;
  label: string;
  weight: number;
  isHardFilter: boolean;
  tolerance: number;
  enabled: boolean;
  description: string;
}

interface ScoringConfig {
  criteria: ScoringCriterion[];
  featureSynonyms: Record<string, string[]>;
  minimumMatchScore: number;
  maxResults: number;
}

export default function VehiscoreAdmin() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");
  const [localConfig, setLocalConfig] = useState<ScoringConfig | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  const { data: sessionStats, isLoading: loadingSessions } = useQuery<SessionStats>({
    queryKey: ["/api/vehiscore/admin/session-stats"],
  });

  const { data: vehicleStats, isLoading: loadingVehicles } = useQuery<VehicleStats>({
    queryKey: ["/api/vehiscore/admin/vehicle-stats"],
  });

  const { data: completionTrends, isLoading: loadingTrends } = useQuery<{ trends: CompletionTrend[] }>({
    queryKey: ["/api/vehiscore/admin/analytics/completion-trends"],
    enabled: activeTab === "analytics",
  });

  const { data: conversions, isLoading: loadingConversions } = useQuery<ConversionMetrics>({
    queryKey: ["/api/vehiscore/admin/analytics/conversions"],
    enabled: activeTab === "analytics",
  });

  const { data: scoringConfig, isLoading: loadingConfig } = useQuery<ScoringConfig>({
    queryKey: ["/api/vehiscore/admin/scoring-config"],
    enabled: activeTab === "settings",
  });

  // Initialize local config when scoring config loads
  useEffect(() => {
    if (scoringConfig && !localConfig) {
      setLocalConfig(scoringConfig);
      setHasChanges(false);
    }
  }, [scoringConfig, localConfig]);

  // Reset local config when tab changes
  useEffect(() => {
    if (activeTab === "settings" && scoringConfig) {
      setLocalConfig(scoringConfig);
      setHasChanges(false);
    }
  }, [activeTab, scoringConfig]);

  const syncVehiclesMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/vehiscore/admin/sync-vehicles", {});
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Vehicle inventory sync started",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/vehiscore/admin/vehicle-stats"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to sync vehicles",
        variant: "destructive",
      });
    },
  });

  const saveConfigMutation = useMutation({
    mutationFn: async (config: ScoringConfig) => {
      return await apiRequest("PUT", "/api/vehiscore/admin/scoring-config", config);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Scoring configuration saved",
      });
      setHasChanges(false);
      queryClient.invalidateQueries({ queryKey: ["/api/vehiscore/admin/scoring-config"] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error?.message || "Failed to save configuration",
        variant: "destructive",
      });
    },
  });

  const resetConfigMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/vehiscore/admin/scoring-config/reset", {});
    },
    onSuccess: (data: any) => {
      toast({
        title: "Success",
        description: "Configuration reset to defaults",
      });
      setLocalConfig(data.config);
      setHasChanges(false);
      queryClient.invalidateQueries({ queryKey: ["/api/vehiscore/admin/scoring-config"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to reset configuration",
        variant: "destructive",
      });
    },
  });

  // Helper functions to update local config
  const updateCriterionWeight = (id: string, weight: number) => {
    if (!localConfig) return;
    setLocalConfig({
      ...localConfig,
      criteria: localConfig.criteria.map(c => 
        c.id === id ? { ...c, weight } : c
      ),
    });
    setHasChanges(true);
  };

  const updateCriterionEnabled = (id: string, enabled: boolean) => {
    if (!localConfig) return;
    setLocalConfig({
      ...localConfig,
      criteria: localConfig.criteria.map(c => 
        c.id === id ? { ...c, enabled } : c
      ),
    });
    setHasChanges(true);
  };

  const updateCriterionTolerance = (id: string, tolerance: number) => {
    if (!localConfig) return;
    setLocalConfig({
      ...localConfig,
      criteria: localConfig.criteria.map(c => 
        c.id === id ? { ...c, tolerance } : c
      ),
    });
    setHasChanges(true);
  };

  const updateMinimumMatchScore = (minimumMatchScore: number) => {
    if (!localConfig) return;
    setLocalConfig({ ...localConfig, minimumMatchScore });
    setHasChanges(true);
  };

  const updateMaxResults = (maxResults: number) => {
    if (!localConfig) return;
    setLocalConfig({ ...localConfig, maxResults });
    setHasChanges(true);
  };

  // Calculate total weight of enabled criteria
  const totalWeight = localConfig?.criteria
    .filter(c => c.enabled)
    .reduce((sum, c) => sum + c.weight, 0) || 0;

  const completionRate = sessionStats
    ? Math.round((sessionStats.completedSessions / Math.max(sessionStats.totalSessions, 1)) * 100)
    : 0;

  const handleModuleChange = (moduleId: string, subpageId?: string) => {
    if (moduleId === "vehiscore") {
      return;
    }
    const url = subpageId 
      ? `/admin?module=${moduleId}&subpage=${subpageId}`
      : `/admin?module=${moduleId}`;
    setLocation(url);
  };

  return (
    <AdminLayout
      currentModule="vehiscore"
      onModuleChange={handleModuleChange}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold mb-2">Vehiscore™ Management</h1>
          <p className="text-muted-foreground">
            Monitor quiz sessions, manage vehicle inventory, and configure AI matching settings
          </p>
        </div>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <ScrollArea className="w-full mb-6">
              <TabsList className="inline-flex w-auto md:grid md:w-full md:grid-cols-5">
                <TabsTrigger value="overview" data-testid="tab-overview" className="whitespace-nowrap flex-shrink-0">
                  <TrendingUp className="w-4 h-4 mr-2" />
                  Overview
                </TabsTrigger>
                <TabsTrigger value="sessions" data-testid="tab-sessions" className="whitespace-nowrap flex-shrink-0">
                  <Users className="w-4 h-4 mr-2" />
                  Sessions
                </TabsTrigger>
                <TabsTrigger value="inventory" data-testid="tab-inventory" className="whitespace-nowrap flex-shrink-0">
                  <Database className="w-4 h-4 mr-2" />
                  Inventory
                </TabsTrigger>
                <TabsTrigger value="settings" data-testid="tab-settings" className="whitespace-nowrap flex-shrink-0">
                  <Target className="w-4 h-4 mr-2" />
                  Settings
                </TabsTrigger>
                <TabsTrigger value="analytics" data-testid="tab-analytics" className="whitespace-nowrap flex-shrink-0">
                  <BarChart3 className="w-4 h-4 mr-2" />
                  Analytics
                </TabsTrigger>
              </TabsList>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>

            <TabsContent value="overview" className="space-y-6">
              <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardDescription>Total Sessions</CardDescription>
                    {loadingSessions ? (
                      <Skeleton className="h-8 w-20" />
                    ) : (
                      <CardTitle className="text-3xl" data-testid="text-total-sessions">
                        {sessionStats?.totalSessions || 0}
                      </CardTitle>
                    )}
                  </CardHeader>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardDescription>Completion Rate</CardDescription>
                    {loadingSessions ? (
                      <Skeleton className="h-8 w-20" />
                    ) : (
                      <CardTitle className="text-3xl" data-testid="text-completion-rate">
                        {completionRate}%
                      </CardTitle>
                    )}
                  </CardHeader>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardDescription>Avg Match Score</CardDescription>
                    {loadingSessions ? (
                      <Skeleton className="h-8 w-20" />
                    ) : (
                      <CardTitle className="text-3xl" data-testid="text-avg-score">
                        {Math.round(sessionStats?.averageScore || 0)}%
                      </CardTitle>
                    )}
                  </CardHeader>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardDescription>Total Vehicles</CardDescription>
                    {loadingVehicles ? (
                      <Skeleton className="h-8 w-20" />
                    ) : (
                      <CardTitle className="text-3xl" data-testid="text-total-vehicles">
                        {vehicleStats?.totalVehicles || 0}
                      </CardTitle>
                    )}
                  </CardHeader>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="sessions">
              <Card>
                <CardHeader>
                  <CardTitle>Recent Quiz Sessions</CardTitle>
                  <CardDescription>Latest user quiz completions and results</CardDescription>
                </CardHeader>
                <CardContent>
                  {loadingSessions ? (
                    <div className="space-y-3">
                      {[1, 2, 3, 4, 5].map((i) => (
                        <Skeleton key={i} className="h-12 w-full" />
                      ))}
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Session ID</TableHead>
                          <TableHead>Shop Type</TableHead>
                          <TableHead>Results</TableHead>
                          <TableHead>Top Score</TableHead>
                          <TableHead>Created</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sessionStats?.recentSessions.map((session) => (
                          <TableRow key={session.sessionId} data-testid={`row-session-${session.sessionId}`}>
                            <TableCell className="font-mono text-xs">
                              {session.sessionId.substring(0, 8)}...
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline">{session.shopType.toUpperCase()}</Badge>
                            </TableCell>
                            <TableCell>{session.resultsCount}</TableCell>
                            <TableCell>
                              <span className="font-bold">{session.topMatchScore}%</span>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {new Date(session.createdAt).toLocaleDateString()}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="inventory">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>Vehicle Inventory</CardTitle>
                      <CardDescription>
                        Manage Vehiscore vehicle database
                        {vehicleStats?.lastSynced && (
                          <span className="block mt-1 text-xs">
                            Last synced: {new Date(vehicleStats.lastSynced).toLocaleString()}
                          </span>
                        )}
                      </CardDescription>
                    </div>
                    <Button
                      onClick={() => syncVehiclesMutation.mutate()}
                      disabled={syncVehiclesMutation.isPending}
                      data-testid="button-sync-vehicles"
                    >
                      <RefreshCw className={`mr-2 w-4 h-4 ${syncVehiclesMutation.isPending ? 'animate-spin' : ''}`} />
                      Sync Vehicles
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {loadingVehicles ? (
                    <Skeleton className="h-48 w-full" />
                  ) : (
                    <div className="grid md:grid-cols-2 gap-4">
                      {Object.entries(vehicleStats?.byShopType || {}).map(([shopType, count]) => (
                        <div
                          key={shopType}
                          className="flex items-center justify-between p-4 border rounded-lg"
                          data-testid={`stat-shop-${shopType}`}
                        >
                          <span className="font-medium capitalize">{shopType}</span>
                          <Badge variant="secondary">{count} vehicles</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="settings" className="space-y-6">
              {loadingConfig ? (
                <div className="space-y-4">
                  <Skeleton className="h-32 w-full" />
                  <Skeleton className="h-64 w-full" />
                </div>
              ) : localConfig ? (
                <>
                  {/* Weight Summary Banner */}
                  <Card className={totalWeight >= 90 && totalWeight <= 110 ? "border-green-500/50" : "border-orange-500/50"}>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          {totalWeight >= 90 && totalWeight <= 110 ? (
                            <Check className="w-5 h-5 text-green-500" />
                          ) : (
                            <AlertCircle className="w-5 h-5 text-orange-500" />
                          )}
                          <CardTitle className="text-lg">Total Weight: {totalWeight}%</CardTitle>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => resetConfigMutation.mutate()}
                            disabled={resetConfigMutation.isPending}
                            data-testid="button-reset-config"
                          >
                            <RotateCcw className="w-4 h-4 mr-2" />
                            Reset to Defaults
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => localConfig && saveConfigMutation.mutate(localConfig)}
                            disabled={!hasChanges || saveConfigMutation.isPending}
                            data-testid="button-save-config"
                          >
                            <Save className="w-4 h-4 mr-2" />
                            Save Changes
                          </Button>
                        </div>
                      </div>
                      {totalWeight < 90 || totalWeight > 110 ? (
                        <CardDescription className="text-orange-600">
                          Total weight should be around 100%. Adjust weights so enabled criteria sum to approximately 100%.
                        </CardDescription>
                      ) : (
                        <CardDescription>
                          Weights are balanced. Each criterion contributes to the final match score.
                        </CardDescription>
                      )}
                    </CardHeader>
                  </Card>

                  {/* Scoring Criteria */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Scoring Criteria Weights</CardTitle>
                      <CardDescription>
                        Adjust how much each criterion affects the final match score. Hard filters must be passed before a vehicle is scored.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {localConfig.criteria.map((criterion) => (
                        <div 
                          key={criterion.id} 
                          className={`p-4 border rounded-lg space-y-4 ${!criterion.enabled ? 'opacity-50' : ''}`}
                          data-testid={`criterion-${criterion.id}`}
                        >
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center gap-3">
                              <Switch
                                checked={criterion.enabled}
                                onCheckedChange={(checked) => updateCriterionEnabled(criterion.id, checked)}
                                data-testid={`switch-${criterion.id}`}
                              />
                              <div>
                                <Label className="text-base font-medium">{criterion.label}</Label>
                                <p className="text-sm text-muted-foreground">{criterion.description}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {criterion.isHardFilter && (
                                <Badge variant="secondary">Hard Filter</Badge>
                              )}
                              <Badge variant="outline" className="text-lg font-bold min-w-[60px] justify-center">
                                {criterion.weight}%
                              </Badge>
                            </div>
                          </div>

                          {criterion.enabled && (
                            <div className="space-y-4">
                              {/* Weight Slider */}
                              <div className="space-y-2">
                                <Label className="text-sm">Weight</Label>
                                <div className="flex items-center gap-4">
                                  <Slider
                                    value={[criterion.weight]}
                                    onValueChange={([value]) => updateCriterionWeight(criterion.id, value)}
                                    min={0}
                                    max={50}
                                    step={5}
                                    className="flex-1"
                                    data-testid={`slider-weight-${criterion.id}`}
                                  />
                                  <Input
                                    type="number"
                                    value={criterion.weight}
                                    onChange={(e) => updateCriterionWeight(criterion.id, parseInt(e.target.value) || 0)}
                                    className="w-20"
                                    min={0}
                                    max={100}
                                    data-testid={`input-weight-${criterion.id}`}
                                  />
                                </div>
                              </div>

                              {/* Tolerance Input (for hard filters) */}
                              {criterion.isHardFilter && criterion.tolerance > 0 && (
                                <div className="space-y-2">
                                  <Label className="text-sm">Tolerance (±%)</Label>
                                  <div className="flex items-center gap-4">
                                    <Slider
                                      value={[criterion.tolerance]}
                                      onValueChange={([value]) => updateCriterionTolerance(criterion.id, value)}
                                      min={0}
                                      max={50}
                                      step={5}
                                      className="flex-1"
                                      data-testid={`slider-tolerance-${criterion.id}`}
                                    />
                                    <Input
                                      type="number"
                                      value={criterion.tolerance}
                                      onChange={(e) => updateCriterionTolerance(criterion.id, parseInt(e.target.value) || 0)}
                                      className="w-20"
                                      min={0}
                                      max={100}
                                      data-testid={`input-tolerance-${criterion.id}`}
                                    />
                                  </div>
                                  <p className="text-xs text-muted-foreground">
                                    Vehicles outside ±{criterion.tolerance}% of user preference are excluded
                                  </p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </CardContent>
                  </Card>

                  {/* Global Settings */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Global Settings</CardTitle>
                      <CardDescription>
                        Configure overall matching behavior
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="grid md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label>Minimum Match Score (%)</Label>
                          <div className="flex items-center gap-4">
                            <Slider
                              value={[localConfig.minimumMatchScore]}
                              onValueChange={([value]) => updateMinimumMatchScore(value)}
                              min={0}
                              max={80}
                              step={5}
                              className="flex-1"
                              data-testid="slider-min-score"
                            />
                            <Input
                              type="number"
                              value={localConfig.minimumMatchScore}
                              onChange={(e) => updateMinimumMatchScore(parseInt(e.target.value) || 0)}
                              className="w-20"
                              min={0}
                              max={100}
                              data-testid="input-min-score"
                            />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Vehicles scoring below {localConfig.minimumMatchScore}% won't appear in results
                          </p>
                        </div>

                        <div className="space-y-2">
                          <Label>Maximum Results</Label>
                          <div className="flex items-center gap-4">
                            <Slider
                              value={[localConfig.maxResults]}
                              onValueChange={([value]) => updateMaxResults(value)}
                              min={5}
                              max={50}
                              step={5}
                              className="flex-1"
                              data-testid="slider-max-results"
                            />
                            <Input
                              type="number"
                              value={localConfig.maxResults}
                              onChange={(e) => updateMaxResults(parseInt(e.target.value) || 10)}
                              className="w-20"
                              min={1}
                              max={100}
                              data-testid="input-max-results"
                            />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Show up to {localConfig.maxResults} best matches to users
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </>
              ) : (
                <Card>
                  <CardContent className="py-8">
                    <p className="text-center text-muted-foreground">
                      Failed to load scoring configuration
                    </p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="analytics" className="space-y-6">
              <div className="grid md:grid-cols-3 gap-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardDescription>Save Rate</CardDescription>
                    {loadingConversions ? (
                      <Skeleton className="h-8 w-20" />
                    ) : (
                      <CardTitle className="text-3xl" data-testid="text-save-rate">
                        {conversions?.saveRate.toFixed(1) || 0}%
                      </CardTitle>
                    )}
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      {conversions?.savedSearches || 0} saved out of {conversions?.totalSessions || 0} sessions
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardDescription>Engagement Rate</CardDescription>
                    {loadingConversions ? (
                      <Skeleton className="h-8 w-20" />
                    ) : (
                      <CardTitle className="text-3xl" data-testid="text-engagement-rate">
                        {conversions?.engagementRate.toFixed(1) || 0}%
                      </CardTitle>
                    )}
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      {conversions?.totalInteractions || 0} total interactions
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardDescription>Detail Views</CardDescription>
                    {loadingConversions ? (
                      <Skeleton className="h-8 w-20" />
                    ) : (
                      <CardTitle className="text-3xl" data-testid="text-detail-views">
                        {conversions?.detailViews || 0}
                      </CardTitle>
                    )}
                  </CardHeader>
                  <CardContent>
                    <p className="text-xs text-muted-foreground">
                      Vehicle detail page clicks
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>Completion Trends (Last 30 Days)</CardTitle>
                  <CardDescription>
                    Daily quiz completion rates over time
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {loadingTrends ? (
                    <Skeleton className="h-80 w-full" />
                  ) : (completionTrends?.trends && completionTrends.trends.length > 0) ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={completionTrends.trends}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis 
                          dataKey="date" 
                          className="text-xs"
                          tick={{ fill: 'hsl(var(--foreground))' }}
                        />
                        <YAxis 
                          className="text-xs"
                          tick={{ fill: 'hsl(var(--foreground))' }}
                        />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: 'hsl(var(--card))',
                            border: '1px solid hsl(var(--border))',
                            borderRadius: '8px',
                          }}
                        />
                        <Legend />
                        <Line 
                          type="monotone" 
                          dataKey="total" 
                          stroke="hsl(var(--primary))" 
                          strokeWidth={2}
                          name="Total Sessions"
                        />
                        <Line 
                          type="monotone" 
                          dataKey="completed" 
                          stroke="hsl(var(--chart-2))" 
                          strokeWidth={2}
                          name="Completed"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-muted-foreground text-center py-8">
                      No trend data available yet
                    </p>
                  )}
                </CardContent>
              </Card>

              <div className="grid md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Conversion Funnel</CardTitle>
                    <CardDescription>
                      User journey from quiz to interaction
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {loadingConversions ? (
                      <Skeleton className="h-64 w-full" />
                    ) : conversions ? (
                      <ResponsiveContainer width="100%" height={250}>
                        <PieChart>
                          <Pie
                            data={[
                              { name: 'Saved Searches', value: conversions.savedSearches },
                              { name: 'Detail Views', value: conversions.detailViews },
                              { name: 'Other Interactions', value: Math.max(0, conversions.totalInteractions - conversions.detailViews) },
                            ]}
                            cx="50%"
                            cy="50%"
                            labelLine={false}
                            label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                            outerRadius={80}
                            fill="hsl(var(--primary))"
                            dataKey="value"
                          >
                            {[
                              'hsl(var(--chart-1))',
                              'hsl(var(--chart-2))',
                              'hsl(var(--chart-3))',
                            ].map((color, index) => (
                              <Cell key={`cell-${index}`} fill={color} />
                            ))}
                          </Pie>
                          <Tooltip 
                            contentStyle={{ 
                              backgroundColor: 'hsl(var(--card))',
                              border: '1px solid hsl(var(--border))',
                              borderRadius: '8px',
                            }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <p className="text-muted-foreground text-center py-8">
                        No conversion data available yet
                      </p>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Session Overview</CardTitle>
                    <CardDescription>
                      Quiz session statistics
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between p-3 border rounded-lg">
                      <span className="text-sm font-medium">Total Sessions</span>
                      <Badge variant="secondary" data-testid="badge-total-sessions">
                        {conversions?.totalSessions || 0}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between p-3 border rounded-lg">
                      <span className="text-sm font-medium">Saved Searches</span>
                      <Badge variant="secondary" data-testid="badge-saved-searches">
                        {conversions?.savedSearches || 0}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between p-3 border rounded-lg">
                      <span className="text-sm font-medium">Total Interactions</span>
                      <Badge variant="secondary" data-testid="badge-total-interactions">
                        {conversions?.totalInteractions || 0}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between p-3 border rounded-lg">
                      <span className="text-sm font-medium">Detail Page Views</span>
                      <Badge variant="secondary" data-testid="badge-detail-views">
                        {conversions?.detailViews || 0}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>
          </Tabs>
      </div>
    </AdminLayout>
  );
}
