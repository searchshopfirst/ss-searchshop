"use client";

import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2, AlertTriangle, CheckCircle, Plus, Trash2, ExternalLink, RefreshCw, Image } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface ImageKitFailure {
  originalUrl: string;
  domain: string;
  errorType: string;
  timestamp: string;
  count: number;
  lastOccurrence: string;
  isWhitelisted: boolean;
}

interface FailuresResponse {
  success: boolean;
  stats: {
    totalFailures: number;
    uniqueDomains: number;
    unwhitelistedDomains: number;
    lastUpdated: string;
  };
  failures: ImageKitFailure[];
}

export function ImageKitFailuresMonitor() {
  const { toast } = useToast();

  const { data, isLoading, refetch } = useQuery<FailuresResponse>({
    queryKey: ["/api/admin/imagekit-failures"],
    refetchInterval: 30000,
  });

  const whitelistMutation = useMutation({
    mutationFn: (domain: string) =>
      apiRequest("POST", "/api/admin/imagekit-failures", {
        action: "whitelist",
        domain,
      }),
    onSuccess: (_, domain) => {
      toast({
        title: "Domain Whitelisted",
        description: `${domain} has been added to the allowed hosts list.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/imagekit-failures"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/allowed-hosts"] });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Whitelist Failed",
        description: error.message || "Failed to whitelist domain",
      });
    },
  });

  const dismissMutation = useMutation({
    mutationFn: (domain: string) =>
      apiRequest("POST", "/api/admin/imagekit-failures", {
        action: "dismiss",
        domain,
      }),
    onSuccess: () => {
      refetch();
    },
  });

  const clearAllMutation = useMutation({
    mutationFn: () =>
      apiRequest("POST", "/api/admin/imagekit-failures", {
        action: "clear",
      }),
    onSuccess: () => {
      toast({
        title: "Cleared",
        description: "All failure records have been cleared.",
      });
      refetch();
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const stats = data?.stats;
  const failures = data?.failures || [];
  const unwhitelistedFailures = failures.filter(f => !f.isWhitelisted);

  return (
    <div className="space-y-6" data-testid="imagekit-failures-monitor">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Image className="w-5 h-5" />
            ImageKit CDN Failures
          </h3>
          <p className="text-sm text-muted-foreground">
            Real-time monitoring of image CDN proxy failures with one-click domain whitelisting
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            data-testid="button-refresh-failures"
          >
            <RefreshCw className="w-4 h-4 mr-1" />
            Refresh
          </Button>
          {failures.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => clearAllMutation.mutate()}
              disabled={clearAllMutation.isPending}
              data-testid="button-clear-all"
            >
              <Trash2 className="w-4 h-4 mr-1" />
              Clear All
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card data-testid="card-total-failures">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Failures</CardTitle>
            <AlertTriangle className="w-4 h-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalFailures || 0}</div>
            <p className="text-xs text-muted-foreground">Images failed to load via CDN</p>
          </CardContent>
        </Card>

        <Card data-testid="card-unique-domains">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Affected Domains</CardTitle>
            <ExternalLink className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.uniqueDomains || 0}</div>
            <p className="text-xs text-muted-foreground">Unique image source domains</p>
          </CardContent>
        </Card>

        <Card data-testid="card-unwhitelisted">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Needs Whitelisting</CardTitle>
            <Plus className="w-4 h-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${(stats?.unwhitelistedDomains || 0) > 0 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
              {stats?.unwhitelistedDomains || 0}
            </div>
            <p className="text-xs text-muted-foreground">Domains not in whitelist</p>
          </CardContent>
        </Card>
      </div>

      {unwhitelistedFailures.length > 0 && (
        <Alert variant="destructive" data-testid="alert-unwhitelisted">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Action Required</AlertTitle>
          <AlertDescription>
            {unwhitelistedFailures.length} domain(s) are failing because they are not whitelisted in ImageKit.
            Click the whitelist button below to add them.
          </AlertDescription>
        </Alert>
      )}

      {failures.length === 0 ? (
        <Alert data-testid="alert-no-failures">
          <CheckCircle className="h-4 w-4" />
          <AlertTitle>All Systems Normal</AlertTitle>
          <AlertDescription>
            No ImageKit CDN failures detected. All image sources are working correctly.
          </AlertDescription>
        </Alert>
      ) : (
        <Card data-testid="card-failures-table">
          <CardHeader>
            <CardTitle>Failed Domains</CardTitle>
            <CardDescription>
              Domains where ImageKit CDN proxy is failing to fetch images
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Domain</TableHead>
                  <TableHead>Failures</TableHead>
                  <TableHead>Last Seen</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {failures.map((failure, index) => (
                  <TableRow key={failure.domain} data-testid={`row-failure-${index}`}>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-medium">{failure.domain}</span>
                        <span className="text-xs text-muted-foreground truncate max-w-[300px]" title={failure.originalUrl}>
                          {failure.originalUrl.slice(0, 60)}...
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={failure.count > 10 ? "destructive" : "secondary"}>
                        {failure.count}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDistanceToNow(new Date(failure.lastOccurrence), { addSuffix: true })}
                    </TableCell>
                    <TableCell>
                      {failure.isWhitelisted ? (
                        <Badge variant="outline" className="text-green-600 border-green-600">
                          <CheckCircle className="w-3 h-3 mr-1" />
                          Whitelisted
                        </Badge>
                      ) : (
                        <Badge variant="destructive">
                          Not Whitelisted
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        {!failure.isWhitelisted && (
                          <Button
                            size="sm"
                            onClick={() => whitelistMutation.mutate(failure.domain)}
                            disabled={whitelistMutation.isPending}
                            data-testid={`button-whitelist-${failure.domain}`}
                          >
                            {whitelistMutation.isPending ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <>
                                <Plus className="w-4 h-4 mr-1" />
                                Whitelist
                              </>
                            )}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => dismissMutation.mutate(failure.domain)}
                          disabled={dismissMutation.isPending}
                          data-testid={`button-dismiss-${failure.domain}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card data-testid="card-how-it-works">
        <CardHeader>
          <CardTitle className="text-sm">How This Works</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>
            <strong>1. Detection:</strong> When images fail to load through ImageKit CDN, they automatically fall back to loading directly from the source.
          </p>
          <p>
            <strong>2. Reporting:</strong> Failed domains are reported here in real-time so you can see which image sources need attention.
          </p>
          <p>
            <strong>3. Whitelisting:</strong> Click the Whitelist button to add a domain to ImageKit's allowed URL-fetch list. This enables CDN optimization for those images.
          </p>
          <p>
            <strong>Note:</strong> Images from non-whitelisted domains will still display correctly - they just bypass CDN optimization and load directly.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
