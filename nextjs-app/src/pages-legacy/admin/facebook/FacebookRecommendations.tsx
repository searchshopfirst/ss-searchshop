import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format, subDays } from 'date-fns';
import type { DateRange } from 'react-day-picker';
import {
  AlertTriangle,
  TrendingUp,
  DollarSign,
  Lightbulb,
  Target,
  Pause,
  Play,
  ArrowRightLeft,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Info,
  Users,
  Clock,
  MapPin,
  ClipboardList,
  CalendarIcon,
  Layers,
  LayoutGrid,
  FileImage,
  BarChart3,
  Eye,
  EyeOff,
  X,
  MousePointerClick,
  Calculator,
} from 'lucide-react';
import { Link } from 'wouter';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useToast } from '@/hooks/use-toast';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { ScoreDetailsModal } from '@/components/facebook/ScoreDetailsModal';
import AdVariationGenerator from '@/components/facebook/AdVariationGeneratorModal';

type TimeWindow = '3d' | '7d' | '30d' | 'custom';

interface Recommendation {
  id: string;
  type: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  impact: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  reasoning: string;
  estimated_impact: string;
  object_type: string;
  object_id?: string;
  object_name?: string;
  campaign_id?: string;
  campaign_name?: string;
  adset_id?: string;
  adset_name?: string;
  action_label?: string;
  current_value?: number;
  target_value?: number;
  potential_savings?: number;
  potential_gain?: number;
  is_ignored?: boolean;
  score_details?: {
    overall_score: number;
    efficiency_score?: number;
    performance_score?: number;
    quality_score?: number;
    volume_score?: number;
    performance_tier?: string;
  };
}

interface RecommendationSummary {
  total_recommendations: number;
  by_priority: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  total_potential_savings: number;
  total_potential_gain: number;
}

interface AIInsight {
  id: string;
  title: string;
  insight: string;
  category: 'strategy' | 'optimization' | 'opportunity' | 'warning';
  confidence: 'high' | 'medium' | 'low';
  actionable_steps: string[];
}

