import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Users, TrendingUp, Eye, MousePointerClick } from "lucide-react";

export function UserActivityMonitor() {
  const [timeRange, setTimeRange] = useState<'hour' | 'day' | 'week' | 'month'>('day');
  
  const { data, isLoading } = useQuery({
    queryKey: ["/api/admin/user-activity", { timeRange }],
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
  
  const conversionRate = data.conversionFunnel.totalVisitors > 0 
    ? data.conversionFunnel.submittedLeads / data.conversionFunnel.totalVisitors 
    : 0;

  return (
    <div className="space-y-6" data-testid="user-activity-monitor">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">User Activity</h3>
          <p className="text-sm text-muted-foreground">Track traffic, engagement, and conversions</p>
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

      {/* Active Users */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card data-testid="card-active-hour">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Last Hour</CardTitle>
            <Users className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.activeUsers.lastHour}</div>
            <p className="text-xs text-muted-foreground">Active users</p>
          </CardContent>
        </Card>

        <Card data-testid="card-active-day">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Last 24 Hours</CardTitle>
            <Users className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.activeUsers.last24Hours}</div>
            <p className="text-xs text-muted-foreground">Daily active users</p>
          </CardContent>
        </Card>

        <Card data-testid="card-active-week">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Last 7 Days</CardTitle>
            <Users className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.activeUsers.last7Days}</div>
            <p className="text-xs text-muted-foreground">Weekly active users</p>
          </CardContent>
        </Card>

        <Card data-testid="card-conversion">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Conversion Rate</CardTitle>
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatPercent(conversionRate)}</div>
            <p className="text-xs text-muted-foreground">Visitor to lead</p>
          </CardContent>
        </Card>
      </div>

      {/* Conversion Funnel */}
      <Card>
        <CardHeader>
          <CardTitle>Conversion Funnel</CardTitle>
          <CardDescription>User journey from visit to conversion</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm">Total Visitors</span>
                <Badge variant="outline">{data.conversionFunnel.totalVisitors.toLocaleString()}</Badge>
              </div>
              <div className="h-3 bg-secondary rounded-full overflow-hidden">
                <div className="h-full bg-primary" style={{ width: '100%' }} />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm">Searched</span>
                <Badge variant="outline">
                  {data.conversionFunnel.searchedUsers} ({formatPercent(data.conversionFunnel.searchedUsers / (data.conversionFunnel.totalVisitors || 1))})
                </Badge>
              </div>
              <div className="h-3 bg-secondary rounded-full overflow-hidden">
                <div 
                  className="h-full bg-primary" 
                  style={{ width: `${(data.conversionFunnel.searchedUsers / (data.conversionFunnel.totalVisitors || 1)) * 100}%` }} 
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm">Viewed Vehicles</span>
                <Badge variant="outline">
                  {data.conversionFunnel.viewedVehicles} ({formatPercent(data.conversionFunnel.viewedVehicles / (data.conversionFunnel.totalVisitors || 1))})
                </Badge>
              </div>
              <div className="h-3 bg-secondary rounded-full overflow-hidden">
                <div 
                  className="h-full bg-primary" 
                  style={{ width: `${(data.conversionFunnel.viewedVehicles / (data.conversionFunnel.totalVisitors || 1)) * 100}%` }} 
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm">Submitted Leads</span>
                <Badge variant="outline">
                  {data.conversionFunnel.submittedLeads} ({formatPercent(conversionRate)})
                </Badge>
              </div>
              <div className="h-3 bg-secondary rounded-full overflow-hidden">
                <div 
                  className="h-full bg-green-500" 
                  style={{ width: `${conversionRate * 100}%` }} 
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Traffic by Vertical & Top Pages */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Traffic by Vertical</CardTitle>
            <CardDescription>Activity across vehicle categories</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vertical</TableHead>
                  <TableHead className="text-right">Page Views</TableHead>
                  <TableHead className="text-right">Searches</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Object.entries(data.trafficByVertical).map(([vertical, stats]: [string, any]) => (
                  <TableRow key={vertical} data-testid={`vertical-${vertical}`}>
                    <TableCell className="font-medium capitalize">{vertical}</TableCell>
                    <TableCell className="text-right font-mono">{stats.pageViews.toLocaleString()}</TableCell>
                    <TableCell className="text-right font-mono">{stats.searches.toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Pages</CardTitle>
            <CardDescription>Most visited pages</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Page</TableHead>
                  <TableHead className="text-right">Views</TableHead>
                  <TableHead className="text-right">Unique</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.topPages.slice(0, 10).map((page: any, idx: number) => (
                  <TableRow key={idx} data-testid={`top-page-${idx}`}>
                    <TableCell className="font-mono text-xs truncate max-w-xs">{page.path}</TableCell>
                    <TableCell className="text-right font-mono">{page.views}</TableCell>
                    <TableCell className="text-right font-mono">{page.uniqueVisitors}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
