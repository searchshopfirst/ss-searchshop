import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Loader2, Database, TrendingUp, Clock, HardDrive, AlertTriangle, Zap } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface CacheStats {
  keys: number;
  hits: number;
  misses: number;
  ksize: number;
  vsize?: number;
}

interface AllCacheStats {
  vehicleSearch: CacheStats;
  vehicleDetail: CacheStats;
  filterOptions: CacheStats;
  dealer: CacheStats;
  ipGeolocation: CacheStats;
  autocomplete: CacheStats;
  stats: CacheStats;
  reviewAggregation: CacheStats;
}

interface EndpointMetrics {
  path: string;
  method: string;
  avgResponseTime: number;
  maxResponseTime: number;
  minResponseTime: number;
  callCount: number;
  lastCalled: string;
  slowCallCount: number;
  isCached: boolean;
  cachingRecommendation?: string;
}

interface CachingRecommendationsData {
  recommendations: EndpointMetrics[];
  totalEndpoints: number;
  monitoredSince: string;
}

export function CacheMonitor() {
  const { data, isLoading, refetch } = useQuery<{ stats: AllCacheStats }>({
    queryKey: ["/api/admin/cache-stats"],
    refetchInterval: 5000, // Auto-refresh every 5 seconds
  });
  
  const { data: recommendationsData, isLoading: recommendationsLoading } = useQuery<CachingRecommendationsData>({
    queryKey: ["/api/admin/caching-recommendations"],
    refetchInterval: 10000, // Auto-refresh every 10 seconds
  });

  const calculateHitRate = (hits: number, misses: number): number => {
    const total = hits + misses;
    if (total === 0) return 0;
    return Math.round((hits / total) * 100);
  };

  const formatNumber = (num: number): string => {
    return new Intl.NumberFormat().format(num);
  };

  const getCacheMetadata = (cacheName: string) => {
    const metadata: Record<string, { name: string; description: string; ttl: string; icon: React.ReactNode }> = {
      vehicleSearch: {
        name: "Vehicle Search",
        description: "Search results caching",
        ttl: "5 minutes",
        icon: <Database className="w-4 h-4" />,
      },
      vehicleDetail: {
        name: "Vehicle Details",
        description: "Individual vehicle page data",
        ttl: "10 minutes",
        icon: <Database className="w-4 h-4" />,
      },
      filterOptions: {
        name: "Filter Options",
        description: "Types, makes, models dropdown data",
        ttl: "30 minutes",
        icon: <Database className="w-4 h-4" />,
      },
      dealer: {
        name: "Dealers",
        description: "Dealer listings and featured dealers",
        ttl: "10 minutes",
        icon: <Database className="w-4 h-4" />,
      },
      ipGeolocation: {
        name: "IP Geolocation",
        description: "User location detection (protects API rate limits)",
        ttl: "24 hours",
        icon: <TrendingUp className="w-4 h-4" />,
      },
      autocomplete: {
        name: "Autocomplete",
        description: "Search suggestions for makes, models, floorplans",
        ttl: "10 minutes",
        icon: <TrendingUp className="w-4 h-4" />,
      },
      stats: {
        name: "Platform Stats",
        description: "Homepage statistics and inventory counts",
        ttl: "5 minutes",
        icon: <TrendingUp className="w-4 h-4" />,
      },
      reviewAggregation: {
        name: "Review Aggregation",
        description: "AI-powered review summaries (expensive)",
        ttl: "6 hours",
        icon: <HardDrive className="w-4 h-4" />,
      },
    };

    return metadata[cacheName] || {
      name: cacheName,
      description: "Unknown cache",
      ttl: "Unknown",
      icon: <Database className="w-4 h-4" />,
    };
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Cache Monitor</CardTitle>
          <CardDescription>Loading cache statistics...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  const cacheStats = data?.stats;
  if (!cacheStats) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Cache Monitor</CardTitle>
          <CardDescription>No cache statistics available</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  // Calculate totals
  const totalKeys = Object.values(cacheStats).reduce((sum, cache) => sum + cache.keys, 0);
  const totalHits = Object.values(cacheStats).reduce((sum, cache) => sum + cache.hits, 0);
  const totalMisses = Object.values(cacheStats).reduce((sum, cache) => sum + cache.misses, 0);
  const overallHitRate = calculateHitRate(totalHits, totalMisses);

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Cache Keys</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatNumber(totalKeys)}</div>
            <p className="text-xs text-muted-foreground mt-1">Across {Object.keys(cacheStats).length} caches</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Cache Hits</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{formatNumber(totalHits)}</div>
            <p className="text-xs text-muted-foreground mt-1">Served from cache</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Cache Misses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{formatNumber(totalMisses)}</div>
            <p className="text-xs text-muted-foreground mt-1">Database queries</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Overall Hit Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overallHitRate}%</div>
            <Progress value={overallHitRate} className="h-2 mt-2" />
          </CardContent>
        </Card>
      </div>

      {/* Detailed Cache Statistics */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Cache Performance by Type</CardTitle>
              <CardDescription>
                Real-time cache statistics - Auto-refreshes every 5 seconds
              </CardDescription>
            </div>
            <Badge variant="outline" className="gap-1">
              <Clock className="w-3 h-3" />
              Live
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cache Type</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>TTL</TableHead>
                <TableHead className="text-right">Keys</TableHead>
                <TableHead className="text-right">Hits</TableHead>
                <TableHead className="text-right">Misses</TableHead>
                <TableHead className="text-right">Hit Rate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Object.entries(cacheStats).map(([cacheName, stats]) => {
                const metadata = getCacheMetadata(cacheName);
                const hitRate = calculateHitRate(stats.hits, stats.misses);
                const isHighPerformance = hitRate >= 80;
                const isMediumPerformance = hitRate >= 50 && hitRate < 80;

                return (
                  <TableRow key={cacheName} data-testid={`cache-row-${cacheName}`}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        {metadata.icon}
                        {metadata.name}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {metadata.description}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">
                        {metadata.ttl}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {formatNumber(stats.keys)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-green-600">
                      {formatNumber(stats.hits)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-orange-600">
                      {formatNumber(stats.misses)}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <span className="font-mono font-semibold">{hitRate}%</span>
                        <Badge
                          variant={
                            isHighPerformance
                              ? "default"
                              : isMediumPerformance
                              ? "secondary"
                              : "outline"
                          }
                          className="min-w-[4rem] justify-center"
                        >
                          {isHighPerformance
                            ? "Excellent"
                            : isMediumPerformance
                            ? "Good"
                            : stats.hits + stats.misses === 0
                            ? "No Data"
                            : "Low"}
                        </Badge>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Caching Recommendations */}
      {!recommendationsLoading && recommendationsData && recommendationsData.recommendations.length > 0 && (
        <Card className="border-orange-500/30 bg-orange-500/5">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-orange-500" />
                <CardTitle>Caching Opportunities Detected</CardTitle>
              </div>
              <Badge variant="outline" className="gap-1">
                <Zap className="w-3 h-3" />
                {recommendationsData.recommendations.length} endpoints
              </Badge>
            </div>
            <CardDescription>
              These endpoints could benefit from caching based on performance monitoring
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Priority</TableHead>
                  <TableHead>Endpoint</TableHead>
                  <TableHead className="text-right">Avg Response</TableHead>
                  <TableHead className="text-right">Calls</TableHead>
                  <TableHead className="text-right">Slow Calls</TableHead>
                  <TableHead>Recommendation</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recommendationsData.recommendations.map((metric, idx) => (
                  <TableRow key={`${metric.method || 'GET'}:${metric.path || 'unknown'}-${idx}`} data-testid={`recommendation-${idx}`}>
                    <TableCell>
                      {metric.cachingRecommendation?.includes('🔴') && (
                        <Badge variant="destructive">High</Badge>
                      )}
                      {metric.cachingRecommendation?.includes('🟡') && (
                        <Badge variant="secondary">Medium</Badge>
                      )}
                      {metric.cachingRecommendation?.includes('🟢') && (
                        <Badge variant="outline">Low</Badge>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">{metric.method}</Badge>
                        {metric.path}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {metric.avgResponseTime}ms
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {metric.callCount}
                    </TableCell>
                    <TableCell className="text-right font-mono text-orange-600">
                      {metric.slowCallCount > 0 ? `${metric.slowCallCount}/${metric.callCount}` : '-'}
                    </TableCell>
                    <TableCell className="text-sm">
                      {metric.cachingRecommendation?.replace(/^[🔴🟡🟢]\s\w+:\s/, '')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            
            <Alert className="mt-4">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>How to Add Caching</AlertTitle>
              <AlertDescription className="text-sm space-y-2 mt-2">
                <p>To cache an endpoint, add these 3 lines to your route handler:</p>
                <pre className="bg-muted p-2 rounded text-xs overflow-x-auto">
{`// 1. Check cache
const cached = cacheService.get('your-cache-key');
if (cached) return res.json(cached);

// 2. Query database/API
const result = await yourExpensiveOperation();

// 3. Cache result
cacheService.set('your-cache-key', result, ttlSeconds);`}
                </pre>
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      )}

      {/* Cache Benefits Info */}
      <Card className="border-blue-500/30 bg-blue-500/5">
        <CardHeader>
          <CardTitle className="text-base">💡 Cache Benefits</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <p className="font-medium mb-1">Performance</p>
              <p className="text-muted-foreground">
                Cache hits serve data instantly without database queries, reducing page load times from seconds to milliseconds.
              </p>
            </div>
            <div>
              <p className="font-medium mb-1">Cost Savings</p>
              <p className="text-muted-foreground">
                Review aggregation cache saves ~95% on AI API costs. IP geolocation cache protects against rate limit overages.
              </p>
            </div>
            <div>
              <p className="font-medium mb-1">Scalability</p>
              <p className="text-muted-foreground">
                Reduces database load by {overallHitRate}%, allowing the platform to handle more concurrent users.
              </p>
            </div>
            <div>
              <p className="font-medium mb-1">User Experience</p>
              <p className="text-muted-foreground">
                Autocomplete and search results appear instantly for cached queries, improving search experience.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
