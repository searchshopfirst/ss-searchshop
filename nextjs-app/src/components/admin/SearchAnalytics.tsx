import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Search, TrendingUp, Filter, MousePointerClick, AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface SearchAnalyticsData {
  zeroResultSearches: Array<{
    query: string;
    filters: Record<string, any>;
    vertical: string;
    count: number;
    lastSearched: string;
  }>;
  topSearchTerms: Array<{
    term: string;
    count: number;
    avgResults: number;
  }>;
  popularFilters: Array<{
    filterName: string;
    filterValue: string;
    count: number;
    vertical: string;
  }>;
  searchToDetailCTR: {
    totalSearches: number;
    searchesWithClicks: number;
    clickThroughRate: number;
    avgTimeToClick: number;
  };
  searchesByVertical: Record<string, {
    totalSearches: number;
    avgResults: number;
    zeroResultRate: number;
  }>;
}

export function SearchAnalytics() {
  const [timeRange, setTimeRange] = useState<'hour' | 'day' | 'week' | 'month'>('day');
  
  const { data, isLoading } = useQuery<SearchAnalyticsData>({
    queryKey: ["/api/admin/search-analytics", { timeRange }],
    refetchInterval: 30000, // Auto-refresh every 30 seconds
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
          Search analytics will appear automatically as users search your platform.
        </AlertDescription>
      </Alert>
    );
  }

  const formatPercent = (value: number) => `${(value * 100).toFixed(1)}%`;

  return (
    <div className="space-y-6" data-testid="search-analytics">
      {/* Time Range Selector */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Search Analytics</h3>
          <p className="text-sm text-muted-foreground">Track user search behavior and identify inventory gaps</p>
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
        <Card data-testid="card-total-searches">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Searches</CardTitle>
            <Search className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {Object.values(data.searchesByVertical).reduce((sum, v) => sum + v.totalSearches, 0).toLocaleString()}
            </div>
          </CardContent>
        </Card>
        
        <Card data-testid="card-zero-results">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Zero Results</CardTitle>
            <AlertCircle className="w-4 h-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.zeroResultSearches.length}</div>
            <p className="text-xs text-muted-foreground">Unique queries</p>
          </CardContent>
        </Card>
        
        <Card data-testid="card-ctr">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Click-Through Rate</CardTitle>
            <MousePointerClick className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatPercent(data.searchToDetailCTR.clickThroughRate)}
            </div>
            <p className="text-xs text-muted-foreground">
              {data.searchToDetailCTR.searchesWithClicks} / {data.searchToDetailCTR.totalSearches} searches
            </p>
          </CardContent>
        </Card>
        
        <Card data-testid="card-avg-time">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Time to Click</CardTitle>
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.searchToDetailCTR.avgTimeToClick}s</div>
            <p className="text-xs text-muted-foreground">Search to detail</p>
          </CardContent>
        </Card>
      </div>

      {/* Zero-Result Searches - Inventory Gaps */}
      {data.zeroResultSearches.length > 0 && (
        <Card className="border-orange-500/30 bg-orange-500/5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-orange-500" />
              <CardTitle>Zero-Result Searches (Inventory Gaps)</CardTitle>
            </div>
            <CardDescription>
              Searches that returned no results - indicates missing inventory or listing opportunities
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Search Query</TableHead>
                  <TableHead>Vertical</TableHead>
                  <TableHead className="text-right">Searches</TableHead>
                  <TableHead>Last Searched</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.zeroResultSearches.slice(0, 10).map((search, idx) => (
                  <TableRow key={idx} data-testid={`zero-result-${idx}`}>
                    <TableCell className="font-medium">{search.query || '(no query)'}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{search.vertical}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono">{search.count}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(search.lastSearched).toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Top Search Terms */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Search className="w-5 h-5 text-primary" />
              <CardTitle>Top Search Terms</CardTitle>
            </div>
            <CardDescription>Most popular search queries</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Term</TableHead>
                  <TableHead className="text-right">Searches</TableHead>
                  <TableHead className="text-right">Avg Results</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.topSearchTerms.slice(0, 10).map((term, idx) => (
                  <TableRow key={idx} data-testid={`top-term-${idx}`}>
                    <TableCell className="font-medium">{term.term || '(no query)'}</TableCell>
                    <TableCell className="text-right font-mono">{term.count}</TableCell>
                    <TableCell className="text-right font-mono">{term.avgResults}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Popular Filters */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-primary" />
              <CardTitle>Popular Filters</CardTitle>
            </div>
            <CardDescription>Most used filter combinations</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Filter</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead className="text-right">Uses</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.popularFilters.slice(0, 10).map((filter, idx) => (
                  <TableRow key={idx} data-testid={`popular-filter-${idx}`}>
                    <TableCell className="font-medium capitalize">
                      {filter.filterName.replace(/([A-Z])/g, ' $1').trim()}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{filter.filterValue}</Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono">{filter.count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Vertical Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Search Activity by Vertical</CardTitle>
          <CardDescription>Compare search performance across vehicle categories</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Vertical</TableHead>
                <TableHead className="text-right">Total Searches</TableHead>
                <TableHead className="text-right">Avg Results</TableHead>
                <TableHead className="text-right">Zero-Result Rate</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Object.entries(data.searchesByVertical).map(([vertical, stats]) => (
                <TableRow key={vertical} data-testid={`vertical-${vertical}`}>
                  <TableCell className="font-medium capitalize">{vertical}</TableCell>
                  <TableCell className="text-right font-mono">{stats.totalSearches.toLocaleString()}</TableCell>
                  <TableCell className="text-right font-mono">{stats.avgResults}</TableCell>
                  <TableCell className="text-right">
                    <span className={stats.zeroResultRate > 0.2 ? 'text-red-500' : stats.zeroResultRate > 0.1 ? 'text-yellow-500' : 'text-green-500'}>
                      {formatPercent(stats.zeroResultRate)}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
