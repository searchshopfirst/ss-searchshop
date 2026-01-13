import { useState, useEffect } from "react";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Sparkles, RefreshCw, Loader2, CheckCircle2, X, Info } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function MarketData() {
  const [marketDataVertical, setMarketDataVertical] = useState<string>("all");
  const [progressData, setProgressData] = useState<any>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Poll market data status
  const { data: statusData } = useQuery({
    queryKey: ['/api/admin/market-data-status'],
    refetchInterval: progressData?.status === 'running' || progressData?.status === 'starting' ? 2000 : false,
  });

  // Update progress data when status changes
  useEffect(() => {
    if (statusData) {
      setProgressData(statusData);
    }
  }, [statusData]);

  const marketDataMutation = useMutation({
    mutationFn: async (data: { vertical: string }) => {
      const response = await fetch('/api/admin/market-data/recalculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        credentials: 'include'
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to start recalculation');
      }
      
      const progressData = await response.json();
      setProgressData(progressData);
      return progressData;
    },
    onSuccess: () => {
      toast({
        title: "Market Data Recalculation Started",
        description: "The process is running in the background. Progress will appear automatically.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/market-data-status'] });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to start market data recalculation",
      });
    },
  });

  useEffect(() => {
    const interval = setInterval(async () => {
      const response = await fetch('/api/admin/market-data-status');
      if (response.ok) {
        const data = await response.json();
        if (data.status !== 'idle' || progressData?.status !== 'idle') {
          setProgressData(data);
        }
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [progressData?.status]);

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2">Market Data Management</h1>
        <p className="text-muted-foreground">
          Manage market comparison data and deal badge calculations
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="mb-4">
            <h3 className="text-lg font-semibold mb-2 flex items-center gap-2">
              <Sparkles className="w-5 h-5" />
              Great Deal Badges - Market Data
            </h3>
            <p className="text-sm text-muted-foreground">
              Recalculate market comparison data to update three-tier deal badges. 
              Recommended to run daily to keep deal badges accurate and current.
              The process runs as a separate background process with zero impact on website performance.
            </p>
          </div>

          <div className="flex items-end gap-4">
            <div className="flex-1 max-w-xs">
              <label className="text-sm font-medium mb-2 block">Select Vertical</label>
              <Select 
                value={marketDataVertical} 
                onValueChange={setMarketDataVertical}
                disabled={progressData?.status === 'running' || progressData?.status === 'starting'}
              >
                <SelectTrigger data-testid="select-market-data-vertical">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Verticals</SelectItem>
                  <SelectItem value="rv">RV</SelectItem>
                  <SelectItem value="boat">Boat</SelectItem>
                  <SelectItem value="auto">Auto</SelectItem>
                  <SelectItem value="cycle">Cycle</SelectItem>
                  <SelectItem value="atv">ATV</SelectItem>
                  <SelectItem value="snowmobile">Snowmobile</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              onClick={() => marketDataMutation.mutate({ vertical: marketDataVertical })}
              disabled={marketDataMutation.isPending || progressData?.status === 'running' || progressData?.status === 'starting'}
              data-testid="button-recalculate-market-data"
            >
              {(marketDataMutation.isPending || progressData?.status === 'running' || progressData?.status === 'starting') ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4 mr-2" />
              )}
              {progressData?.status === 'running' ? "Running..." : 
               progressData?.status === 'starting' ? "Starting..." :
               marketDataMutation.isPending ? "Starting..." : "Recalculate Market Data"}
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {/* Progress Bar */}
          {(progressData?.status === 'running' || progressData?.status === 'starting') && (
            <div className="mb-4 p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-blue-600 dark:text-blue-400" />
                    <span className="font-medium text-blue-900 dark:text-blue-100">
                      {progressData.status === 'starting' ? 'Initializing...' : 'Processing Market Data'}
                    </span>
                  </div>
                  <span className="text-sm text-blue-700 dark:text-blue-300">
                    {progressData.processed || 0} vehicles processed
                  </span>
                </div>
                
                {progressData.currentVertical && (
                  <div className="text-sm text-blue-700 dark:text-blue-300">
                    Current: <span className="font-medium">{progressData.currentVertical.toUpperCase()}</span>
                    {progressData.totalDeals > 0 && (
                      <span className="ml-2">• {progressData.totalDeals} deals found</span>
                    )}
                  </div>
                )}

                <Progress value={progressData.progress || 0} className="h-2" />
              </div>
            </div>
          )}

          {/* Completion Message */}
          {progressData?.status === 'complete' && (
            <div className="mb-4 p-4 bg-green-50 dark:bg-green-950 rounded-lg border border-green-200 dark:border-green-800">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 mt-0.5 text-green-600 dark:text-green-400 flex-shrink-0" />
                <div className="flex-1">
                  <p className="font-medium text-green-900 dark:text-green-100">Recalculation Complete!</p>
                  <p className="text-sm text-green-700 dark:text-green-300 mt-1">
                    Processed {progressData.processed} vehicles • Found {progressData.totalDeals} deals
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setProgressData(null)}
                  className="text-green-700 dark:text-green-300"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}

          <div className="p-4 bg-green-50 dark:bg-green-950 rounded-lg border border-green-200 dark:border-green-800 mb-4">
            <div className="flex items-start gap-2 text-sm">
              <Info className="w-4 h-4 mt-0.5 text-green-600 dark:text-green-400 flex-shrink-0" />
              <div className="text-green-800 dark:text-green-200">
                <p className="font-semibold mb-2">✅ Runs Completely Separate</p>
                <p className="mb-2">
                  Clicking the button spawns a background process that runs independently from the website.
                  This ensures zero impact on user browsing performance - users won't notice any slowdown!
                </p>
                <p className="text-xs">
                  The process will complete in 2-8 minutes depending on inventory size. 
                  Results appear automatically once finished.
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 bg-muted/50 rounded-lg">
            <div className="flex items-start gap-2 text-sm">
              <Info className="w-4 h-4 mt-0.5 text-muted-foreground flex-shrink-0" />
              <div className="text-muted-foreground">
                <p className="font-medium mb-2">Three-Tier Deal System:</p>
                <ul className="space-y-1 ml-4 list-disc">
                  <li><span className="font-medium text-green-600 dark:text-green-400">Exceptional Deal</span> - 10%+ below market</li>
                  <li><span className="font-medium text-blue-600 dark:text-blue-400">Great Deal</span> - 7-9.9% below market</li>
                  <li><span className="font-medium">Good Deal</span> - 1-6.9% below market</li>
                </ul>
                <p className="mt-3 font-medium mb-1">How it works:</p>
                <ul className="space-y-1 ml-4 list-disc">
                  <li>Finds similar vehicles (same type, year within ±3 years)</li>
                  <li>Calculates median market price</li>
                  <li>Assigns tier based on percentage below market</li>
                  <li>Stores results in database for instant badge display</li>
                </ul>
                <p className="mt-3 font-medium">
                  💡 Recommended: Run weekly or after importing new inventory
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