export default function FacebookRecommendations() {
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('30d');
  const [customDateRange, setCustomDateRange] = useState<DateRange | undefined>({
    from: subDays(new Date(), 14),
    to: new Date()
  });
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'recommendations' | 'insights'>('recommendations');
  const [confirmAction, setConfirmAction] = useState<{
    objectId: string;
    objectName: string;
    objectType: 'campaign' | 'adset' | 'ad';
    action: 'pause' | 'enable';
    reason: string;
  } | null>(null);
  const [scoreModalData, setScoreModalData] = useState<{
    overall_score: number;
    efficiency_score?: number;
    performance_score?: number;
    quality_score?: number;
    volume_score?: number;
    performance_tier?: string;
    object_name?: string;
  } | null>(null);
  const [variationGenerator, setVariationGenerator] = useState<{
    adId: string;
    adName: string;
  } | null>(null);
  const [analysisModal, setAnalysisModal] = useState<{
    objectId: string;
    objectName: string;
    objectType: 'campaign' | 'adset' | 'ad';
  } | null>(null);
  const [analysisTimeWindow, setAnalysisTimeWindow] = useState<TimeWindow>('30d');
  const [analysisCustomDateRange, setAnalysisCustomDateRange] = useState<{ from?: Date; to?: Date }>({});
  const [showTrendLine, setShowTrendLine] = useState(false);
  const [selectedMetrics, setSelectedMetrics] = useState<string[]>(['spend', 'conversions']);
  const [metricsInitialized, setMetricsInitialized] = useState(false);
  const { toast } = useToast();

  // Load selected metrics from localStorage on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem('fb_graph_selected_metrics');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSelectedMetrics(parsed);
        }
      }
    } catch {
      // localStorage may not be available - use default metrics
    }
    setMetricsInitialized(true);
  }, []);

  // Persist selected metrics to localStorage (only after initial load)
  useEffect(() => {
    if (metricsInitialized) {
      localStorage.setItem('fb_graph_selected_metrics', JSON.stringify(selectedMetrics));
    }
  }, [selectedMetrics, metricsInitialized]);

  const { data: recommendationsData, isLoading: isLoadingRecs } = useQuery({
    queryKey: ['/api/facebook/recommendations', timeWindow, customDateRange?.from?.toISOString(), customDateRange?.to?.toISOString()],
    queryFn: async () => {
      const url = new URL('/api/facebook/recommendations', window.location.origin);
      url.searchParams.set('timeWindow', timeWindow);
      if (timeWindow === 'custom' && customDateRange?.from && customDateRange?.to) {
        url.searchParams.set('startDate', format(customDateRange.from, 'yyyy-MM-dd'));
        url.searchParams.set('endDate', format(customDateRange.to, 'yyyy-MM-dd'));
      }
      const response = await fetch(url.toString(), {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch recommendations');
      return response.json();
    },
    enabled: timeWindow !== 'custom' || (!!customDateRange?.from && !!customDateRange?.to),
  });

  const { data: insightsData, isLoading: isLoadingInsights } = useQuery({
    queryKey: ['/api/facebook/ai-insights', timeWindow, customDateRange?.from?.toISOString(), customDateRange?.to?.toISOString()],
    queryFn: async () => {
      const url = new URL('/api/facebook/ai-insights', window.location.origin);
      url.searchParams.set('timeWindow', timeWindow);
      if (timeWindow === 'custom' && customDateRange?.from && customDateRange?.to) {
        url.searchParams.set('startDate', format(customDateRange.from, 'yyyy-MM-dd'));
        url.searchParams.set('endDate', format(customDateRange.to, 'yyyy-MM-dd'));
      }
      const response = await fetch(url.toString(), {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch AI insights');
      return response.json();
    },
    enabled: activeTab === 'insights' && (timeWindow !== 'custom' || (!!customDateRange?.from && !!customDateRange?.to)),
  });

  // Query for analysis modal data
  const { data: analysisData, isLoading: isLoadingAnalysis } = useQuery({
    queryKey: ['/api/facebook/object-analysis', analysisModal?.objectId, analysisModal?.objectType, analysisTimeWindow, analysisCustomDateRange?.from?.toISOString(), analysisCustomDateRange?.to?.toISOString()],
    queryFn: async () => {
      if (!analysisModal) return null;
      const url = new URL('/api/facebook/object-analysis', window.location.origin);
      url.searchParams.set('objectId', analysisModal.objectId);
      url.searchParams.set('objectType', analysisModal.objectType);
      url.searchParams.set('timeWindow', analysisTimeWindow);
      if (analysisTimeWindow === 'custom' && analysisCustomDateRange?.from && analysisCustomDateRange?.to) {
        url.searchParams.set('startDate', format(analysisCustomDateRange.from, 'yyyy-MM-dd'));
        url.searchParams.set('endDate', format(analysisCustomDateRange.to, 'yyyy-MM-dd'));
      }
      const response = await fetch(url.toString(), {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch analysis data');
      return response.json();
    },
    enabled: !!analysisModal && (analysisTimeWindow !== 'custom' || (!!analysisCustomDateRange?.from && !!analysisCustomDateRange?.to)),
  });

  const recommendations: Recommendation[] = recommendationsData?.recommendations || [];
  const allRecommendations: Recommendation[] = recommendationsData?.all_recommendations || [];
  const ignoredCount: number = recommendationsData?.ignored_count || 0;
  const summary: RecommendationSummary = recommendationsData?.summary || {
    total_recommendations: 0,
    by_priority: { critical: 0, high: 0, medium: 0, low: 0 },
    total_potential_savings: 0,
    total_potential_gain: 0,
  };
  const insights: AIInsight[] = insightsData?.insights || [];
  
  // Fetch campaigns for filter dropdown
  const { data: campaignsData } = useQuery<{ rankings: Array<{ object_id: string; object_name: string }> }>({
    queryKey: [`/api/facebook/rankings/campaign?timeWindow=${timeWindow}&includeInactive=true`],
  });
  
  // Fetch ad sets for filter dropdown
  const { data: adsetsData } = useQuery<{ rankings: Array<{ object_id: string; object_name: string; campaign_id?: string }> }>({
    queryKey: [`/api/facebook/rankings/adset?timeWindow=${timeWindow}&includeInactive=true`],
  });
  
  // State for showing ignored recommendations
  const [showIgnored, setShowIgnored] = useState(false);
  
  // State for filtering by object level
  const [levelFilter, setLevelFilter] = useState<'all' | 'campaign' | 'adset' | 'ad'>('all');
  
  // State for secondary filters (campaign and ad set)
  const [campaignFilter, setCampaignFilter] = useState<string>('all');
  const [adsetFilter, setAdsetFilter] = useState<string>('all');
  
  // Get campaigns from rankings data
  const uniqueCampaigns = (campaignsData?.rankings || []).map(c => ({
    id: c.object_id,
    name: c.object_name
  }));
  
  // Get ad sets from rankings data, filtered by campaign if selected
  const uniqueAdsets = (adsetsData?.rankings || [])
    .filter(adset => campaignFilter === 'all' || adset.campaign_id === campaignFilter)
    .map(adset => ({
      id: adset.object_id,
      name: adset.object_name,
      campaign_id: adset.campaign_id
    }));
  
  // Reset secondary filters when level filter changes
  const handleLevelFilterChange = (level: 'all' | 'campaign' | 'adset' | 'ad') => {
    setLevelFilter(level);
    if (level === 'all' || level === 'campaign') {
      setCampaignFilter('all');
      setAdsetFilter('all');
    } else if (level === 'adset') {
      setAdsetFilter('all');
    }
  };
  
  // Get the list to display based on showIgnored toggle, level filter, and secondary filters
  const displayedRecommendations = (showIgnored ? allRecommendations : recommendations)
    .filter(rec => levelFilter === 'all' || rec.object_type === levelFilter)
    .filter(rec => campaignFilter === 'all' || rec.campaign_id === campaignFilter)
    .filter(rec => adsetFilter === 'all' || rec.adset_id === adsetFilter);

  // Mutation for pausing objects (campaigns, ad sets, ads)
  const pauseObject = useMutation({
    mutationFn: async ({ objectId, objectType, reason }: { objectId: string; objectType: 'campaign' | 'adset' | 'ad'; reason: string }) => {
      const endpoint = objectType === 'campaign' 
        ? `/api/facebook/campaigns/${objectId}/pause`
        : objectType === 'adset'
        ? `/api/facebook/adsets/${objectId}/pause`
        : `/api/facebook/ads/${objectId}/pause`;
      const response = await apiRequest(endpoint, 'POST', { reason });
      return response.json();
    },
    onSuccess: (data, variables) => {
      const typeLabel = variables.objectType === 'campaign' ? 'Campaign' : variables.objectType === 'adset' ? 'Ad Set' : 'Ad';
      toast({
        title: `${typeLabel} Paused`,
        description: `Successfully paused ${typeLabel.toLowerCase()}. Action has been logged.`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/facebook/recommendations'] });
      queryClient.invalidateQueries({ queryKey: ['/api/facebook/performance'] });
      queryClient.invalidateQueries({ queryKey: ['/api/facebook/rankings'] });
    },
    onError: (error: any, variables) => {
      const typeLabel = variables.objectType === 'campaign' ? 'campaign' : variables.objectType === 'adset' ? 'ad set' : 'ad';
      toast({
        title: 'Error',
        description: error.message || `Failed to pause ${typeLabel}`,
        variant: 'destructive',
      });
    },
  });

  // Mutation for enabling objects (campaigns, ad sets, ads)
  const enableObject = useMutation({
    mutationFn: async ({ objectId, objectType, reason }: { objectId: string; objectType: 'campaign' | 'adset' | 'ad'; reason: string }) => {
      const endpoint = objectType === 'campaign' 
        ? `/api/facebook/campaigns/${objectId}/enable`
        : objectType === 'adset'
        ? `/api/facebook/adsets/${objectId}/enable`
        : `/api/facebook/ads/${objectId}/enable`;
      const response = await apiRequest(endpoint, 'POST', { reason });
      return response.json();
    },
    onSuccess: (data, variables) => {
      const typeLabel = variables.objectType === 'campaign' ? 'Campaign' : variables.objectType === 'adset' ? 'Ad Set' : 'Ad';
      toast({
        title: `${typeLabel} Enabled`,
        description: `Successfully enabled ${typeLabel.toLowerCase()}. Action has been logged.`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/facebook/recommendations'] });
      queryClient.invalidateQueries({ queryKey: ['/api/facebook/performance'] });
      queryClient.invalidateQueries({ queryKey: ['/api/facebook/rankings'] });
    },
    onError: (error: any, variables) => {
      const typeLabel = variables.objectType === 'campaign' ? 'campaign' : variables.objectType === 'adset' ? 'ad set' : 'ad';
      toast({
        title: 'Error',
        description: error.message || `Failed to enable ${typeLabel}`,
        variant: 'destructive',
      });
    },
  });

  // Mutation for ignoring recommendations
  const ignoreRecommendation = useMutation({
    mutationFn: async ({ objectId, objectType, recommendationType }: { objectId: string; objectType: string; recommendationType: string }) => {
      const response = await apiRequest('/api/facebook/recommendations/ignore', 'POST', {
        objectId,
        objectType,
        recommendationType,
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: 'Recommendation Ignored',
        description: 'This recommendation will be hidden. You can view ignored items using the toggle.',
      });
      queryClient.invalidateQueries({ queryKey: ['/api/facebook/recommendations'] });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to ignore recommendation',
        variant: 'destructive',
      });
    },
  });

  // Mutation for un-ignoring recommendations
  const unignoreRecommendation = useMutation({
    mutationFn: async ({ objectId, recommendationType }: { objectId: string; recommendationType: string }) => {
      const response = await fetch(`/api/facebook/recommendations/ignore?objectId=${objectId}&recommendationType=${recommendationType}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to restore recommendation');
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: 'Recommendation Restored',
        description: 'This recommendation is now visible again.',
      });
      queryClient.invalidateQueries({ queryKey: ['/api/facebook/recommendations'] });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message || 'Failed to restore recommendation',
        variant: 'destructive',
      });
    },
  });

  const handleIgnore = (rec: Recommendation) => {
    if (!rec.object_id) return;
    ignoreRecommendation.mutate({
      objectId: rec.object_id,
      objectType: rec.object_type,
      recommendationType: rec.type,
    });
  };

  const handleUnignore = (rec: Recommendation) => {
    if (!rec.object_id) return;
    unignoreRecommendation.mutate({
      objectId: rec.object_id,
      recommendationType: rec.type,
    });
  };

  const handleAction = (rec: Recommendation) => {
    if (!rec.object_id) return;

    if (rec.type === 'pause_campaign') {
      setConfirmAction({
        objectId: rec.object_id,
        objectName: rec.object_name || 'Unknown Campaign',
        objectType: 'campaign',
        action: 'pause',
        reason: rec.reasoning,
      });
    } else if (rec.type === 'activate_campaign') {
      setConfirmAction({
        objectId: rec.object_id,
        objectName: rec.object_name || 'Unknown Campaign',
        objectType: 'campaign',
        action: 'enable',
        reason: rec.reasoning,
      });
    } else if (rec.type === 'audience_pause') {
      setConfirmAction({
        objectId: rec.object_id,
        objectName: rec.object_name || 'Unknown Ad Set',
        objectType: 'adset',
        action: 'pause',
        reason: rec.reasoning,
      });
    } else if (rec.type === 'ad_pause') {
      setConfirmAction({
        objectId: rec.object_id,
        objectName: rec.object_name || 'Unknown Ad',
        objectType: 'ad',
        action: 'pause',
        reason: rec.reasoning,
      });
    } else if (rec.type === 'ad_refresh' || rec.type === 'creative_optimization') {
      setVariationGenerator({
        adId: rec.object_id,
        adName: rec.object_name || 'Unknown Ad',
      });
    }
  };

  const executeAction = () => {
    if (!confirmAction) return;

    if (confirmAction.action === 'pause') {
      pauseObject.mutate({
        objectId: confirmAction.objectId,
        objectType: confirmAction.objectType,
        reason: confirmAction.reason,
      });
    } else if (confirmAction.action === 'enable') {
      enableObject.mutate({
        objectId: confirmAction.objectId,
        objectType: confirmAction.objectType,
        reason: confirmAction.reason,
      });
    }

    setConfirmAction(null);
  };

  const getPriorityConfig = (priority: string) => {
    switch (priority) {
      case 'critical':
        return { color: 'destructive', icon: AlertCircle };
      case 'high':
        return { color: 'default', icon: AlertTriangle };
      case 'medium':
        return { color: 'secondary', icon: Info };
      case 'low':
        return { color: 'outline', icon: CheckCircle2 };
      default:
        return { color: 'outline', icon: Info };
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'budget_shift':
        return ArrowRightLeft;
      case 'pause_campaign':
        return Pause;
      case 'activate_campaign':
        return Play;
      case 'performance_alert':
        return AlertTriangle;
      case 'creative_optimization':
        return Lightbulb;
      case 'audience_expansion':
        return Target;
      case 'audience_pause':
        return Users;
      case 'temporal_optimization':
        return Clock;
      case 'geographic_optimization':
        return MapPin;
      case 'bid_adjustment':
        return DollarSign;
      case 'strategic_insight':
        return Sparkles;
      default:
        return Info;
    }
  };

  const getCategoryConfig = (category: string) => {
    switch (category) {
      case 'strategy':
        return { color: 'default', icon: Target };
      case 'optimization':
        return { color: 'secondary', icon: TrendingUp };
      case 'opportunity':
        return { color: 'default', icon: Lightbulb };
      case 'warning':
        return { color: 'destructive', icon: AlertTriangle };
      default:
        return { color: 'outline', icon: Info };
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold" data-testid="heading-recommendations">
            Smart Recommendations
          </h1>
          <p className="text-muted-foreground mt-1">
            AI-powered insights and actionable recommendations to optimize your campaigns
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Tabs value={timeWindow} onValueChange={(v: any) => setTimeWindow(v)}>
            <TabsList>
              <TabsTrigger value="3d" data-testid="time-tab-3d">3 Days</TabsTrigger>
              <TabsTrigger value="7d" data-testid="time-tab-7d">7 Days</TabsTrigger>
              <TabsTrigger value="30d" data-testid="time-tab-30d">30 Days</TabsTrigger>
              <TabsTrigger value="custom" data-testid="time-tab-custom">Custom</TabsTrigger>
            </TabsList>
          </Tabs>
          {timeWindow === 'custom' && (
            <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2" data-testid="button-date-range">
                  <CalendarIcon className="h-4 w-4" />
                  {customDateRange?.from && customDateRange?.to ? (
                    <span>
                      {format(customDateRange.from, 'MMM d')} - {format(customDateRange.to, 'MMM d, yyyy')}
                    </span>
                  ) : (
                    <span>Pick dates</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <div className="flex">
                  <div className="flex flex-col gap-1 p-3 border-r bg-muted/30">
                    <p className="text-xs font-medium text-muted-foreground mb-2">Quick Select</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="justify-start text-xs h-7"
                      data-testid="button-preset-yesterday"
                      onClick={() => {
                        const yesterday = subDays(new Date(), 1);
                        setCustomDateRange({ from: yesterday, to: yesterday });
                        setDatePickerOpen(false);
                      }}
                    >
                      Yesterday
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="justify-start text-xs h-7"
                      data-testid="button-preset-last7"
                      onClick={() => {
                        setCustomDateRange({ from: subDays(new Date(), 7), to: subDays(new Date(), 1) });
                        setDatePickerOpen(false);
                      }}
                    >
                      Last 7 Days
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="justify-start text-xs h-7"
                      data-testid="button-preset-last14"
                      onClick={() => {
                        setCustomDateRange({ from: subDays(new Date(), 14), to: subDays(new Date(), 1) });
                        setDatePickerOpen(false);
                      }}
                    >
                      Last 14 Days
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="justify-start text-xs h-7"
                      data-testid="button-preset-last30"
                      onClick={() => {
                        setCustomDateRange({ from: subDays(new Date(), 30), to: subDays(new Date(), 1) });
                        setDatePickerOpen(false);
                      }}
                    >
                      Last 30 Days
                    </Button>
                  </div>
                  <Calendar
                    initialFocus
                    mode="range"
                    defaultMonth={customDateRange?.from}
                    selected={customDateRange}
                    onSelect={(range) => {
                      setCustomDateRange(range);
                      if (range?.from && range?.to) {
                        setDatePickerOpen(false);
                      }
                    }}
                    numberOfMonths={2}
                    disabled={(date) => date > new Date()}
                    data-testid="calendar-date-range"
                  />
                </div>
              </PopoverContent>
            </Popover>
          )}
          <Link href="/facebook/recommendation-report">
            <Button variant="default" data-testid="button-detail-report">
              <ClipboardList className="h-4 w-4 mr-2" />
              Detail Report
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Recommendations</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{summary.total_recommendations}</div>
            <div className="flex gap-2 mt-2 text-xs">
              {summary.by_priority.critical > 0 && (
                <Badge variant="destructive" className="text-xs">
                  {summary.by_priority.critical} Critical
                </Badge>
              )}
              {summary.by_priority.high > 0 && (
                <Badge variant="default" className="text-xs">
                  {summary.by_priority.high} High
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Potential Savings</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600 dark:text-green-400">
              {formatCurrency(summary.total_potential_savings)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">From optimization</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Potential Gains</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600 dark:text-blue-400">
              {formatCurrency(summary.total_potential_gain)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">From reallocation</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Impact</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-primary">
              {formatCurrency(summary.total_potential_savings + summary.total_potential_gain)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Combined opportunity</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="recommendations" data-testid="tab-recommendations">
            Rule-Based Recommendations ({recommendations.length})
          </TabsTrigger>
          <TabsTrigger value="insights" data-testid="tab-insights">
            <Sparkles className="h-4 w-4 mr-2" />
            AI Strategic Insights
          </TabsTrigger>
        </TabsList>

        {/* Rule-Based Recommendations */}
        <TabsContent value="recommendations" className="space-y-4">
          {/* Filters Row */}
          <div className="flex items-center justify-between gap-4 flex-wrap">
            {/* Level Filter */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-muted-foreground">Filter by:</span>
              <div className="flex gap-1">
                <Button
                  variant={levelFilter === 'all' ? "default" : "outline"}
                  size="sm"
                  onClick={() => handleLevelFilterChange('all')}
                  className="h-8"
                  data-testid="filter-all"
                >
                  All
                </Button>
                <Button
                  variant={levelFilter === 'campaign' ? "default" : "outline"}
                  size="sm"
                  onClick={() => handleLevelFilterChange('campaign')}
                  className={`h-8 gap-1 ${levelFilter === 'campaign' ? 'bg-blue-500 hover:bg-blue-600' : 'text-blue-600 border-blue-300 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/30'}`}
                  data-testid="filter-campaign"
                >
                  <Layers className="h-3.5 w-3.5" />
                  Campaigns
                </Button>
                <Button
                  variant={levelFilter === 'adset' ? "default" : "outline"}
                  size="sm"
                  onClick={() => handleLevelFilterChange('adset')}
                  className={`h-8 gap-1 ${levelFilter === 'adset' ? 'bg-purple-500 hover:bg-purple-600' : 'text-purple-600 border-purple-300 hover:bg-purple-50 dark:text-purple-400 dark:hover:bg-purple-950/30'}`}
                  data-testid="filter-adset"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  Ad Sets
                </Button>
                <Button
                  variant={levelFilter === 'ad' ? "default" : "outline"}
                  size="sm"
                  onClick={() => handleLevelFilterChange('ad')}
                  className={`h-8 gap-1 ${levelFilter === 'ad' ? 'bg-green-500 hover:bg-green-600' : 'text-green-600 border-green-300 hover:bg-green-50 dark:text-green-400 dark:hover:bg-green-950/30'}`}
                  data-testid="filter-ad"
                >
                  <FileImage className="h-3.5 w-3.5" />
                  Ads
                </Button>
              </div>
              
              {/* Secondary Filters - Campaign dropdown for Ad Sets and Ads */}
              {(levelFilter === 'adset' || levelFilter === 'ad') && (
                <Select value={campaignFilter} onValueChange={(value) => { setCampaignFilter(value); setAdsetFilter('all'); }}>
                  <SelectTrigger className="h-8 w-[200px] text-blue-600 border-blue-300 dark:text-blue-400" data-testid="filter-campaign-dropdown">
                    <Layers className="h-3.5 w-3.5 mr-1 flex-shrink-0" />
                    <SelectValue placeholder="All Campaigns" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Campaigns</SelectItem>
                    {uniqueCampaigns.map((campaign) => (
                      <SelectItem key={campaign.id} value={campaign.id}>
                        {campaign.name.length > 30 ? campaign.name.slice(0, 30) + '...' : campaign.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              
              {/* Ad Set dropdown for Ads */}
              {levelFilter === 'ad' && (
                <Select value={adsetFilter} onValueChange={setAdsetFilter}>
                  <SelectTrigger className="h-8 w-[200px] text-purple-600 border-purple-300 dark:text-purple-400" data-testid="filter-adset-dropdown">
                    <LayoutGrid className="h-3.5 w-3.5 mr-1 flex-shrink-0" />
                    <SelectValue placeholder="All Ad Sets" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Ad Sets</SelectItem>
                    {uniqueAdsets.length === 0 ? (
                      <SelectItem value="none" disabled>No ad sets found</SelectItem>
                    ) : (
                      uniqueAdsets.map((adset) => (
                        <SelectItem key={adset.id} value={adset.id}>
                          {adset.name.length > 30 ? adset.name.slice(0, 30) + '...' : adset.name}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              )}
            </div>
            
            {/* Show Ignored Toggle */}
            {ignoredCount > 0 && (
              <Button
                variant={showIgnored ? "secondary" : "outline"}
                size="sm"
                onClick={() => setShowIgnored(!showIgnored)}
                className="gap-2 h-8"
                data-testid="toggle-show-ignored"
              >
                {showIgnored ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                {showIgnored ? 'Hide Ignored' : `Show Ignored (${ignoredCount})`}
              </Button>
            )}
          </div>
          
          {isLoadingRecs ? (
            <div className="text-center py-12 text-muted-foreground">Loading recommendations...</div>
          ) : displayedRecommendations.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <CheckCircle2 className="h-12 w-12 mx-auto mb-4 text-green-500" />
                <h3 className="text-lg font-semibold mb-2">
                  {levelFilter !== 'all' ? `No ${levelFilter === 'campaign' ? 'Campaign' : levelFilter === 'adset' ? 'Ad Set' : 'Ad'} Recommendations` : 'All Clear!'}
                </h3>
                <p className="text-muted-foreground">
                  {levelFilter !== 'all' 
                    ? `No recommendations found for ${levelFilter === 'campaign' ? 'campaigns' : levelFilter === 'adset' ? 'ad sets' : 'ads'}. Try selecting a different filter.`
                    : ignoredCount > 0 
                    ? `No active recommendations. You have ${ignoredCount} ignored recommendation${ignoredCount > 1 ? 's' : ''}.`
                    : 'No critical recommendations at this time. Your campaigns are performing well.'}
                </p>
              </CardContent>
            </Card>
          ) : (
            <Accordion type="multiple" className="space-y-2">
              {displayedRecommendations.map((rec) => {
                const priorityConfig = getPriorityConfig(rec.priority);
                const TypeIcon = getTypeIcon(rec.type);

                return (
                  <AccordionItem 
                    key={rec.id} 
                    value={rec.id}
                    className={`border rounded-lg px-4 ${
                      rec.is_ignored
                        ? 'opacity-60 bg-muted/50 border-dashed'
                        : rec.priority === 'critical'
                        ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800'
                        : rec.object_type === 'campaign' 
                        ? 'bg-blue-50 dark:bg-blue-950/20' 
                        : rec.object_type === 'adset'
                        ? 'bg-purple-50 dark:bg-purple-950/20'
                        : rec.object_type === 'ad'
                        ? 'bg-green-50 dark:bg-green-950/20'
                        : ''
                    }`}
                    data-testid={`recommendation-${rec.id}`}
                  >
                    <AccordionTrigger className="hover:no-underline py-4">
                      <div className="flex items-start justify-between gap-4 w-full pr-4">
                        <div className="flex-1 text-left">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <TypeIcon className="h-5 w-5 text-primary" />
                            <span className="font-semibold text-base">{rec.title}</span>
                            <Badge 
                              className={`text-xs text-white ${
                                rec.object_type === 'campaign' 
                                  ? 'bg-blue-500 hover:bg-blue-600' 
                                  : rec.object_type === 'adset'
                                  ? 'bg-purple-500 hover:bg-purple-600'
                                  : rec.object_type === 'ad'
                                  ? 'bg-green-500 hover:bg-green-600'
                                  : 'bg-gray-500 hover:bg-gray-600'
                              }`}
                              data-testid={`level-badge-${rec.id}`}
                            >
                              {rec.object_type === 'campaign' && <Layers className="h-3 w-3 mr-1" />}
                              {rec.object_type === 'adset' && <LayoutGrid className="h-3 w-3 mr-1" />}
                              {rec.object_type === 'ad' && <FileImage className="h-3 w-3 mr-1" />}
                              {rec.object_type === 'adset' ? 'Ad Set' : rec.object_type.charAt(0).toUpperCase() + rec.object_type.slice(1)} Level
                            </Badge>
                            <Badge variant={priorityConfig.color as any}>
                              {rec.priority.toUpperCase()}
                            </Badge>
                            {rec.is_ignored && (
                              <Badge variant="secondary" className="gap-1">
                                <EyeOff className="h-3 w-3" />
                                Ignored
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{rec.description}</p>
                        </div>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="pb-4 space-y-4">
                      {/* Clickable Performance Score Badge */}
                      {rec.score_details && (
                        <div>
                          <Badge
                            variant="outline"
                            className="cursor-pointer hover-elevate"
                            onClick={() => setScoreModalData({ ...rec.score_details!, object_name: rec.object_name })}
                            data-testid={`score-badge-${rec.id}`}
                          >
                            Performance Score: {rec.score_details.overall_score}/100 - Click for details
                          </Badge>
                        </div>
                      )}

                      {/* Recommended Action */}
                      <Alert className={rec.priority === 'critical' 
                        ? "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800" 
                        : "bg-primary/5 border-primary/20"
                      }>
                        <Lightbulb className={rec.priority === 'critical' ? "h-4 w-4 text-red-600 dark:text-red-400" : "h-4 w-4 text-primary"} />
                        <AlertTitle className={rec.priority === 'critical' ? "text-red-600 dark:text-red-400" : "text-primary"}>Recommended Action</AlertTitle>
                        <AlertDescription className="text-foreground">
                          {rec.action_label || 'Review and optimize based on the insights below'}
                        </AlertDescription>
                      </Alert>

                      <div>
                        <p className="text-sm text-muted-foreground mb-2">
                          <strong>Why:</strong> {rec.reasoning}
                        </p>
                        <Alert>
                          <TrendingUp className="h-4 w-4" />
                          <AlertTitle>Estimated Impact</AlertTitle>
                          <AlertDescription>{rec.estimated_impact}</AlertDescription>
                        </Alert>
                      </div>

                      {(rec.potential_savings || rec.potential_gain) && (
                        <div className="flex gap-4 text-sm">
                          {rec.potential_savings && rec.potential_savings > 0 && (
                            <div>
                              <span className="text-muted-foreground">Potential Savings: </span>
                              <span className="font-semibold text-green-600 dark:text-green-400">
                                {formatCurrency(rec.potential_savings)}
                              </span>
                            </div>
                          )}
                          {rec.potential_gain && rec.potential_gain > 0 && (
                            <div>
                              <span className="text-muted-foreground">Potential Gain: </span>
                              <span className="font-semibold text-blue-600 dark:text-blue-400">
                                {formatCurrency(rec.potential_gain)}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {rec.object_name && (
                        <div className="text-sm">
                          <span className="text-muted-foreground">Affected: </span>
                          <Badge variant="outline" className="font-mono text-xs">
                            {rec.object_name}
                          </Badge>
                        </div>
                      )}

                      <div className="flex gap-2 flex-wrap">
                        {rec.object_id && (
                          <Button
                            variant="outline"
                            className="gap-2 border-cyan-500 text-cyan-600 hover:bg-cyan-50 dark:text-cyan-400 dark:hover:bg-cyan-950/30"
                            onClick={() => setAnalysisModal({
                              objectId: rec.object_id!,
                              objectName: rec.object_name || 'Unknown',
                              objectType: rec.object_type as 'campaign' | 'adset' | 'ad'
                            })}
                            data-testid={`analysis-${rec.id}`}
                          >
                            <BarChart3 className="h-4 w-4" />
                            Analysis
                          </Button>
                        )}
                        {rec.action_label && !rec.is_ignored && (
                          <Button
                            onClick={() => handleAction(rec)}
                            disabled={pauseObject.isPending || enableObject.isPending}
                            data-testid={`action-${rec.id}`}
                          >
                            {rec.action_label}
                          </Button>
                        )}
                        {rec.is_ignored ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5 border-green-500 text-green-600 hover:bg-green-50 dark:text-green-400 dark:hover:bg-green-950/30"
                            onClick={() => handleUnignore(rec)}
                            disabled={unignoreRecommendation.isPending}
                            data-testid={`unignore-${rec.id}`}
                          >
                            <Eye className="h-4 w-4" />
                            Restore
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1.5 border-orange-400 text-orange-600 hover:bg-orange-50 dark:text-orange-400 dark:hover:bg-orange-950/30"
                            onClick={() => handleIgnore(rec)}
                            disabled={ignoreRecommendation.isPending}
                            data-testid={`ignore-${rec.id}`}
                          >
                            <EyeOff className="h-4 w-4" />
                            Ignore
                          </Button>
                        )}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          )}
        </TabsContent>

        {/* AI Strategic Insights */}
        <TabsContent value="insights" className="space-y-4">
          {isLoadingInsights ? (
            <div className="text-center py-12 text-muted-foreground">
              <Sparkles className="h-8 w-8 mx-auto mb-4 animate-pulse" />
              Generating AI insights...
            </div>
          ) : insights.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Sparkles className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No AI Insights Available</h3>
                <p className="text-muted-foreground">
                  Not enough data to generate strategic insights. Try selecting a longer time window.
                </p>
              </CardContent>
            </Card>
          ) : (
            insights.map((insight) => {
              const categoryConfig = getCategoryConfig(insight.category);
              const CategoryIcon = categoryConfig.icon;

              return (
                <Card key={insight.id} className="hover-elevate" data-testid={`insight-${insight.id}`}>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <CategoryIcon className="h-5 w-5 text-primary" />
                          <CardTitle className="text-lg">{insight.title}</CardTitle>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Badge variant={categoryConfig.color as any}>
                          {insight.category}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {insight.confidence} confidence
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm leading-relaxed">{insight.insight}</p>

                    {insight.actionable_steps && insight.actionable_steps.length > 0 && (
                      <div>
                        <h4 className="text-sm font-semibold mb-2">Action Steps:</h4>
                        <ul className="space-y-2">
                          {insight.actionable_steps.map((step, idx) => (
                            <li key={idx} className="flex items-start gap-2 text-sm">
                              <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold mt-0.5">
                                {idx + 1}
                              </div>
                              <span className="flex-1">{step}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </TabsContent>
      </Tabs>

      {/* Confirmation Dialog */}
      <AlertDialog open={confirmAction !== null} onOpenChange={(open) => !open && setConfirmAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.action === 'pause' ? 'Pause' : 'Enable'} {confirmAction?.objectType === 'campaign' ? 'Campaign' : confirmAction?.objectType === 'adset' ? 'Ad Set' : 'Ad'}?
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3">
              <p>
                You are about to <strong>{confirmAction?.action}</strong> the {confirmAction?.objectType === 'campaign' ? 'campaign' : confirmAction?.objectType === 'adset' ? 'ad set' : 'ad'}:
              </p>
              <div className="bg-muted p-3 rounded-md">
                <p className="font-semibold">{confirmAction?.objectName}</p>
              </div>
              <div className="text-sm">
                <p className="font-semibold mb-1">Reason:</p>
                <p className="text-muted-foreground">{confirmAction?.reason}</p>
              </div>
              <p className="text-sm">
                This action will be sent to Facebook and logged in your action history.
              </p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-action">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={executeAction}
              disabled={pauseObject.isPending || enableObject.isPending}
              data-testid="button-confirm-action"
            >
              {pauseObject.isPending || enableObject.isPending ? 'Processing...' : 'Confirm'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Score Details Modal */}
      {scoreModalData && (
        <ScoreDetailsModal
          open={scoreModalData !== null}
          onOpenChange={(open) => !open && setScoreModalData(null)}
          scoreData={scoreModalData}
        />
      )}

      {/* Analysis Modal */}
      <Dialog open={analysisModal !== null} onOpenChange={(open) => !open && setAnalysisModal(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <DialogTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5" />
                {analysisModal?.objectType === 'campaign' ? 'Campaign' : 
                 analysisModal?.objectType === 'adset' ? 'Ad Set' : 'Ad'} Analysis: {analysisModal?.objectName}
              </DialogTitle>
              <div className="flex items-center gap-2">
                <Tabs value={analysisTimeWindow} onValueChange={(v: any) => setAnalysisTimeWindow(v)}>
                  <TabsList className="h-8">
                    <TabsTrigger value="3d" className="text-xs px-3" data-testid="analysis-time-3d">3 Days</TabsTrigger>
                    <TabsTrigger value="7d" className="text-xs px-3" data-testid="analysis-time-7d">7 Days</TabsTrigger>
                    <TabsTrigger value="30d" className="text-xs px-3" data-testid="analysis-time-30d">30 Days</TabsTrigger>
                    <TabsTrigger value="custom" className="text-xs px-3" data-testid="analysis-time-custom">Custom</TabsTrigger>
                  </TabsList>
                </Tabs>
                {analysisTimeWindow === 'custom' && (
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" size="sm" className="h-8 gap-1.5">
                        <CalendarIcon className="h-3.5 w-3.5" />
                        <span className="text-xs">
                          {analysisCustomDateRange?.from ? (
                            analysisCustomDateRange.to ? (
                              <>
                                {format(analysisCustomDateRange.from, 'MMM d')} - {format(analysisCustomDateRange.to, 'MMM d')}
                              </>
                            ) : (
                              format(analysisCustomDateRange.from, 'MMM d, yyyy')
                            )
                          ) : (
                            'Select dates'
                          )}
                        </span>
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="end">
                      <Calendar
                        initialFocus
                        mode="range"
                        defaultMonth={analysisCustomDateRange?.from}
                        selected={analysisCustomDateRange as any}
                        onSelect={(range: any) => setAnalysisCustomDateRange(range || {})}
                        numberOfMonths={2}
                        disabled={(date) => date > new Date() || date < new Date('2020-01-01')}
                      />
                    </PopoverContent>
                  </Popover>
                )}
              </div>
            </div>
          </DialogHeader>
          
          {isLoadingAnalysis ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : analysisData ? (
            <div className="space-y-6">
              {/* Key Metrics Grid */}
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/30 dark:to-blue-900/30 rounded-lg p-4 border border-blue-200 dark:border-blue-800">
                  <div className="flex items-center gap-2 mb-2">
                    <DollarSign className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Spend</p>
                  </div>
                  <p className="text-xl font-bold text-blue-900 dark:text-blue-100">
                    ${analysisData.spend.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>

                <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950/30 dark:to-emerald-900/30 rounded-lg p-4 border-2 border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-center gap-2 mb-2">
                    <Target className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Conversions</p>
                  </div>
                  <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                    {analysisData.conversions.toLocaleString()}
                  </p>
                </div>

                <div className="bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-950/30 dark:to-amber-900/30 rounded-lg p-4 border border-amber-200 dark:border-amber-800">
                  <div className="flex items-center gap-2 mb-2">
                    <Calculator className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">CPA</p>
                  </div>
                  <p className="text-xl font-bold text-amber-900 dark:text-amber-100">
                    ${analysisData.cpa.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>

                <div className="bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950/30 dark:to-slate-900/30 rounded-lg p-4 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2 mb-2">
                    <Eye className="h-4 w-4 text-slate-600 dark:text-slate-400" />
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Impressions</p>
                  </div>
                  <p className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {analysisData.impressions.toLocaleString()}
                  </p>
                </div>

                <div className="bg-gradient-to-br from-violet-50 to-violet-100 dark:from-violet-950/30 dark:to-violet-900/30 rounded-lg p-4 border border-violet-200 dark:border-violet-800">
                  <div className="flex items-center gap-2 mb-2">
                    <MousePointerClick className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Clicks</p>
                  </div>
                  <p className="text-xl font-bold text-violet-900 dark:text-violet-100">
                    {analysisData.clicks.toLocaleString()}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    CTR: {analysisData.ctr.toFixed(2)}%
                  </p>
                </div>
              </div>

              {/* Performance Chart */}
              {analysisData.daily_data && analysisData.daily_data.length > 0 && (() => {
                const allMetricConfigs: Record<string, { name: string; color: string; yAxisId: 'left' | 'right'; format?: (v: number) => string }> = {
                  spend: { name: 'Spend ($)', color: '#3b82f6', yAxisId: 'left', format: (v) => `$${v.toFixed(2)}` },
                  conversions: { name: 'Conversions', color: '#10b981', yAxisId: 'right' },
                  impressions: { name: 'Impressions', color: '#6b7280', yAxisId: 'right' },
                  clicks: { name: 'Clicks', color: '#8b5cf6', yAxisId: 'right' },
                  ctr: { name: 'CTR (%)', color: '#f59e0b', yAxisId: 'right', format: (v) => `${v.toFixed(2)}%` },
                  cpc: { name: 'CPC ($)', color: '#ec4899', yAxisId: 'left', format: (v) => `$${v.toFixed(2)}` },
                  cpa: { name: 'Cost/Result', color: '#06b6d4', yAxisId: 'left', format: (v) => `$${v.toFixed(2)}` },
                };

                // Enrich daily data with calculated metrics
                const enrichedDailyData = analysisData.daily_data.map((day: any) => ({
                  ...day,
                  ctr: day.impressions > 0 ? (day.clicks / day.impressions) * 100 : 0,
                  cpc: day.clicks > 0 ? day.spend / day.clicks : 0,
                  cpa: day.conversions > 0 ? day.spend / day.conversions : 0,
                }));

                const toggleMetric = (metric: string) => {
                  setSelectedMetrics(prev => {
                    if (prev.includes(metric)) {
                      if (prev.length === 1) return prev;
                      return prev.filter(m => m !== metric);
                    }
                    if (prev.length >= 3) {
                      return [...prev.slice(1), metric];
                    }
                    return [...prev, metric];
                  });
                };

                // Calculate trend line
                const calculateTrendLine = (data: any[], metric: string) => {
                  const n = data.length;
                  if (n < 2) return null;
                  const values = data.map((d, i) => ({ x: i, y: Number(d[metric]) || 0 }));
                  const sumX = values.reduce((acc, v) => acc + v.x, 0);
                  const sumY = values.reduce((acc, v) => acc + v.y, 0);
                  const sumXY = values.reduce((acc, v) => acc + v.x * v.y, 0);
                  const sumXX = values.reduce((acc, v) => acc + v.x * v.x, 0);
                  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
                  const intercept = (sumY - slope * sumX) / n;
                  return { start: intercept, slope };
                };

                const trendLines: Record<string, { start: number; slope: number } | null> = {};
                if (showTrendLine) {
                  selectedMetrics.forEach(metric => {
                    trendLines[metric] = calculateTrendLine(enrichedDailyData, metric);
                  });
                }

                const dataWithTrends = enrichedDailyData.map((day: any, index: number) => {
                  const withTrend: any = { ...day };
                  if (showTrendLine) {
                    selectedMetrics.forEach(metric => {
                      const trend = trendLines[metric];
                      if (trend) {
                        withTrend[`${metric}_trend`] = trend.start + trend.slope * index;
                      }
                    });
                  }
                  return withTrend;
                });

                const hasLeftAxis = selectedMetrics.some(m => allMetricConfigs[m]?.yAxisId === 'left');
                const hasRightAxis = selectedMetrics.some(m => allMetricConfigs[m]?.yAxisId === 'right');

                return (
                  <div className="border-t pt-4">
                    <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                      <h3 className="text-sm font-semibold">Performance Trend</h3>
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="flex items-center gap-1 flex-wrap">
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
                              {config.name.replace(' ($)', '').replace(' (%)', '')}
                            </Button>
                          ))}
                        </div>
                        <div className="border-l pl-2 ml-1">
                          <Button 
                            variant={showTrendLine ? "default" : "outline"} 
                            size="sm" 
                            onClick={() => setShowTrendLine(!showTrendLine)}
                            className="h-7 text-xs gap-1"
                          >
                            <TrendingUp className="h-3 w-3" />
                            {showTrendLine ? 'Hide Trend' : 'Show Trend'}
                          </Button>
                        </div>
                      </div>
                    </div>
                    <ResponsiveContainer width="100%" height={250}>
                      <LineChart data={dataWithTrends}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis 
                          dataKey="date" 
                          tickFormatter={(date) => format(new Date(date), 'MMM d')}
                          className="text-xs"
                        />
                        {hasLeftAxis && <YAxis yAxisId="left" className="text-xs" />}
                        {hasRightAxis && <YAxis yAxisId="right" orientation="right" className="text-xs" />}
                        <Tooltip 
                          labelFormatter={(date) => format(new Date(date), 'MMM d, yyyy')}
                          formatter={(value: any, name: string) => {
                            if (name.includes('Trend')) return [null, null];
                            const metricKey = Object.keys(allMetricConfigs).find(k => allMetricConfigs[k].name === name);
                            if (metricKey && allMetricConfigs[metricKey].format) {
                              return [allMetricConfigs[metricKey].format!(Number(value)), name];
                            }
                            return [Number(value).toLocaleString(), name];
                          }}
                          filterNull={true}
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
                              name={config.name}
                              dot={{ fill: config.color }}
                            />
                          );
                        })}
                        {showTrendLine && selectedMetrics.map(metric => {
                          const config = allMetricConfigs[metric];
                          if (!config || !trendLines[metric]) return null;
                          return (
                            <Line
                              key={`${metric}_trend`}
                              yAxisId={config.yAxisId}
                              type="linear"
                              dataKey={`${metric}_trend`}
                              stroke={config.color}
                              strokeWidth={2}
                              strokeDasharray="8 4"
                              strokeOpacity={0.7}
                              name={`${config.name} Trend`}
                              dot={false}
                              activeDot={false}
                              legendType="none"
                            />
                          );
                        })}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              No analysis data available
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Ad Variation Generator */}
      {variationGenerator && (
        <AdVariationGenerator
          adId={variationGenerator.adId}
          adName={variationGenerator.adName}
          isOpen={variationGenerator !== null}
          onClose={() => setVariationGenerator(null)}
        />
      )}
    </div>
  );
}
