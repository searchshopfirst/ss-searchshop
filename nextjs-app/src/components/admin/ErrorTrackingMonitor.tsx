import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, AlertTriangle, XCircle, Server, Globe } from "lucide-react";

export function ErrorTrackingMonitor() {
  const [timeRange, setTimeRange] = useState<'hour' | 'day' | 'week' | 'month'>('day');
  
  const { data, isLoading } = useQuery({
    queryKey: ["/api/admin/error-tracking", { timeRange }],
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) return null;

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'destructive';
      case 'high': return 'destructive';
      case 'medium': return 'secondary';
      default: return 'outline';
    }
  };

  return (
    <div className="space-y-6" data-testid="error-tracking-monitor">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Error Tracking</h3>
          <p className="text-sm text-muted-foreground">Monitor errors across server, frontend, and external APIs</p>
        </div>
        <Select value={timeRange} onValueChange={(value: any) => setTimeRange(value)}>
          <SelectTrigger className="w-40" data-testid="select-time-range">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="hour">Last Hour</SelectItem>
            <SelectItem value="day">Last 24 Hours</SelectItem>
            <SelectItem value="week">Last Week</SelectItem>
            <SelectItem value="month">Last Month</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Error Rate Summary */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card data-testid="card-total-errors">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Errors</CardTitle>
            <AlertTriangle className="w-4 h-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.errorRate.last24Hours}</div>
            <p className="text-xs text-muted-foreground">Last 24 hours</p>
          </CardContent>
        </Card>

        <Card data-testid="card-critical">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Critical</CardTitle>
            <XCircle className="w-4 h-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{data.errorsBySeverity.critical}</div>
          </CardContent>
        </Card>

        <Card data-testid="card-high">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">High Priority</CardTitle>
            <AlertTriangle className="w-4 h-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">{data.errorsBySeverity.high}</div>
          </CardContent>
        </Card>

        <Card data-testid="card-medium">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Medium/Low</CardTitle>
            <AlertTriangle className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.errorsBySeverity.medium + data.errorsBySeverity.low}</div>
          </CardContent>
        </Card>
      </div>

      {/* Errors by Type */}
      <Card>
        <CardHeader>
          <CardTitle>Errors by Type</CardTitle>
          <CardDescription>Distribution of errors across different sources</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center gap-3">
                <Server className="w-8 h-8 text-primary" />
                <div>
                  <p className="text-sm font-medium">Server Errors</p>
                  <p className="text-2xl font-bold">{data.errorsByType.server}</p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center gap-3">
                <Globe className="w-8 h-8 text-primary" />
                <div>
                  <p className="text-sm font-medium">Frontend Errors</p>
                  <p className="text-2xl font-bold">{data.errorsByType.frontend}</p>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-8 h-8 text-primary" />
                <div>
                  <p className="text-sm font-medium">External API Errors</p>
                  <p className="text-2xl font-bold">{data.errorsByType.api}</p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Recent Errors */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Errors (Grouped)</CardTitle>
          <CardDescription>Similar errors grouped by message</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Error Message</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead className="text-right">Count</TableHead>
                <TableHead>Last Seen</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.recentErrors.slice(0, 20).map((error: any, idx: number) => (
                <TableRow key={idx} data-testid={`error-${idx}`}>
                  <TableCell className="font-mono text-xs max-w-md truncate">
                    {error.message}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">{error.type}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={getSeverityColor(error.severity)}>
                      {error.severity}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-mono">{error.count}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {new Date(error.lastSeen).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Failing Endpoints & External API Errors */}
      <div className="grid gap-4 md:grid-cols-2">
        {data.topFailingEndpoints.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Top Failing Endpoints</CardTitle>
              <CardDescription>API endpoints with most errors</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Endpoint</TableHead>
                    <TableHead className="text-right">Errors</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.topFailingEndpoints.map((endpoint: any, idx: number) => (
                    <TableRow key={idx} data-testid={`failing-endpoint-${idx}`}>
                      <TableCell className="font-mono text-xs truncate max-w-xs">
                        {endpoint.endpoint}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant="destructive">{endpoint.errorCount}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {data.externalAPIErrors.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>External API Errors</CardTitle>
              <CardDescription>Errors from third-party services</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Service</TableHead>
                    <TableHead>Last Error</TableHead>
                    <TableHead className="text-right">Count</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.externalAPIErrors.map((error: any, idx: number) => (
                    <TableRow key={idx} data-testid={`api-error-${idx}`}>
                      <TableCell className="font-medium capitalize">{error.service}</TableCell>
                      <TableCell className="text-xs text-muted-foreground truncate max-w-xs">
                        {error.lastError}
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant="outline">{error.errorCount}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
