import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RefreshCw, TrendingUp, TrendingDown, Minus, Eye, MousePointerClick, DollarSign, Target, Zap, PlayCircle, LineChart, ChevronDown, ChevronRight } from 'lucide-react';
import { Link } from 'wouter';
import { useState } from 'react';
import { CpaTrendModal } from './CpaTrendModal';

interface AggregatedMetrics {
  time_window: string;
  spend: number | string;
  impressions: number | string;
  reach: number | string;
  clicks: number | string;
  inline_link_clicks: number | string;
  unique_clicks: number | string;
  conversions: number | string;
  conversion_value: number | string;
  video_views: number | string;
  video_p25_watched: number | string;
  video_p50_watched: number | string;
  video_p75_watched: number | string;
  video_p100_watched: number | string;
  ctr: number | string;
  cpc: number | string;
  cpm: number | string;
  cpa: number | string;
  roas: number | string;
  frequency: number | string;
  days_active_in_window: number | string;
  last_activity_date: string;
}

// Helper to safely convert to number
const toNum = (val: number | string | null | undefined): number => {
  if (val === null || val === undefined) return 0;
  return typeof val === 'number' ? val : parseFloat(val) || 0;
};

// Helper to parse date string as local date (not UTC)
// This fixes timezone issues where "2025-11-28" would be interpreted as UTC and shift back a day
const parseLocalDate = (dateStr: string): Date => {
  if (!dateStr) return new Date();
  // Handle ISO format with time (e.g., "2025-11-28T00:00:00.000Z")
  const dateOnly = dateStr.split('T')[0];
  const parts = dateOnly.split('-');
  if (parts.length !== 3) return new Date(dateStr);
  const [year, month, day] = parts.map(Number);
  if (isNaN(year) || isNaN(month) || isNaN(day)) return new Date(dateStr);
  return new Date(year, month - 1, day);
};

interface DateRange {
  from?: Date;
  to?: Date;
}

interface CampaignMetricsCardProps {
  campaign: any;
  accountId: string;
  onSync: (campaignId: string) => void;
  isSyncing: boolean;
  timeWindow: '3d' | '7d' | '30d' | 'custom';
  customDateRange?: DateRange;
}

