import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Loader2, FileQuestion, Image, FileCode, Box, Trash2, AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface AssetLoadingMetrics {
  total404Count: number;
  by404Type: {
    image: number;
    css: number;
    js: number;
    "vite-chunk": number;
    component: number;
    other: number;
  };
  topMissingAssets: Array<{
    path: string;
    type: string;
    count: number;
    firstSeen: string;
    lastSeen: string;
  }>;
  viteChunkErrors: number;
  imageErrors: number;
  cssErrors: number;
  componentErrors: number;
  recentErrors: Array<{
    path: string;
    type: string;
    timestamp: string;
  }>;
}

export function AssetLoadingMonitor() {
  const [timeRange, setTimeRange] = useState<'hour' | 'day' | 'week'>('day');
  const { toast } = useToast();
  
  const { data, isLoading, refetch } = useQuery<AssetLoadingMetrics>({
    queryKey: ["/api/admin/asset-loading", { timeRange }],
    refetchInterval: 30000, // Auto-refresh every 30 seconds
  });

  const clearHistoryMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/admin/asset-loading/clear");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/asset-loading"] });
      toast({
        title: "History Cleared",
        description: "Asset 404 tracking history has been cleared",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to clear asset 404 history",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) return null;

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'image': return <Image className="w-4 h-4 text-blue-500" />;
      case 'css': return <FileCode className="w-4 h-4 text-purple-500" />;
      case 'vite-chunk': return <Box className="w-4 h-4 text-orange-500" />;
      case 'component': return <FileCode className="w-4 h-4 text-green-500" />;
      default: return <FileQuestion className="w-4 h-4 text-gray-500" />;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'image': return 'default';
      case 'css': return 'secondary';
      case 'vite-chunk': return 'destructive';
      case 'component': return 'outline';
      default: return 'outline';
    }
  };

  const getSeverity = () => {
    if (data.viteChunkErrors > 50) return 'high';
    if (data.total404Count > 100) return 'medium';
    return 'low';
  };

  const severity = getSeverity();

  return (
    <div className="space-y-6" data-testid="asset-loading-monitor">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Asset Loading Monitor</h3>
          <p className="text-sm text-muted-foreground">Track missing images, CSS, JS files, and Vite dependencies</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={timeRange} onValueChange={(value: any) => setTimeRange(value)}>
            <SelectTrigger className="w-40" data-testid="select-time-range">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hour">Last Hour</SelectItem>
              <SelectItem value="day">Last 24 Hours</SelectItem>
              <SelectItem value="week">Last Week</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            onClick={() => clearHistoryMutation.mutate()}
            disabled={clearHistoryMutation.isPending}
            data-testid="button-clear-history"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            Clear History
          </Button>
        </div>
      </div>

      {/* Severity Alert */}
      {severity === 'high' && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertTitle>High Asset Error Rate</AlertTitle>
          <AlertDescription>
            Detected {data.viteChunkErrors} Vite dependency errors. Consider clearing your Vite cache by deleting node_modules/.vite directory.
          </AlertDescription>
        </Alert>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card data-testid="card-total-404s">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total 404s</CardTitle>
            <FileQuestion className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.total404Count}</div>
            <p className="text-xs text-muted-foreground">Missing assets</p>
          </CardContent>
        </Card>

        <Card data-testid="card-image-errors">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Image Errors</CardTitle>
            <Image className="w-4 h-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{data.imageErrors}</div>
            <p className="text-xs text-muted-foreground">PNG, JPG, SVG files</p>
          </CardContent>
        </Card>

        <Card data-testid="card-vite-chunks">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Vite Chunks</CardTitle>
            <Box className="w-4 h-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{data.viteChunkErrors}</div>
            <p className="text-xs text-muted-foreground">Dependency modules</p>
          </CardContent>
        </Card>

        <Card data-testid="card-component-errors">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Component/CSS</CardTitle>
            <FileCode className="w-4 h-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">{data.componentErrors + data.cssErrors}</div>
            <p className="text-xs text-muted-foreground">Source files</p>
          </CardContent>
        </Card>
      </div>

      {/* Error Distribution */}
      <Card>
        <CardHeader>
          <CardTitle>Error Distribution by Type</CardTitle>
          <CardDescription>Breakdown of 404 errors by asset type</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            {Object.entries(data.by404Type).map(([type, count]) => (
              count > 0 && (
                <div key={type} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-3">
                    {getTypeIcon(type)}
                    <div>
                      <p className="text-sm font-medium capitalize">{type === 'vite-chunk' ? 'Vite Chunks' : type}</p>
                      <p className="text-2xl font-bold">{count}</p>
                    </div>
                  </div>
                </div>
              )
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Top Missing Assets */}
      {data.topMissingAssets.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Most Frequent Missing Assets</CardTitle>
            <CardDescription>Assets that generated the most 404 errors</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Asset Path</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Count</TableHead>
                  <TableHead>First Seen</TableHead>
                  <TableHead>Last Seen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.topMissingAssets.map((asset, index) => (
                  <TableRow key={index}>
                    <TableCell className="font-mono text-xs max-w-md truncate" title={asset.path}>
                      {asset.path}
                    </TableCell>
                    <TableCell>
                      <Badge variant={getTypeColor(asset.type) as any}>
                        <span className="flex items-center gap-1">
                          {getTypeIcon(asset.type)}
                          {asset.type}
                        </span>
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{asset.count}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(asset.firstSeen).toLocaleTimeString()}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(asset.lastSeen).toLocaleTimeString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Recent Errors */}
      {data.recentErrors.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Recent 404 Errors</CardTitle>
            <CardDescription>Latest asset loading failures (last 50)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {data.recentErrors.map((error, index) => (
                <div key={index} className="flex items-start gap-3 p-2 border rounded text-sm hover-elevate">
                  {getTypeIcon(error.type)}
                  <div className="flex-1 min-w-0">
                    <p className="font-mono text-xs truncate" title={error.path}>{error.path}</p>
                    <p className="text-xs text-muted-foreground">{new Date(error.timestamp).toLocaleString()}</p>
                  </div>
                  <Badge variant={getTypeColor(error.type) as any} className="flex-shrink-0">
                    {error.type}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {data.total404Count === 0 && (
        <Card>
          <CardContent className="text-center py-12">
            <FileQuestion className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <p className="text-lg font-medium mb-2">No Asset 404s Detected</p>
            <p className="text-sm text-muted-foreground">All assets are loading successfully</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
