import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Mail, CheckCircle2, XCircle, MousePointerClick } from "lucide-react";

export function EmailDeliveryMonitor() {
  const [timeRange, setTimeRange] = useState<'hour' | 'day' | 'week' | 'month'>('day');
  
  const { data, isLoading } = useQuery({
    queryKey: ["/api/admin/email-metrics", { timeRange }],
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

  const formatPercent = (value: number) => `${(value * 100).toFixed(1)}%`;

  return (
    <div className="space-y-6" data-testid="email-delivery-monitor">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Email Delivery</h3>
          <p className="text-sm text-muted-foreground">Monitor email delivery rates and engagement</p>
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

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card data-testid="card-total-sent">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Emails Sent</CardTitle>
            <Mail className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.deliveryStats.totalSent.toLocaleString()}</div>
          </CardContent>
        </Card>

        <Card data-testid="card-delivery-rate">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Delivery Rate</CardTitle>
            <CheckCircle2 className="w-4 h-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatPercent(data.deliveryStats.deliveryRate)}</div>
            <p className="text-xs text-muted-foreground">
              {data.deliveryStats.delivered} / {data.deliveryStats.totalSent}
            </p>
          </CardContent>
        </Card>

        <Card data-testid="card-bounced">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Bounced</CardTitle>
            <XCircle className="w-4 h-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.deliveryStats.bounced}</div>
            <p className="text-xs text-muted-foreground">
              {formatPercent(data.deliveryStats.totalSent > 0 ? data.deliveryStats.bounced / data.deliveryStats.totalSent : 0)}
            </p>
          </CardContent>
        </Card>

        <Card data-testid="card-failed">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed</CardTitle>
            <XCircle className="w-4 h-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.deliveryStats.failed}</div>
            <p className="text-xs text-muted-foreground">
              {formatPercent(data.deliveryStats.totalSent > 0 ? data.deliveryStats.failed / data.deliveryStats.totalSent : 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Email Type Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Email Performance by Type</CardTitle>
          <CardDescription>Delivery and engagement rates per email category</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email Type</TableHead>
                <TableHead className="text-right">Sent</TableHead>
                <TableHead className="text-right">Delivered</TableHead>
                <TableHead className="text-right">Open Rate</TableHead>
                <TableHead className="text-right">Click Rate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Object.entries(data.emailTypeBreakdown).map(([type, stats]: [string, any]) => {
                if (stats.sent === 0) return null;
                return (
                  <TableRow key={type} data-testid={`email-type-${type}`}>
                    <TableCell className="font-medium capitalize">
                      {type.replace(/_/g, ' ')}
                    </TableCell>
                    <TableCell className="text-right font-mono">{stats.sent}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant="outline">{stats.delivered}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={stats.openRate > 0.2 ? 'default' : 'secondary'}>
                        {formatPercent(stats.openRate)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={stats.clickRate > 0.1 ? 'default' : 'secondary'}>
                        {formatPercent(stats.clickRate)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Recent Failures */}
      {data.recentFailures.length > 0 && (
        <Card className="border-red-500/30 bg-red-500/5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <XCircle className="w-5 h-5 text-red-500" />
              <CardTitle>Recent Delivery Failures</CardTitle>
            </div>
            <CardDescription>Emails that failed to deliver</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Recipient</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Error</TableHead>
                  <TableHead>Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentFailures.slice(0, 10).map((failure: any, idx: number) => (
                  <TableRow key={idx} data-testid={`failure-${idx}`}>
                    <TableCell className="font-mono text-xs">{failure.recipient}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {failure.emailType.replace(/_/g, ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-xs truncate">
                      {failure.error}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(failure.timestamp).toLocaleTimeString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Saved Search Alerts */}
      <Card>
        <CardHeader>
          <CardTitle>Saved Search Alerts</CardTitle>
          <CardDescription>Performance of automated search alerts</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Total Alerts Sent</p>
              <p className="text-2xl font-bold">{data.savedSearchAlerts.totalAlerts}</p>
            </div>
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Successful Deliveries</p>
              <p className="text-2xl font-bold text-green-600">{data.savedSearchAlerts.successfulDeliveries}</p>
            </div>
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Failed Deliveries</p>
              <p className="text-2xl font-bold text-red-600">{data.savedSearchAlerts.failedDeliveries}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