export function CampaignMetricsCard({ campaign, accountId, onSync, isSyncing, timeWindow, customDateRange }: CampaignMetricsCardProps) {
  const selectedWindow = timeWindow;
  const [showTrendModal, setShowTrendModal] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  // Format dates for API calls - use local date (not UTC) to match user's timezone
  const formatDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Fetch aggregated metrics for all time windows (used for 3d/7d/30d)
  const { data: metricsData } = useQuery<AggregatedMetrics[]>({
    queryKey: ['/api/facebook/metrics/campaign', campaign.campaign_id, 'all-windows'],
    queryFn: async () => {
      const response = await fetch(`/api/facebook/metrics/campaign/${campaign.campaign_id}/all-windows`);
      if (!response.ok) {
        if (response.status === 404) return [];
        throw new Error('Failed to fetch metrics');
      }
      return response.json();
    },
    enabled: !!campaign.campaign_id && timeWindow !== 'custom',
  });

  // Fetch custom date range metrics directly from fb_insights
  const { data: customMetricsData } = useQuery<AggregatedMetrics>({
    queryKey: ['/api/facebook/metrics/campaign', campaign.campaign_id, 'custom', customDateRange?.from?.toISOString(), customDateRange?.to?.toISOString()],
    queryFn: async () => {
      if (!customDateRange?.from || !customDateRange?.to) return null;
      const startDate = formatDate(customDateRange.from);
      const endDate = formatDate(customDateRange.to);
      const response = await fetch(`/api/facebook/metrics/campaign/${campaign.campaign_id}/custom?startDate=${startDate}&endDate=${endDate}`);
      if (!response.ok) {
        if (response.status === 404) return null;
        throw new Error('Failed to fetch custom metrics');
      }
      return response.json();
    },
    enabled: !!campaign.campaign_id && timeWindow === 'custom' && !!customDateRange?.from && !!customDateRange?.to,
  });

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return 'default';
      case 'PAUSED':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  // Get metrics for selected window - use custom metrics when in custom mode
  const currentMetrics = timeWindow === 'custom' 
    ? customMetricsData 
    : metricsData?.find(m => m.time_window === selectedWindow);
  
  // Calculate trend by comparing current window to longer window
  const getTrend = (metricKey: keyof AggregatedMetrics) => {
    if (!metricsData || metricsData.length < 2) return null;
    
    const current = toNum(currentMetrics?.[metricKey]);
    const longer = selectedWindow === '3d' 
      ? toNum(metricsData.find(m => m.time_window === '7d')?.[metricKey])
      : selectedWindow === '7d'
      ? toNum(metricsData.find(m => m.time_window === '30d')?.[metricKey])
      : 0;

    if (!current || !longer || longer === 0) return null;

    const change = ((current / (longer / (selectedWindow === '3d' ? 3/7 : 7/30)) - 1) * 100);
    return change;
  };

  const TrendIndicator = ({ value, reverseColors = false }: { value: number | null; reverseColors?: boolean }) => {
    if (value === null || Math.abs(value) < 0.1) {
      return <Minus className="h-3 w-3 text-muted-foreground" />;
    }
    
    const isPositive = value > 0;
    const colorClass = reverseColors 
      ? (isPositive ? 'text-red-500' : 'text-green-500')
      : (isPositive ? 'text-green-500' : 'text-red-500');
    
    return (
      <div className={`flex items-center gap-1 ${colorClass}`}>
        {isPositive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
        <span className="text-xs font-medium">{Math.abs(value).toFixed(1)}%</span>
      </div>
    );
  };

  // Fallback to old insights if no aggregated metrics
  const hasMetrics = currentMetrics && toNum(currentMetrics.impressions) > 0;
  const fallbackInsights = campaign.insights && campaign.insights.length > 0 ? campaign.insights[0] : null;

  // Generate performance label based on time window
  const getPerformanceLabel = () => {
    if (timeWindow === 'custom' && customDateRange?.from && customDateRange?.to) {
      const fromStr = customDateRange.from.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const toStr = customDateRange.to.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      if (fromStr === toStr.replace(/, \d{4}$/, '')) {
        return `Performance (${toStr})`;
      }
      return `Performance (${fromStr} - ${toStr})`;
    }
    switch (timeWindow) {
      case '3d': return 'Performance (Last 3 Days)';
      case '7d': return 'Performance (Last 7 Days)';
      case '30d': return 'Performance (Last 30 Days)';
      default: return 'Performance';
    }
  };

  // Get compact summary metrics for collapsed view
  const getCompactSummary = () => {
    if (!currentMetrics) return null;
    const spend = toNum(currentMetrics.spend);
    const conversions = toNum(currentMetrics.conversions);
    const cpa = toNum(currentMetrics.cpa);
    const impressions = toNum(currentMetrics.impressions);
    return { spend, conversions, cpa, impressions };
  };

  const compactSummary = getCompactSummary();

  return (
    <Card data-testid={`campaign-${campaign.id}`}>
      {/* Compact Header - Always Visible */}
      <CardHeader 
        className="cursor-pointer hover-elevate"
        onClick={() => setIsExpanded(!isExpanded)}
        data-testid={`campaign-header-${campaign.id}`}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {/* Expand/Collapse Icon */}
            <div className="text-muted-foreground">
              {isExpanded ? (
                <ChevronDown className="h-5 w-5" />
              ) : (
                <ChevronRight className="h-5 w-5" />
              )}
            </div>
            
            {/* Campaign Name and Badges */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="text-base">{campaign.campaign_name}</CardTitle>
                <Badge variant={getStatusVariant(campaign.status)} className="text-xs">
                  {campaign.status}
                </Badge>
              </div>
              
              {/* Compact Metrics Summary - Shown when collapsed */}
              {!isExpanded && compactSummary && compactSummary.impressions > 0 && (
                <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <DollarSign className="h-3 w-3" />
                    ${compactSummary.spend.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <span className="flex items-center gap-1">
                    <Target className="h-3 w-3" />
                    {compactSummary.conversions.toLocaleString()} conv
                  </span>
                  {compactSummary.conversions > 0 && (
                    <span className="text-xs">
                      CPA: ${compactSummary.cpa.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <Link href={`/facebook/accounts/${accountId}/campaigns/${campaign.id}`}>
              <Button
                variant="outline"
                size="sm"
                onClick={(e) => e.stopPropagation()}
                data-testid={`button-details-${campaign.id}`}
              >
                Details
              </Button>
            </Link>
            <Button
              variant="outline"
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                onSync(campaign.id);
              }}
              disabled={isSyncing}
              data-testid={`button-sync-${campaign.id}`}
            >
              <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </CardHeader>
      
      {/* Expandable Content */}
      {isExpanded && (
        <CardContent>
          <div className="space-y-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Campaign ID</p>
                <p className="text-sm font-medium">{campaign.campaign_id}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Objective</p>
                <p className="text-sm font-medium">{campaign.objective || 'N/A'}</p>
              </div>
              {campaign.daily_budget && (
                <div>
                  <p className="text-sm text-muted-foreground">Daily Budget</p>
                  <p className="text-sm font-medium">${campaign.daily_budget}</p>
                </div>
              )}
              {campaign.lifetime_budget && (
                <div>
                  <p className="text-sm text-muted-foreground">Lifetime Budget</p>
                  <p className="text-sm font-medium">${campaign.lifetime_budget}</p>
                </div>
              )}
              <div>
                <p className="text-sm text-muted-foreground">Last Synced</p>
                <p className="text-sm font-medium">
                  {campaign.last_synced_at
                    ? new Date(campaign.last_synced_at).toLocaleDateString()
                    : 'Never'}
                </p>
              </div>
            </div>
          </div>

        <div className="space-y-4">
            {hasMetrics ? (
              <div className="border-t pt-4" onClick={(e) => e.stopPropagation()}>
                <div className="space-y-4">
                    {currentMetrics && toNum(currentMetrics.impressions) > 0 ? (
                      <>
                        <h4 className="text-sm font-medium">{getPerformanceLabel()}</h4>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div className="flex items-center gap-2">
                            <Eye className="h-4 w-4 text-muted-foreground" />
                            <div className="flex-1">
                              <p className="text-xs text-muted-foreground">Impressions</p>
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium">{toNum(currentMetrics.impressions).toLocaleString()}</p>
                                <TrendIndicator value={getTrend('impressions')} />
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <MousePointerClick className="h-4 w-4 text-muted-foreground" />
                            <div className="flex-1">
                              <p className="text-xs text-muted-foreground">Clicks</p>
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium">{toNum(currentMetrics.clicks).toLocaleString()}</p>
                                <TrendIndicator value={getTrend('clicks')} />
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <DollarSign className="h-4 w-4 text-muted-foreground" />
                            <div className="flex-1">
                              <p className="text-xs text-muted-foreground">Spend</p>
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium">${toNum(currentMetrics.spend).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                                <TrendIndicator value={getTrend('spend')} reverseColors />
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <TrendingUp className="h-4 w-4 text-muted-foreground" />
                            <div className="flex-1">
                              <p className="text-xs text-muted-foreground">CTR</p>
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium">{toNum(currentMetrics.ctr).toFixed(2)}%</p>
                                <TrendIndicator value={getTrend('ctr')} />
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                          <div>
                            <p className="text-xs text-muted-foreground">Reach</p>
                            <p className="text-sm font-medium">{toNum(currentMetrics.reach).toLocaleString()}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">CPM</p>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium">${toNum(currentMetrics.cpm).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                              <TrendIndicator value={getTrend('cpm')} reverseColors />
                            </div>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">CPC</p>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium">${toNum(currentMetrics.cpc).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                              <TrendIndicator value={getTrend('cpc')} reverseColors />
                            </div>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Link Clicks</p>
                            <p className="text-sm font-medium">{toNum(currentMetrics.inline_link_clicks).toLocaleString()}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Unique Clicks</p>
                            <p className="text-sm font-medium">{toNum(currentMetrics.unique_clicks).toLocaleString()}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">Frequency</p>
                            <p className="text-sm font-medium">{toNum(currentMetrics.frequency).toFixed(2)}</p>
                          </div>
                        </div>

                        {(toNum(currentMetrics.conversions) > 0 || toNum(currentMetrics.roas) > 0) && (
                          <div className="border-t pt-4">
                            <div className="bg-gradient-to-r from-emerald-50 to-blue-50 dark:from-emerald-950/30 dark:to-blue-950/30 border-2 border-emerald-200 dark:border-emerald-800 rounded-lg p-4">
                              <div className="flex items-center justify-between mb-4">
                                <h4 className="text-sm font-semibold flex items-center gap-2 text-emerald-900 dark:text-emerald-100">
                                  <Target className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                                  Conversions & ROAS
                                  <Badge variant="secondary" className="ml-2 bg-emerald-600 text-white dark:bg-emerald-500 hover:bg-emerald-700 dark:hover:bg-emerald-600" data-testid="badge-priority">
                                    Priority Metrics
                                  </Badge>
                                </h4>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setShowTrendModal(true);
                                  }}
                                  data-testid={`button-cpa-trend-${campaign.id}`}
                                  className="h-8"
                                >
                                  <LineChart className="h-4 w-4 mr-2" />
                                  CPA Trend
                                </Button>
                              </div>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                                <div className="bg-white/50 dark:bg-slate-900/50 rounded-md p-3">
                                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Conversions</p>
                                  <div className="flex items-center gap-2">
                                    <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                                      {toNum(currentMetrics.conversions).toLocaleString()}
                                    </p>
                                    <TrendIndicator value={getTrend('conversions')} />
                                  </div>
                                </div>
                                <div className="bg-white/50 dark:bg-slate-900/50 rounded-md p-3">
                                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">CPA</p>
                                  <div className="flex items-center gap-2">
                                    <p className="text-xl font-bold text-slate-900 dark:text-slate-100">
                                      ${toNum(currentMetrics.cpa).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </p>
                                    <TrendIndicator value={getTrend('cpa')} reverseColors />
                                  </div>
                                </div>
                                <div className="bg-white/50 dark:bg-slate-900/50 rounded-md p-3">
                                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">ROAS</p>
                                  <div className="flex items-center gap-2">
                                    <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                                      {toNum(currentMetrics.roas).toFixed(2)}x
                                    </p>
                                    <TrendIndicator value={getTrend('roas')} />
                                  </div>
                                </div>
                                <div className="bg-white/50 dark:bg-slate-900/50 rounded-md p-3">
                                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Conv. Value</p>
                                  <p className="text-xl font-bold text-slate-900 dark:text-slate-100">
                                    ${toNum(currentMetrics.conversion_value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        {toNum(currentMetrics.video_views) > 0 && (
                          <div className="border-t pt-4">
                            <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                              <PlayCircle className="h-4 w-4" />
                              Video Performance
                            </h4>
                            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                              <div>
                                <p className="text-xs text-muted-foreground">Video Views</p>
                                <p className="text-sm font-medium">{toNum(currentMetrics.video_views).toLocaleString()}</p>
                              </div>
                              <div>
                                <p className="text-xs text-muted-foreground">25% Watched</p>
                                <p className="text-sm font-medium">{toNum(currentMetrics.video_p25_watched).toLocaleString()}</p>
                              </div>
                              <div>
                                <p className="text-xs text-muted-foreground">50% Watched</p>
                                <p className="text-sm font-medium">{toNum(currentMetrics.video_p50_watched).toLocaleString()}</p>
                              </div>
                              <div>
                                <p className="text-xs text-muted-foreground">75% Watched</p>
                                <p className="text-sm font-medium">{toNum(currentMetrics.video_p75_watched).toLocaleString()}</p>
                              </div>
                              <div>
                                <p className="text-xs text-muted-foreground">100% Watched</p>
                                <p className="text-sm font-medium">{toNum(currentMetrics.video_p100_watched).toLocaleString()}</p>
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="flex items-center gap-4 text-xs text-muted-foreground pt-2 border-t">
                          <div className="flex items-center gap-1">
                            <Zap className="h-3 w-3" />
                            <span>Active {toNum(currentMetrics.days_active_in_window)} of {selectedWindow === '3d' ? 3 : selectedWindow === '7d' ? 7 : 30} days</span>
                          </div>
                          {currentMetrics.last_activity_date && (
                            <span>Last activity: {parseLocalDate(currentMetrics.last_activity_date).toLocaleDateString()}</span>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="text-center py-8 text-muted-foreground text-sm">
                        No data available for this time window
                      </div>
                    )}
                </div>
              </div>
            ) : fallbackInsights ? (
              <div className="border-t pt-4">
                <h4 className="text-sm font-medium mb-3">{getPerformanceLabel()}</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="flex items-center gap-2">
                    <Eye className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Impressions</p>
                      <p className="text-sm font-medium">{fallbackInsights.impressions?.toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <MousePointerClick className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Clicks</p>
                      <p className="text-sm font-medium">{fallbackInsights.clicks?.toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Spend</p>
                      <p className="text-sm font-medium">${parseFloat(fallbackInsights.spend || '0').toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-muted-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">CTR</p>
                      <p className="text-sm font-medium">{parseFloat(fallbackInsights.ctr || '0').toFixed(2)}%</p>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-4 text-center">
                  Sync campaigns to see aggregated metrics with time windows and trends
                </p>
              </div>
            ) : (
              <div className="border-t pt-4 text-center py-8">
                <p className="text-muted-foreground text-sm">
                  No performance data available. Click sync to fetch latest metrics.
                </p>
              </div>
            )}
        </div>
        </CardContent>
      )}

      <CpaTrendModal
        isOpen={showTrendModal}
        onClose={() => setShowTrendModal(false)}
        objectType="campaign"
        objectId={campaign.campaign_id}
        objectName={campaign.campaign_name}
        timeWindow={selectedWindow}
      />
    </Card>
  );
}
