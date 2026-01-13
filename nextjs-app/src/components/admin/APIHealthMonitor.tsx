import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Loader2, CheckCircle2, AlertTriangle, XCircle, Clock, Activity, TrendingUp, AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface APIHealthMetrics {
  serviceName: string;
  endpoint: string;
  totalCalls: number;
  successCalls: number;
  errorCalls: number;
  avgResponseTime: number;
  maxResponseTime: number;
  minResponseTime: number;
  lastSuccess?: string;
  lastError?: string;
  lastErrorMessage?: string;
  rateLimit?: {
    limit: number;
    used: number;
    resetTime?: string;
  };
  status: 'healthy' | 'degraded' | 'down' | 'unknown';
}

interface ServiceSummary {
  status: 'healthy' | 'degraded' | 'down' | 'unknown';
  totalCalls: number;
  errorRate: number;
  avgResponseTime: number;
}

interface APIHealthData {
  metrics: APIHealthMetrics[];
  summary: Record<string, ServiceSummary>;
}

export function APIHealthMonitor() {
  const { data, isLoading } = useQuery<APIHealthData>({
    queryKey: ["/api/admin/api-health"],
    refetchInterval: 10000, // Auto-refresh every 10 seconds
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) {
    return (
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>No Data</AlertTitle>
        <AlertDescription>
          API health monitoring data is not available yet. External API calls will be tracked automatically.
        </AlertDescription>
      </Alert>
    );
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case 'degraded':
        return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
      case 'down':
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return <Clock className="w-5 h-5 text-gray-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'healthy':
        return <Badge variant="default" className="bg-green-500">Healthy</Badge>;
      case 'degraded':
        return <Badge variant="secondary" className="bg-yellow-500 text-white">Degraded</Badge>;
      case 'down':
        return <Badge variant="destructive">Down</Badge>;
      default:
        return <Badge variant="outline">Unknown</Badge>;
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Never';
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return `${Math.floor(diff / 86400000)}d ago`;
  };

  const getRateLimitPercent = (rateLimit?: { limit: number; used: number }) => {
    if (!rateLimit) return 0;
    return (rateLimit.used / rateLimit.limit) * 100;
  };

  const getRateLimitColor = (percent: number) => {
    if (percent >= 90) return 'text-red-500';
    if (percent >= 75) return 'text-yellow-500';
    return 'text-green-500';
  };

  return (
    <div className="space-y-6" data-testid="api-health-monitor">
      {/* Service Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {Object.entries(data.summary).map(([serviceName, summary]) => (
          <Card key={serviceName} data-testid={`service-summary-${serviceName}`}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {serviceName}
              </CardTitle>
              {getStatusIcon(summary.status)}
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Status</span>
                  {getStatusBadge(summary.status)}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Calls</span>
                  <span className="text-sm font-medium">{summary.totalCalls.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Error Rate</span>
                  <span className={`text-sm font-medium ${
                    summary.errorRate > 0.1 ? 'text-red-500' : 
                    summary.errorRate > 0.05 ? 'text-yellow-500' : 'text-green-500'
                  }`}>
                    {(summary.errorRate * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Avg Response</span>
                  <span className="text-sm font-medium">{summary.avgResponseTime}ms</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Detailed Metrics Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>API Endpoint Details</CardTitle>
              <CardDescription>
                Real-time monitoring of external API dependencies
              </CardDescription>
            </div>
            <Badge variant="outline" className="gap-1">
              <Activity className="w-3 h-3 animate-pulse" />
              Live
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Service</TableHead>
                <TableHead>Endpoint</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Calls</TableHead>
                <TableHead className="text-right">Success Rate</TableHead>
                <TableHead className="text-right">Avg Time</TableHead>
                <TableHead>Last Activity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.metrics.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    No API calls tracked yet. Metrics will appear automatically as external services are used.
                  </TableCell>
                </TableRow>
              ) : (
                data.metrics.map((metric, idx) => {
                  const successRate = metric.totalCalls > 0 
                    ? (metric.successCalls / metric.totalCalls) * 100 
                    : 0;
                  
                  return (
                    <TableRow key={`${metric.serviceName}-${metric.endpoint}`} data-testid={`api-metric-${idx}`}>
                      <TableCell className="font-medium">{metric.serviceName}</TableCell>
                      <TableCell className="font-mono text-sm">{metric.endpoint}</TableCell>
                      <TableCell>{getStatusBadge(metric.status)}</TableCell>
                      <TableCell className="text-right font-mono">
                        <div className="text-sm">{metric.totalCalls}</div>
                        <div className="text-xs text-muted-foreground">
                          {metric.successCalls} ✓ / {metric.errorCalls} ✗
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Progress value={successRate} className="w-16 h-2" />
                          <span className={`text-sm font-medium ${
                            successRate >= 95 ? 'text-green-500' : 
                            successRate >= 70 ? 'text-yellow-500' : 'text-red-500'
                          }`}>
                            {successRate.toFixed(0)}%
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        <div className="text-sm">{metric.avgResponseTime}ms</div>
                        <div className="text-xs text-muted-foreground">
                          {metric.minResponseTime}-{metric.maxResponseTime}ms
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {metric.lastSuccess && (
                            <div className="flex items-center gap-1 text-green-600">
                              <CheckCircle2 className="w-3 h-3" />
                              {formatDate(metric.lastSuccess)}
                            </div>
                          )}
                          {metric.lastError && (
                            <div className="flex items-center gap-1 text-red-600">
                              <XCircle className="w-3 h-3" />
                              {formatDate(metric.lastError)}
                            </div>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Rate Limit Monitoring */}
      {data.metrics.some(m => m.rateLimit) && (
        <Card className="border-orange-500/30 bg-orange-500/5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-orange-500" />
              <CardTitle>Rate Limit Tracking</CardTitle>
            </div>
            <CardDescription>
              Monitor API rate limit usage to prevent service interruptions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {data.metrics
                .filter(m => m.rateLimit)
                .map((metric, idx) => {
                  const percent = getRateLimitPercent(metric.rateLimit);
                  const resetTime = metric.rateLimit?.resetTime 
                    ? new Date(metric.rateLimit.resetTime).toLocaleString()
                    : 'Unknown';
                  
                  return (
                    <div key={`ratelimit-${idx}`} className="space-y-2" data-testid={`rate-limit-${idx}`}>
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{metric.serviceName}</span>
                        <span className={`text-sm font-mono ${getRateLimitColor(percent)}`}>
                          {metric.rateLimit?.used} / {metric.rateLimit?.limit} calls
                        </span>
                      </div>
                      <Progress value={percent} className="h-2" />
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>{percent.toFixed(1)}% used</span>
                        {metric.rateLimit?.resetTime && (
                          <span>Resets: {resetTime}</span>
                        )}
                      </div>
                      {percent >= 90 && (
                        <Alert variant="destructive" className="mt-2">
                          <AlertTriangle className="h-4 w-4" />
                          <AlertTitle>Critical Usage</AlertTitle>
                          <AlertDescription>
                            {metric.serviceName} is nearing rate limit. Consider caching or reducing call frequency.
                          </AlertDescription>
                        </Alert>
                      )}
                    </div>
                  );
                })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Error Details */}
      {data.metrics.some(m => m.lastError) && (
        <Card className="border-red-500/30 bg-red-500/5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-500" />
              <CardTitle>Recent Errors</CardTitle>
            </div>
            <CardDescription>
              Latest error messages from external APIs
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.metrics
                .filter(m => m.lastError)
                .map((metric, idx) => (
                  <div key={`error-${idx}`} className="border-l-4 border-red-500 pl-4 py-2" data-testid={`error-detail-${idx}`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-sm">{metric.serviceName} - {metric.endpoint}</span>
                      <span className="text-xs text-muted-foreground">{formatDate(metric.lastError)}</span>
                    </div>
                    {metric.lastErrorMessage && (
                      <p className="text-sm text-red-600 font-mono">{metric.lastErrorMessage}</p>
                    )}
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
