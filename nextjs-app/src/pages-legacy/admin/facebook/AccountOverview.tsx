import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  DollarSign, 
  Target, 
  MousePointer, 
  Eye, 
  TrendingUp,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  Layers,
  LayoutGrid,
  FileImage,
  Filter
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Legend
} from 'recharts';
import { format } from 'date-fns';

type TimeWindow = '3d' | '7d' | '30d';
type ObjectType = 'campaign' | 'adset' | 'ad';
type StatusFilter = 'all' | 'active' | 'paused';

interface AdAccount {
  id: number;
  account_id: string;
  account_name: string;
}

interface CampaignItem {
  id: number;
  campaign_id: string;
  campaign_name: string;
  status: string;
}

export default function AccountOverview() {
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('30d');
  const [objectType, setObjectType] = useState<ObjectType>('campaign');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [selectedCampaign, setSelectedCampaign] = useState<string>('all');
  const [expandedCampaigns, setExpandedCampaigns] = useState<Set<string>>(new Set());
  const [showTrend, setShowTrend] = useState(true);
  const [selectedMetrics, setSelectedMetrics] = useState<string[]>(['spend', 'conversions']);

  const days = timeWindow === '3d' ? 3 : timeWindow === '7d' ? 7 : 30;

  const { data: accounts } = useQuery<AdAccount[]>({
    queryKey: ['/api/facebook/accounts'],
  });

  const accountId = accounts?.[0]?.account_id;

  const { data: campaigns, isLoading: campaignsLoading } = useQuery<CampaignItem[]>({
    queryKey: ['/api/facebook/campaigns'],
    enabled: !!accounts && accounts.length > 0,
  });

  const { data: summaryData, isLoading: summaryLoading } = useQuery<any>({
    queryKey: ['/api/facebook/accounts', accountId, 'summary', timeWindow, statusFilter, selectedCampaign],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (selectedCampaign !== 'all') params.append('campaignId', selectedCampaign);
      params.append('viewLevel', objectType);
      const url = `/api/facebook/accounts/${accountId}/summary/${timeWindow}?${params.toString()}`;
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch summary');
      return res.json();
    },
    enabled: !!accountId,
  });

  const { data: analysisData, isLoading: analysisLoading } = useQuery<any>({
    queryKey: ['/api/facebook/object-analysis', selectedCampaign, timeWindow],
    queryFn: async () => {
      const campaignId = selectedCampaign !== 'all' ? selectedCampaign : campaigns?.[0]?.campaign_id;
      if (!campaignId) return null;
      const res = await fetch(`/api/facebook/object-analysis?objectType=campaign&objectId=${campaignId}&timeWindow=${timeWindow}`, { 
        credentials: 'include' 
      });
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!campaigns && campaigns.length > 0 && showTrend,
  });

  const filteredCampaigns = useMemo(() => {
    if (!campaigns) return [];
    return campaigns.filter(c => 
      statusFilter === 'all' || 
      (statusFilter === 'active' && c.status === 'ACTIVE') ||
      (statusFilter === 'paused' && c.status === 'PAUSED')
    );
  }, [campaigns, statusFilter]);

  const toggleCampaignExpand = (campaignId: string) => {
    setExpandedCampaigns(prev => {
      const next = new Set(prev);
      if (next.has(campaignId)) {
        next.delete(campaignId);
      } else {
        next.add(campaignId);
      }
      return next;
    });
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value || 0);
  };

  const formatNumber = (value: number) => {
    return new Intl.NumberFormat('en-US').format(value || 0);
  };

  const chartData = useMemo(() => {
    if (!analysisData?.daily_data) return [];
    return analysisData.daily_data.map((d: any) => ({
      ...d,
      dateLabel: format(new Date(d.date), 'MMM d'),
      ctr: d.impressions > 0 ? (d.clicks / d.impressions) * 100 : 0,
      cpc: d.clicks > 0 ? d.spend / d.clicks : 0,
      cpa: d.conversions > 0 ? d.spend / d.conversions : 0,
    }));
  }, [analysisData?.daily_data]);

  const allMetricConfigs: Record<string, { name: string; color: string; yAxisId: 'left' | 'right' }> = {
    spend: { name: 'Spend ($)', color: '#10b981', yAxisId: 'left' },
    conversions: { name: 'Conversions', color: '#3b82f6', yAxisId: 'right' },
    clicks: { name: 'Clicks', color: '#8b5cf6', yAxisId: 'right' },
    impressions: { name: 'Impressions', color: '#6b7280', yAxisId: 'right' },
  };

  const toggleMetric = (metric: string) => {
    setSelectedMetrics(prev => {
      if (prev.includes(metric)) {
        if (prev.length === 1) return prev;
        return prev.filter(m => m !== metric);
      }
      if (prev.length >= 2) {
        return [...prev.slice(1), metric];
      }
      return [...prev, metric];
    });
  };

  const cpa = summaryData?.conversions > 0 
    ? summaryData.spend / summaryData.conversions 
    : 0;
  const ctr = summaryData?.impressions > 0 
    ? (summaryData.clicks / summaryData.impressions) * 100 
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Filter by status:</span>
          <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
            <SelectTrigger className="w-[130px]" data-testid="select-status-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="active">Active Only</SelectItem>
              <SelectItem value="paused">Paused Only</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Time Window:</span>
          <div className="flex rounded-md border">
            {(['3d', '7d', '30d'] as TimeWindow[]).map((tw) => (
              <Button
                key={tw}
                variant={timeWindow === tw ? 'default' : 'ghost'}
                size="sm"
                className="rounded-none first:rounded-l-md last:rounded-r-md"
                onClick={() => setTimeWindow(tw)}
                data-testid={`button-timewindow-${tw}`}
              >
                {tw === '3d' ? '3 Days' : tw === '7d' ? '7 Days' : '30 Days'}
              </Button>
            ))}
          </div>
        </div>

        <div className="ml-auto text-sm text-muted-foreground">
          Showing {filteredCampaigns.length} of {campaigns?.length || 0} campaigns
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2 flex-wrap">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            <CardTitle>Account Performance Overview</CardTitle>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex rounded-md border">
              <Button
                variant={objectType === 'campaign' ? 'secondary' : 'ghost'}
                size="sm"
                className="rounded-none first:rounded-l-md gap-1"
                onClick={() => setObjectType('campaign')}
                data-testid="button-view-campaigns"
              >
                <Layers className="w-3 h-3" />
                Campaigns
              </Button>
              <Button
                variant={objectType === 'adset' ? 'secondary' : 'ghost'}
                size="sm"
                className="rounded-none gap-1"
                onClick={() => setObjectType('adset')}
                data-testid="button-view-adsets"
              >
                <LayoutGrid className="w-3 h-3" />
                Ad Sets
              </Button>
              <Button
                variant={objectType === 'ad' ? 'secondary' : 'ghost'}
                size="sm"
                className="rounded-none last:rounded-r-md gap-1"
                onClick={() => setObjectType('ad')}
                data-testid="button-view-ads"
              >
                <FileImage className="w-3 h-3" />
                Ads
              </Button>
            </div>

            <Select value={selectedCampaign} onValueChange={setSelectedCampaign}>
              <SelectTrigger className="w-[180px]" data-testid="select-campaign">
                <SelectValue placeholder="All Campaigns" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Campaigns</SelectItem>
                {campaigns?.map(c => (
                  <SelectItem key={c.campaign_id} value={c.campaign_id}>
                    {c.campaign_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <span className="text-sm text-muted-foreground">
              Last {days} Days
            </span>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            <Card className="bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 mb-1">
                  <DollarSign className="w-4 h-4" />
                  <span className="text-xs font-medium uppercase">Total Spend</span>
                </div>
                {summaryLoading ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">
                    {formatCurrency(summaryData?.spend)}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 mb-1">
                  <Target className="w-4 h-4" />
                  <span className="text-xs font-medium uppercase">Conversions</span>
                  <Badge variant="destructive" className="text-[10px] px-1 py-0">Priority</Badge>
                </div>
                {summaryLoading ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <div className="text-2xl font-bold text-amber-700 dark:text-amber-300">
                    {formatNumber(summaryData?.conversions)}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 mb-1">
                  <DollarSign className="w-4 h-4" />
                  <span className="text-xs font-medium uppercase">Cost Per Result</span>
                </div>
                <div className="text-xs text-muted-foreground mb-1">CPA</div>
                {summaryLoading ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <div className="text-2xl font-bold text-blue-700 dark:text-blue-300">
                    {formatCurrency(cpa)}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="bg-purple-50 dark:bg-purple-950/30 border-purple-200 dark:border-purple-800">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 text-purple-600 dark:text-purple-400 mb-1">
                  <Eye className="w-4 h-4" />
                  <span className="text-xs font-medium uppercase">Impressions</span>
                </div>
                {summaryLoading ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <div className="text-2xl font-bold text-purple-700 dark:text-purple-300">
                    {formatNumber(summaryData?.impressions)}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800">
              <CardContent className="pt-4">
                <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400 mb-1">
                  <MousePointer className="w-4 h-4" />
                  <span className="text-xs font-medium uppercase">Clicks</span>
                </div>
                {summaryLoading ? (
                  <Skeleton className="h-8 w-24" />
                ) : (
                  <>
                    <div className="text-2xl font-bold text-rose-700 dark:text-rose-300">
                      {formatNumber(summaryData?.clicks)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      CTR: {ctr.toFixed(2)}%
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2 flex-wrap gap-2">
              <CardTitle className="text-base">Performance Trend</CardTitle>
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1">
                  {Object.entries(allMetricConfigs).map(([key, config]) => (
                    <Button
                      key={key}
                      variant={selectedMetrics.includes(key) ? "default" : "outline"}
                      size="sm"
                      onClick={() => toggleMetric(key)}
                      className="h-7 text-xs px-2 gap-1"
                      style={selectedMetrics.includes(key) ? { backgroundColor: config.color, borderColor: config.color } : {}}
                      data-testid={`metric-toggle-${key}`}
                    >
                      <span 
                        className="w-2 h-2 rounded-full" 
                        style={{ backgroundColor: selectedMetrics.includes(key) ? 'white' : config.color }}
                      />
                      {config.name.replace(' ($)', '')}
                    </Button>
                  ))}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowTrend(!showTrend)}
                  className="h-7"
                  data-testid="button-toggle-trend"
                >
                  <TrendingUp className="w-3 h-3 mr-1" />
                  {showTrend ? 'Hide' : 'Show'} Trend
                </Button>
              </div>
            </CardHeader>
            {showTrend && (
              <CardContent>
                {analysisLoading ? (
                  <div className="h-[300px] flex items-center justify-center">
                    <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
                  </div>
                ) : chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis 
                        dataKey="dateLabel" 
                        tick={{ fontSize: 12 }}
                        className="text-muted-foreground"
                      />
                      <YAxis 
                        yAxisId="left"
                        tick={{ fontSize: 12 }}
                        tickFormatter={(v) => `$${v}`}
                        className="text-muted-foreground"
                      />
                      <YAxis 
                        yAxisId="right"
                        orientation="right"
                        tick={{ fontSize: 12 }}
                        className="text-muted-foreground"
                      />
                      <Tooltip 
                        formatter={(value: number, name: string) => {
                          if (name === 'Spend ($)') return [formatCurrency(value), 'Spend'];
                          return [formatNumber(value), name];
                        }}
                      />
                      <Legend />
                      {selectedMetrics.map(metric => {
                        const config = allMetricConfigs[metric];
                        if (!config) return null;
                        return (
                          <Line 
                            key={metric}
                            yAxisId={config.yAxisId}
                            type="monotone" 
                            dataKey={metric} 
                            stroke={config.color} 
                            strokeWidth={2}
                            dot={{ r: 3, fill: config.color }}
                            name={config.name}
                          />
                        );
                      })}
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                    No trend data available for this time period
                  </div>
                )}
              </CardContent>
            )}
          </Card>
        </CardContent>
      </Card>

      <div className="space-y-2">
        {campaignsLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="py-4">
                <Skeleton className="h-6 w-full" />
              </CardContent>
            </Card>
          ))
        ) : filteredCampaigns.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No campaigns found matching the current filters
            </CardContent>
          </Card>
        ) : (
          filteredCampaigns.map(campaign => (
            <Card key={campaign.campaign_id} className="hover-elevate">
              <CardContent className="py-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 w-6 p-0"
                      onClick={() => toggleCampaignExpand(campaign.campaign_id)}
                      data-testid={`button-expand-${campaign.campaign_id}`}
                    >
                      {expandedCampaigns.has(campaign.campaign_id) ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </Button>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{campaign.campaign_name}</span>
                        <Badge 
                          variant={campaign.status === 'ACTIVE' ? 'default' : 'secondary'}
                          className={campaign.status === 'ACTIVE' ? 'bg-green-500' : ''}
                        >
                          {campaign.status}
                        </Badge>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" data-testid={`button-details-${campaign.campaign_id}`}>
                      Details
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <RefreshCw className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
