import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, Database, Activity, HardDrive, Zap } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function DatabaseHealthMonitor() {
  const { data, isLoading } = useQuery({
    queryKey: ["/api/admin/database-health"],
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
    <div className="space-y-6" data-testid="database-health-monitor">
      <div>
        <h3 className="text-lg font-semibold">Database Health</h3>
        <p className="text-sm text-muted-foreground">Monitor query performance, table sizes, and cache efficiency</p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card data-testid="card-cache-hit-ratio">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Cache Hit Ratio</CardTitle>
            <Zap className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatPercent(data.cacheHitRatio)}</div>
            <p className="text-xs text-muted-foreground">
              {data.cacheHitRatio > 0.95 ? 'Excellent' : data.cacheHitRatio > 0.85 ? 'Good' : 'Needs attention'}
            </p>
          </CardContent>
        </Card>

        <Card data-testid="card-slow-queries">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Slow Queries</CardTitle>
            <Activity className="w-4 h-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.slowQueries.length}</div>
            <p className="text-xs text-muted-foreground">&gt;100ms avg</p>
          </CardContent>
        </Card>

        <Card data-testid="card-total-transactions">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Transactions</CardTitle>
            <Database className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.transactionStats.commits.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">
              {data.transactionStats.rollbacks} rollbacks
            </p>
          </CardContent>
        </Card>

        <Card data-testid="card-largest-table">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Largest Table</CardTitle>
            <HardDrive className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.tableSizes[0]?.totalSize || 'N/A'}</div>
            <p className="text-xs text-muted-foreground">{data.tableSizes[0]?.tableName || 'No tables'}</p>
          </CardContent>
        </Card>
      </div>

      {/* Slow Queries Alert */}
      {data.slowQueries.length > 0 && (
        <Alert>
          <Activity className="h-4 w-4" />
          <AlertDescription>
            {data.slowQueries.length} queries averaging &gt;100ms. Optimize queries or add indexes.
          </AlertDescription>
        </Alert>
      )}

      {/* Slow Queries */}
      {data.slowQueries.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Slow Queries (&gt;100ms)</CardTitle>
            <CardDescription>Queries that may need optimization</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Query</TableHead>
                  <TableHead className="text-right">Avg Duration</TableHead>
                  <TableHead className="text-right">Count</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.slowQueries.map((query: any, idx: number) => (
                  <TableRow key={idx} data-testid={`slow-query-${idx}`}>
                    <TableCell className="font-mono text-xs max-w-md truncate">
                      {query.query}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={query.avgDuration > 500 ? 'destructive' : 'secondary'}>
                        {query.avgDuration.toFixed(0)}ms
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-mono">{query.count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Table Sizes */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Table Sizes</CardTitle>
            <CardDescription>Storage usage by table</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Table</TableHead>
                  <TableHead className="text-right">Rows</TableHead>
                  <TableHead className="text-right">Total Size</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.tableSizes.slice(0, 10).map((table: any, idx: number) => (
                  <TableRow key={idx} data-testid={`table-size-${idx}`}>
                    <TableCell className="font-medium">{table.tableName}</TableCell>
                    <TableCell className="text-right font-mono">{table.rowCount.toLocaleString()}</TableCell>
                    <TableCell className="text-right">{table.totalSize}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Index Usage */}
        <Card>
          <CardHeader>
            <CardTitle>Index Usage</CardTitle>
            <CardDescription>Most frequently used indexes</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Index</TableHead>
                  <TableHead className="text-right">Scans</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.indexUsage.slice(0, 10).map((index: any, idx: number) => (
                  <TableRow key={idx} data-testid={`index-usage-${idx}`}>
                    <TableCell className="text-xs font-mono truncate max-w-xs">
                      {index.indexName}
                    </TableCell>
                    <TableCell className="text-right font-mono">{index.scans.toLocaleString()}</TableCell>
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
