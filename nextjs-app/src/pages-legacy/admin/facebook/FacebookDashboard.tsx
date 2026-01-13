import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { 
  Facebook, 
  TrendingUp, 
  DollarSign, 
  Eye, 
  MousePointer, 
  Layers,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  Settings,
  Check,
  Loader2
} from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface AdAccount {
  id: number;
  account_id: string;
  account_name: string;
  currency: string;
  timezone_name: string;
  account_status: string;
  is_connected: boolean;
  last_synced_at: string | null;
}

interface AvailableAccount {
  account_id: string;
  account_name: string;
  currency: string;
  timezone_name: string;
  account_status: number;
  is_connected: boolean;
}

interface DashboardMetrics {
  total_spend: number;
  total_impressions: number;
  total_clicks: number;
  avg_ctr: number;
  avg_cpc: number;
  total_campaigns: number;
  active_campaigns: number;
}

export default function FacebookDashboard() {
  const [showConnectDialog, setShowConnectDialog] = useState(false);
  const [connectingAccountId, setConnectingAccountId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const syncStartTimeRef = useRef<string | null>(null);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();

  const { data: accounts, isLoading: accountsLoading, refetch: refetchAccounts } = useQuery<AdAccount[]>({
    queryKey: ['/api/facebook/accounts'],
  });

  const { data: availableAccounts, isLoading: availableLoading, refetch: refetchAvailable } = useQuery<AvailableAccount[]>({
    queryKey: ['/api/facebook/accounts/available'],
    enabled: showConnectDialog,
  });

  const { data: metrics, isLoading: metricsLoading } = useQuery<DashboardMetrics>({
    queryKey: ['/api/facebook/dashboard-metrics'],
    enabled: !!accounts && accounts.length > 0,
  });

  const connectMutation = useMutation({
    mutationFn: async (accountId: string) => {
      return apiRequest('POST', '/api/facebook/accounts/connect', { accountId });
    },
    onSuccess: () => {
      toast({
        title: "Account Connected",
        description: "Facebook ad account has been connected successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/facebook/accounts'] });
      queryClient.invalidateQueries({ queryKey: ['/api/facebook/accounts/available'] });
      refetchAccounts();
      refetchAvailable();
      setConnectingAccountId(null);
    },
    onError: (error: any) => {
      toast({
        title: "Connection Failed",
        description: error.message || "Failed to connect Facebook account",
        variant: "destructive",
      });
      setConnectingAccountId(null);
    },
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('POST', '/api/facebook/sync');
    },
    onSuccess: () => {
      setIsSyncing(true);
      syncStartTimeRef.current = new Date().toISOString();
      toast({
        title: "Sync Started",
        description: "Syncing campaigns, ad sets, and ads from Facebook...",
      });
      
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
      pollingIntervalRef.current = setInterval(async () => {
        try {
          const response = await fetch('/api/facebook/accounts');
          const accountsData = await response.json();
          
          if (accountsData && accountsData.length > 0) {
            const latestSync = accountsData[0]?.last_synced_at;
            if (latestSync && syncStartTimeRef.current && new Date(latestSync) > new Date(syncStartTimeRef.current)) {
              setIsSyncing(false);
              if (pollingIntervalRef.current) {
                clearInterval(pollingIntervalRef.current);
                pollingIntervalRef.current = null;
              }
              queryClient.invalidateQueries({ queryKey: ['/api/facebook'] });
              toast({
                title: "Sync Complete",
                description: "Facebook data has been synced successfully.",
              });
            }
          }
        } catch (error) {
          console.error('Error polling sync status:', error);
        }
      }, 2000);
      
      setTimeout(() => {
        if (pollingIntervalRef.current) {
          clearInterval(pollingIntervalRef.current);
          pollingIntervalRef.current = null;
        }
        setIsSyncing(false);
        queryClient.invalidateQueries({ queryKey: ['/api/facebook'] });
      }, 60000);
    },
    onError: (error: any) => {
      setIsSyncing(false);
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync Facebook data",
        variant: "destructive",
      });
    },
  });
  
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, []);

  const handleConnect = (accountId: string) => {
    setConnectingAccountId(accountId);
    connectMutation.mutate(accountId);
  };

  const handleOpenConnect = () => {
    setShowConnectDialog(true);
  };

  const isLoading = accountsLoading || metricsLoading;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="text-page-title">
            <Facebook className="h-6 w-6 text-blue-600" />
            Facebook Ads Manager
          </h1>
          <p className="text-muted-foreground">
            Manage campaigns, view performance, and get AI-powered recommendations
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="sm" 
            data-testid="button-sync"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending || isSyncing}
          >
            {(syncMutation.isPending || isSyncing) ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                {isSyncing ? "Syncing..." : "Starting..."}
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4 mr-2" />
                Sync Data
              </>
            )}
          </Button>
          <Button variant="outline" size="sm" data-testid="button-settings">
            <Settings className="h-4 w-4 mr-2" />
            Settings
          </Button>
        </div>
      </div>

      {!accounts || accounts.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-amber-500" />
              No Connected Accounts
            </CardTitle>
            <CardDescription>
              Connect your Facebook Ad Account to start managing campaigns
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center py-8 space-y-4">
              <Facebook className="h-16 w-16 text-muted-foreground" />
              <p className="text-center text-muted-foreground max-w-md">
                To use Facebook Ads Manager, you need to configure your Facebook API credentials
                and connect at least one ad account.
              </p>
              <Button data-testid="button-connect-account" onClick={handleOpenConnect}>
                <Facebook className="h-4 w-4 mr-2" />
                Connect Facebook Account
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
                <CardTitle className="text-sm font-medium">Total Spend</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <div className="text-2xl font-bold" data-testid="text-total-spend">
                    ${metrics?.total_spend?.toLocaleString() || '0'}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">Last 30 days</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
                <CardTitle className="text-sm font-medium">Impressions</CardTitle>
                <Eye className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <div className="text-2xl font-bold" data-testid="text-impressions">
                    {metrics?.total_impressions?.toLocaleString() || '0'}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">Last 30 days</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
                <CardTitle className="text-sm font-medium">Clicks</CardTitle>
                <MousePointer className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <div className="text-2xl font-bold" data-testid="text-clicks">
                    {metrics?.total_clicks?.toLocaleString() || '0'}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  CTR: {metrics?.avg_ctr?.toFixed(2) || '0'}%
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
                <CardTitle className="text-sm font-medium">Campaigns</CardTitle>
                <Layers className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <div className="text-2xl font-bold" data-testid="text-campaigns">
                    {metrics?.total_campaigns || '0'}
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  {metrics?.active_campaigns || 0} active
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>Connected Accounts</CardTitle>
                  <CardDescription>
                    Your linked Facebook Ad Accounts
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={handleOpenConnect}>
                  <Facebook className="h-4 w-4 mr-2" />
                  Add Account
                </Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {accounts?.map((account) => (
                    <div 
                      key={account.id}
                      className="flex items-center justify-between p-4 border rounded-lg"
                      data-testid={`account-row-${account.id}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                          <Facebook className="h-5 w-5 text-blue-600" />
                        </div>
                        <div>
                          <p className="font-medium">{account.account_name}</p>
                          <p className="text-sm text-muted-foreground">
                            ID: {account.account_id} | {account.currency}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={account.is_connected ? "default" : "secondary"}>
                          {account.is_connected ? 'Connected' : 'Disconnected'}
                        </Badge>
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/admin/facebook/accounts/${account.account_id}/campaigns`}>
                            <ExternalLink className="h-4 w-4" />
                          </Link>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>
                  Common tasks and navigation
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button variant="outline" className="w-full justify-start" asChild>
                  <Link href="/admin/facebook/performance" data-testid="link-performance">
                    <TrendingUp className="h-4 w-4 mr-2" />
                    View Performance
                  </Link>
                </Button>
                <Button variant="outline" className="w-full justify-start" asChild>
                  <Link href="/admin/facebook/recommendations" data-testid="link-recommendations">
                    <AlertCircle className="h-4 w-4 mr-2" />
                    View Recommendations
                  </Link>
                </Button>
                <Button variant="outline" className="w-full justify-start" asChild>
                  <Link href="/admin/facebook/ad-generator" data-testid="link-ad-generator">
                    <Layers className="h-4 w-4 mr-2" />
                    Ad Variation Generator
                  </Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <Dialog open={showConnectDialog} onOpenChange={setShowConnectDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Facebook className="h-5 w-5 text-blue-600" />
              Connect Facebook Ad Account
            </DialogTitle>
            <DialogDescription>
              Select an ad account from your Facebook Business Manager to connect
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 mt-4">
            {availableLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3 p-4 border rounded-lg">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <div className="flex-1">
                      <Skeleton className="h-4 w-32 mb-2" />
                      <Skeleton className="h-3 w-48" />
                    </div>
                  </div>
                ))}
              </div>
            ) : availableAccounts && availableAccounts.length > 0 ? (
              availableAccounts.map((account) => (
                <div 
                  key={account.account_id}
                  className="flex items-center justify-between p-4 border rounded-lg hover-elevate"
                  data-testid={`available-account-${account.account_id}`}
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                      <Facebook className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <p className="font-medium">{account.account_name || `Account ${account.account_id}`}</p>
                      <p className="text-sm text-muted-foreground">
                        {account.account_id} | {account.currency || 'USD'}
                      </p>
                    </div>
                  </div>
                  {account.is_connected ? (
                    <Badge variant="secondary" className="flex items-center gap-1">
                      <Check className="h-3 w-3" />
                      Connected
                    </Badge>
                  ) : (
                    <Button 
                      size="sm"
                      onClick={() => handleConnect(account.account_id)}
                      disabled={connectingAccountId === account.account_id}
                      data-testid={`button-connect-${account.account_id}`}
                    >
                      {connectingAccountId === account.account_id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        'Connect'
                      )}
                    </Button>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground">
                  No ad accounts found. Make sure your Facebook access token has the required permissions.
                </p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
