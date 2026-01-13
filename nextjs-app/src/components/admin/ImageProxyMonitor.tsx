import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Loader2, Image, Shield, AlertTriangle, HardDrive, Zap, Clock, TrendingUp } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { formatDistanceToNow } from "date-fns";

interface ImageProxyStats {
  cacheHits: number;
  cacheMisses: number;
  cacheHitRate: number;
  ssrfBlocked: number;
  fetchErrors: number;
  totalRequests: number;
  totalBytesServedMB: number;
  avgProcessingTimeMs: number;
  recentErrors: Array<{ url: string; error: string; timestamp: string }>;
  topBlockedDomains: Array<{ domain: string; count: number }>;
  diskCache: {
    fileCount: number;
    sizeMB: number;
  };
}

export function ImageProxyMonitor() {
  const { data, isLoading, refetch } = useQuery<ImageProxyStats>({
    queryKey: ["/api/admin/image-proxy-stats"],
    refetchInterval: 10000,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) return null;

  const getHitRateColor = (rate: number) => {
    if (rate >= 80) return "text-green-600 dark:text-green-400";
    if (rate >= 50) return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  };

  return (
    <div className="space-y-6" data-testid="image-proxy-monitor">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Image Proxy Monitor</h3>
          <p className="text-sm text-muted-foreground">
            Monitor image caching, security blocks, and performance for dealer inventory images
          </p>
        </div>
        <Badge variant="outline" className="gap-1">
          <Image className="w-3 h-3" />
          Live Stats
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card data-testid="card-cache-hit-rate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cache Hit Rate</CardTitle>
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getHitRateColor(data.cacheHitRate)}`}>
              {data.cacheHitRate}%
            </div>
            <Progress value={data.cacheHitRate} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-2">
              {data.cacheHits.toLocaleString()} hits / {data.cacheMisses.toLocaleString()} misses
            </p>
          </CardContent>
        </Card>

        <Card data-testid="card-ssrf-blocked">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">SSRF Blocked</CardTitle>
            <Shield className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${(data.ssrfBlocked || 0) > 0 ? 'text-orange-600 dark:text-orange-400' : 'text-green-600 dark:text-green-400'}`}>
              {(data.ssrfBlocked || 0).toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Malicious URL attempts blocked
            </p>
          </CardContent>
        </Card>

        <Card data-testid="card-processing-time">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Processing</CardTitle>
            <Clock className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {data.avgProcessingTimeMs}ms
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {data.totalRequests.toLocaleString()} total requests
            </p>
          </CardContent>
        </Card>

        <Card data-testid="card-disk-cache">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Disk Cache</CardTitle>
            <HardDrive className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {data.diskCache?.sizeMB ?? 0} MB
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              {(data.diskCache?.fileCount ?? 0).toLocaleString()} cached images
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {(data.ssrfBlocked || 0) > 0 && (data.topBlockedDomains || []).length > 0 && (
          <Card data-testid="card-blocked-domains">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-orange-500" />
                Blocked Domains
              </CardTitle>
              <CardDescription>Domains attempting to access internal resources</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Domain</TableHead>
                    <TableHead className="text-right">Attempts</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.topBlockedDomains.map((item, index) => (
                    <TableRow key={index} data-testid={`row-blocked-domain-${index}`}>
                      <TableCell className="font-mono text-sm">{item.domain}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant="destructive">{item.count}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {data.recentErrors.length > 0 && (
          <Card data-testid="card-recent-errors">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-yellow-500" />
                Recent Errors
              </CardTitle>
              <CardDescription>Failed image fetches and processing errors</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-64 overflow-y-auto">
                {data.recentErrors.map((error, index) => (
                  <div key={index} className="border-b pb-2 last:border-0" data-testid={`row-error-${index}`}>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="text-xs">
                        {error.error}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(error.timestamp), { addSuffix: true })}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate mt-1" title={error.url}>
                      {error.url}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {data.fetchErrors === 0 && data.ssrfBlocked === 0 && (
        <Alert>
          <Zap className="h-4 w-4" />
          <AlertTitle>All Systems Normal</AlertTitle>
          <AlertDescription>
            Image proxy is functioning correctly with no security blocks or errors.
            {data.totalBytesServedMB > 0 && ` Served ${data.totalBytesServedMB} MB of optimized images.`}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
