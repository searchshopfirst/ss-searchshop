"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, Database, ArrowRight, CheckCircle, XCircle, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { queryClient } from "@/lib/queryClient";

interface SyncStats {
  development: { dealers: number; vehicles: number; users: number; articles: number; totalTables: number };
  production: { dealers: number; vehicles: number; users: number; articles: number; totalTables: number; connected: boolean };
  prodError?: string | null;
  hasProdUrl?: boolean;
}

interface SyncResult {
  success: boolean;
  tablesSync: { table: string; rowsProcessed: number }[];
  errors: string[];
  startedAt: string;
  completedAt: string;
}

export default function DataSyncPage() {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const [lastResult, setLastResult] = useState<SyncResult | null>(null);
  const { toast } = useToast();

  const { data: stats, isLoading: loading, refetch: fetchStats } = useQuery<SyncStats>({
    queryKey: ["/api/admin/data-sync"],
    queryFn: async () => {
      const response = await fetch("/api/admin/data-sync", { credentials: "include" });
      if (!response.ok) throw new Error("Failed to fetch stats");
      return response.json();
    },
    staleTime: 30000,
  });

  const handleModuleChange = (moduleId: string) => {
    const moduleRoutes: Record<string, string> = {
      "alerts": "/admin",
      "data-sync": "/admin/data-sync",
      "image-analysis": "/admin/image-analysis",
      "system-audit": "/admin/system",
    };
    router.push(moduleRoutes[moduleId] || "/admin");
  };

  const handleSync = async () => {
    setSyncing(true);
    setLastResult(null);
    
    try {
      const response = await fetch("/api/admin/data-sync", {
        method: "POST",
        credentials: "include",
      });
      
      const result = await response.json();
      
      if (response.ok) {
        setLastResult(result);
        toast({
          title: result.success ? "Sync Completed" : "Sync Completed with Errors",
          description: result.success 
            ? `Successfully synced ${result.tablesSync.reduce((a: number, t: { rowsProcessed: number }) => a + t.rowsProcessed, 0)} rows`
            : `Completed with ${result.errors.length} errors`,
          variant: result.success ? "default" : "destructive",
        });
        queryClient.invalidateQueries({ queryKey: ["/api/admin/data-sync"] });
      } else {
        toast({
          title: "Sync Failed",
          description: result.error || "Unknown error occurred",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Sync Failed",
        description: "Network error occurred",
        variant: "destructive",
      });
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <AdminLayout currentModule="data-sync" onModuleChange={handleModuleChange}>
        <div className="flex items-center justify-center min-h-[400px]">
          <Loader2 className="h-8 w-8 animate-spin" data-testid="loader-sync" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout currentModule="data-sync" onModuleChange={handleModuleChange}>
      <div className="container mx-auto py-8 space-y-6">
        <div>
          <h1 className="text-3xl font-bold" data-testid="text-page-title">Data Sync</h1>
        <p className="text-muted-foreground">
          Push development database to production
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Development
            </CardTitle>
            <CardDescription>Source database</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span>Dealers</span>
                <Badge variant="secondary" data-testid="badge-dev-dealers">
                  {stats?.development.dealers.toLocaleString() || 0}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span>Vehicles</span>
                <Badge variant="secondary" data-testid="badge-dev-vehicles">
                  {stats?.development.vehicles.toLocaleString() || 0}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span>Users</span>
                <Badge variant="secondary">
                  {stats?.development.users?.toLocaleString() || 0}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span>Articles</span>
                <Badge variant="secondary">
                  {stats?.development.articles?.toLocaleString() || 0}
                </Badge>
              </div>
              <div className="flex justify-between pt-2 border-t">
                <span className="font-medium">Total Tables</span>
                <Badge variant="outline">
                  {stats?.development.totalTables || 65}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="flex items-center justify-center p-6">
          <div className="text-center space-y-3">
            <Button 
              size="lg" 
              onClick={handleSync} 
              disabled={syncing || !stats?.hasProdUrl}
              data-testid="button-sync"
            >
              {syncing ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Syncing...
                </>
              ) : (
                <>
                  <ArrowRight className="mr-2 h-5 w-5" />
                  Sync to Production
                </>
              )}
            </Button>
            {!stats?.hasProdUrl && (
              <p className="text-sm text-destructive">
                PROD_DATABASE_URL secret is not configured
              </p>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Production
              {stats?.production.connected ? (
                <Badge variant="default" className="ml-auto">Connected</Badge>
              ) : (
                <Badge variant="destructive" className="ml-auto">Disconnected</Badge>
              )}
            </CardTitle>
            <CardDescription>Target database</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span>Dealers</span>
                <Badge variant="secondary" data-testid="badge-prod-dealers">
                  {stats?.production.dealers.toLocaleString() || 0}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span>Vehicles</span>
                <Badge variant="secondary" data-testid="badge-prod-vehicles">
                  {stats?.production.vehicles.toLocaleString() || 0}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span>Users</span>
                <Badge variant="secondary">
                  {stats?.production.users?.toLocaleString() || 0}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span>Articles</span>
                <Badge variant="secondary">
                  {stats?.production.articles?.toLocaleString() || 0}
                </Badge>
              </div>
              <div className="flex justify-between pt-2 border-t">
                <span className="font-medium">Total Tables</span>
                <Badge variant="outline">
                  {stats?.production.totalTables || 65}
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {lastResult && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {lastResult.success ? (
                <CheckCircle className="h-5 w-5 text-green-500" />
              ) : (
                <XCircle className="h-5 w-5 text-red-500" />
              )}
              Last Sync Result
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {lastResult.tablesSync.map((table) => (
                  <div key={table.table} className="text-center p-3 bg-muted rounded-lg">
                    <div className="text-2xl font-bold">{table.rowsProcessed}</div>
                    <div className="text-sm text-muted-foreground">{table.table}</div>
                  </div>
                ))}
              </div>
              
              {lastResult.errors.length > 0 && (
                <div className="mt-4">
                  <h4 className="font-semibold text-red-500 mb-2">Errors:</h4>
                  <ul className="list-disc list-inside text-sm text-muted-foreground">
                    {lastResult.errors.map((error, i) => (
                      <li key={i}>{error}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </CardContent>
          <CardFooter className="text-sm text-muted-foreground">
            Completed at {new Date(lastResult.completedAt).toLocaleString()}
          </CardFooter>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Automatic Sync After Publishing</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            To automatically sync data after publishing, run this command in your terminal:
          </p>
          <pre className="bg-muted p-4 rounded-lg overflow-x-auto text-sm">
            <code>npx tsx nextjs-app/scripts/sync-to-production.ts</code>
          </pre>
          <p className="text-muted-foreground text-sm">
            Or call the auto-sync endpoint directly after publishing:
          </p>
          <pre className="bg-muted p-4 rounded-lg overflow-x-auto text-sm">
            <code>{`curl -H "Authorization: Bearer $SCRAPER_API_KEY" \\
  https://ss-searchshop.replit.app/api/cron/auto-sync`}</code>
          </pre>
        </CardContent>
      </Card>

        <div className="flex justify-end">
          <Button variant="outline" onClick={() => fetchStats()} data-testid="button-refresh">
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh Stats
          </Button>
        </div>
      </div>
    </AdminLayout>
  );
}
