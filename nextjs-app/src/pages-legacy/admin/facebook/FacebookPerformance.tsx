import { useState, useEffect, Fragment } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PerformanceBadge } from '@/components/facebook/PerformanceBadge';
import { TrendingUp, TrendingDown, ArrowUpDown, Settings, Check, CalendarIcon, Layers, LayoutGrid, FileImage } from 'lucide-react';
import { getFbObjectColor, getFbObjectLabel, getFbObjectIcon } from '@/lib/facebook-colors';
import { Link } from 'wouter';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { format, subDays } from 'date-fns';
import type { DateRange } from 'react-day-picker';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type TimeWindow = '3d' | '7d' | '30d' | 'custom';
type ObjectType = 'campaign' | 'adset' | 'ad';
type PerformanceTier = 'top_performer' | 'high_performer' | 'average' | 'below_average' | 'poor';

interface PerformanceScore {
  object_id: string;
  object_name: string;
  object_type: ObjectType;
  time_window: TimeWindow;
  status: string;
  overall_score: number;
  performance_tier: PerformanceTier;
  efficiency_score: number;
  performance_score: number;
  quality_score: number;
  volume_score: number;
  rank_overall: number;
  rank_efficiency: number;
  rank_performance: number;
  spend: number;
  conversions: number;
  cpc: number;
  cpm: number;
  cpa: number;
  ctr: number;
  conversion_rate: number;
  roas: number;
  top_strength: string | null;
  top_weakness: string | null;
  recommendations: string[];
  // Parent info for hierarchical grouping
  campaign_id?: string;
  campaign_name?: string;
  adset_id?: string;
  adset_name?: string;
}

type SortField = 'rank' | 'score' | 'name' | 'conversions' | 'spend' | 'cpc' | 'ctr' | 'roas' | 'cpa' | 'status';
type SortOrder = 'asc' | 'desc';

interface ColumnConfig {
  id: string;
  label: string;
  enabled: boolean;
}

const DEFAULT_COLUMNS: ColumnConfig[] = [
  { id: 'rank', label: 'Rank', enabled: true },
  { id: 'name', label: 'Name', enabled: true },
  { id: 'status', label: 'Status', enabled: true },
  { id: 'score', label: 'Score', enabled: true },
  { id: 'tier', label: 'Tier', enabled: true },
  { id: 'conversions', label: 'Results', enabled: true },
  { id: 'spend', label: 'Spend', enabled: true },
  { id: 'cpc', label: 'CPC', enabled: true },
  { id: 'ctr', label: 'CTR', enabled: true },
  { id: 'roas', label: 'ROAS', enabled: false },
  { id: 'cpa', label: 'CPA', enabled: true },
  { id: 'strength', label: 'Strength', enabled: false },
  { id: 'weakness', label: 'Weakness', enabled: false },
];

const STORAGE_KEY = 'facebook-performance-columns';

export default function FacebookPerformance() {
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('30d');
  const [objectType, setObjectType] = useState<ObjectType>('campaign');
  const [sortField, setSortField] = useState<SortField>('rank');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [columns, setColumns] = useState<ColumnConfig[]>(DEFAULT_COLUMNS);
  const [customDateRange, setCustomDateRange] = useState<DateRange | undefined>({
    from: subDays(new Date(), 14),
    to: new Date()
  });
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  // Load column preferences from localStorage, merging with any new default columns
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const savedColumns: ColumnConfig[] = JSON.parse(saved);
        // Merge: keep saved preferences but add any new default columns
        const savedIds = new Set(savedColumns.map(c => c.id));
        const newColumns = DEFAULT_COLUMNS.filter(c => !savedIds.has(c.id));
        if (newColumns.length > 0) {
          // Insert new columns after 'tier' column (index 4) or at position 5
          const tierIndex = savedColumns.findIndex(c => c.id === 'tier');
          const insertIndex = tierIndex >= 0 ? tierIndex + 1 : 5;
          const merged = [
            ...savedColumns.slice(0, insertIndex),
            ...newColumns,
            ...savedColumns.slice(insertIndex)
          ];
          setColumns(merged);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        } else {
          setColumns(savedColumns);
        }
      }
    } catch (error) {
      console.error('Failed to load column preferences:', error);
    }
  }, []);

  // Save column preferences to localStorage
  const updateColumns = (newColumns: ColumnConfig[]) => {
    setColumns(newColumns);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newColumns));
    } catch (error) {
      console.error('Failed to save column preferences:', error);
    }
  };

  const toggleColumn = (columnId: string) => {
    const newColumns = columns.map(col =>
      col.id === columnId ? { ...col, enabled: !col.enabled } : col
    );
    updateColumns(newColumns);
  };

  const { data: rankingsData, isLoading } = useQuery({
    queryKey: ['/api/facebook/rankings', objectType, timeWindow, includeInactive, customDateRange?.from?.toISOString(), customDateRange?.to?.toISOString()],
    queryFn: async () => {
      const url = new URL(`/api/facebook/rankings/${objectType}`, window.location.origin);
      url.searchParams.set('timeWindow', timeWindow);
      url.searchParams.set('includeInactive', String(includeInactive));
      if (timeWindow === 'custom' && customDateRange?.from && customDateRange?.to) {
        url.searchParams.set('startDate', format(customDateRange.from, 'yyyy-MM-dd'));
        url.searchParams.set('endDate', format(customDateRange.to, 'yyyy-MM-dd'));
      }
      const response = await fetch(url.toString(), {
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Failed to fetch rankings');
      return response.json();
    },
    enabled: timeWindow !== 'custom' || (!!customDateRange?.from && !!customDateRange?.to),
  });

  const rankings: PerformanceScore[] = rankingsData?.rankings || [];

  // Sort rankings based on selected field
  const sortedRankings = [...rankings].sort((a, b) => {
    let aValue: any, bValue: any;

    switch (sortField) {
      case 'rank':
        aValue = a.rank_overall ?? Infinity;
        bValue = b.rank_overall ?? Infinity;
        break;
      case 'score':
        aValue = a.overall_score ?? -Infinity;
        bValue = b.overall_score ?? -Infinity;
        break;
      case 'name':
        aValue = a.object_name?.toLowerCase() || '';
        bValue = b.object_name?.toLowerCase() || '';
        if (sortOrder === 'asc') {
          return aValue.localeCompare(bValue);
        } else {
          return bValue.localeCompare(aValue);
        }
      case 'status':
        aValue = a.status?.toLowerCase() || '';
        bValue = b.status?.toLowerCase() || '';
        if (sortOrder === 'asc') {
          return aValue.localeCompare(bValue);
        } else {
          return bValue.localeCompare(aValue);
        }
      case 'conversions':
        aValue = a.conversions ?? -Infinity;
        bValue = b.conversions ?? -Infinity;
        break;
      case 'spend':
        aValue = a.spend ?? -Infinity;
        bValue = b.spend ?? -Infinity;
        break;
      case 'cpc':
        aValue = a.cpc ?? Infinity;
        bValue = b.cpc ?? Infinity;
        break;
      case 'ctr':
        aValue = a.ctr ?? -Infinity;
        bValue = b.ctr ?? -Infinity;
        break;
      case 'roas':
        aValue = a.roas ?? -Infinity;
        bValue = b.roas ?? -Infinity;
        break;
      case 'cpa':
        aValue = a.cpa ?? Infinity;
        bValue = b.cpa ?? Infinity;
        break;
      default:
        aValue = a.rank_overall ?? Infinity;
        bValue = b.rank_overall ?? Infinity;
    }

    // Handle numeric sorting
    if (typeof aValue === 'number' && typeof bValue === 'number') {
      // Handle NaN values
      if (isNaN(aValue)) aValue = Infinity;
      if (isNaN(bValue)) bValue = Infinity;

      if (sortOrder === 'asc') {
        return aValue - bValue;
      } else {
        return bValue - aValue;
      }
    }

    return 0;
  });

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-4 w-4 ml-1 inline opacity-50" />;
    }
    return sortOrder === 'asc' ? (
      <TrendingUp className="h-4 w-4 ml-1 inline" />
    ) : (
      <TrendingDown className="h-4 w-4 ml-1 inline" />
    );
  };

  const formatCurrency = (value: any) => {
    if (value == null) return '-';
    const numValue = typeof value === 'number' ? value : parseFloat(value);
    if (isNaN(numValue)) return '-';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numValue);
  };

  const formatPercent = (value: any) => {
    if (value == null) return '-';
    const numValue = typeof value === 'number' ? value : parseFloat(value);
    if (isNaN(numValue)) return '-';
    return `${numValue.toFixed(2)}%`;
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status?.toUpperCase()) {
      case 'ACTIVE':
        return 'default';
      case 'PAUSED':
        return 'secondary';
      case 'ARCHIVED':
        return 'outline';
      default:
        return 'outline';
    }
  };

  const isColumnEnabled = (columnId: string) => {
    const col = columns.find(c => c.id === columnId);
    return col ? col.enabled : false;
  };

  const enabledColumnsCount = columns.filter(c => c.enabled).length;

  // Group rankings by parent for ad sets and ads
  const getGroupedRankings = () => {
    if (objectType === 'campaign') {
      // No grouping for campaigns
      return { type: 'flat', items: sortedRankings };
    }
    
    if (objectType === 'adset') {
      // Group ad sets by campaign
      const groups = new Map<string, { campaign_name: string; items: PerformanceScore[] }>();
      
      for (const item of sortedRankings) {
        const campaignId = item.campaign_id || 'unknown';
        const campaignName = item.campaign_name || 'Unknown Campaign';
        
        if (!groups.has(campaignId)) {
          groups.set(campaignId, { campaign_name: campaignName, items: [] });
        }
        groups.get(campaignId)!.items.push(item);
      }
      
      return { type: 'by_campaign', groups: Array.from(groups.entries()) };
    }
    
    // For ads, group by campaign then ad set
    const campaignGroups = new Map<string, { 
      campaign_name: string; 
      adsetGroups: Map<string, { adset_name: string; items: PerformanceScore[] }> 
    }>();
    
    for (const item of sortedRankings) {
      const campaignId = item.campaign_id || 'unknown';
      const campaignName = item.campaign_name || 'Unknown Campaign';
      const adsetId = item.adset_id || 'unknown';
      const adsetName = item.adset_name || 'Unknown Ad Set';
      
      if (!campaignGroups.has(campaignId)) {
        campaignGroups.set(campaignId, { 
          campaign_name: campaignName, 
          adsetGroups: new Map() 
        });
      }
      
      const campaign = campaignGroups.get(campaignId)!;
      if (!campaign.adsetGroups.has(adsetId)) {
        campaign.adsetGroups.set(adsetId, { adset_name: adsetName, items: [] });
      }
      campaign.adsetGroups.get(adsetId)!.items.push(item);
    }
    
    return { 
      type: 'by_campaign_adset', 
      groups: Array.from(campaignGroups.entries()).map(([campId, camp]) => ({
        campaign_id: campId,
        campaign_name: camp.campaign_name,
        adsetGroups: Array.from(camp.adsetGroups.entries())
      }))
    };
  };

  const groupedData = getGroupedRankings();

  // Get row styling based on performance tier - light subtle backgrounds
  const getRowStyle = (tier: PerformanceTier) => {
    switch (tier) {
      case 'top_performer':
        return 'bg-emerald-50/40 dark:bg-emerald-950/15';
      case 'high_performer':
        return 'bg-blue-50/40 dark:bg-blue-950/15';
      case 'average':
        return 'bg-amber-50/25 dark:bg-amber-950/10';
      case 'below_average':
        return 'bg-orange-50/25 dark:bg-orange-950/10';
      case 'poor':
        return 'bg-red-50/25 dark:bg-red-950/10';
      default:
        return '';
    }
  };

  // Render a single data row
  const renderDataRow = (item: PerformanceScore, index: number, globalIndex: number) => (
    <TableRow 
      key={item.object_id} 
      className={getRowStyle(item.performance_tier)}
      data-testid={`row-${objectType}-${globalIndex}`}
    >
      {isColumnEnabled('rank') && (
        <TableCell className="font-medium">
          <Badge variant="outline" className="text-sm">
            #{item.rank_overall}
          </Badge>
        </TableCell>
      )}
      {isColumnEnabled('name') && (
        <TableCell className="font-medium max-w-xs">
          <div className="flex items-center gap-2">
            {objectType !== 'campaign' && (
              <Badge className={`text-xs shrink-0 ${getFbObjectColor(objectType).badge}`}>
                {objectType === 'adset' ? <LayoutGrid className="h-3 w-3 mr-1" /> : <FileImage className="h-3 w-3 mr-1" />}
                {getFbObjectLabel(objectType)}
              </Badge>
            )}
            <span className="truncate" title={item.object_name}>{item.object_name}</span>
          </div>
        </TableCell>
      )}
      {isColumnEnabled('status') && (
        <TableCell>
          <Badge variant={getStatusBadgeVariant(item.status)} className="text-xs">
            {item.status}
          </Badge>
        </TableCell>
      )}
      {isColumnEnabled('score') && (
        <TableCell>
          <div className="flex items-center gap-2">
            <span className="font-bold text-lg">{item.overall_score}</span>
            <div className="text-xs text-muted-foreground">
              <div>E: {item.efficiency_score}</div>
              <div>P: {item.performance_score}</div>
            </div>
          </div>
        </TableCell>
      )}
      {isColumnEnabled('tier') && (
        <TableCell>
          <PerformanceBadge
            tier={item.performance_tier}
            score={item.overall_score}
            showIcon
            showScore={false}
            size="sm"
          />
        </TableCell>
      )}
      {isColumnEnabled('conversions') && (
        <TableCell>
          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
            {item.conversions?.toLocaleString() || '0'}
          </span>
        </TableCell>
      )}
      {isColumnEnabled('spend') && (
        <TableCell>{formatCurrency(item.spend)}</TableCell>
      )}
      {isColumnEnabled('cpc') && (
        <TableCell>{formatCurrency(item.cpc)}</TableCell>
      )}
      {isColumnEnabled('ctr') && (
        <TableCell>{formatPercent(item.ctr)}</TableCell>
      )}
      {isColumnEnabled('roas') && (
        <TableCell>
          {item.roas > 0 ? `${item.roas.toFixed(2)}x` : '-'}
        </TableCell>
      )}
      {isColumnEnabled('cpa') && (
        <TableCell>{formatCurrency(item.cpa)}</TableCell>
      )}
      {isColumnEnabled('strength') && (
        <TableCell className="text-xs text-muted-foreground max-w-32 truncate">
          {item.top_strength || '-'}
        </TableCell>
      )}
      {isColumnEnabled('weakness') && (
        <TableCell className="text-xs text-muted-foreground max-w-32 truncate">
          {item.top_weakness || '-'}
        </TableCell>
      )}
    </TableRow>
  );

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold" data-testid="heading-performance-review">Performance Review</h1>
          <p className="text-muted-foreground mt-1">
            Analyze and compare performance across all campaigns, ad sets, and ads
          </p>
        </div>
      </div>

      {/* Summary Stats */}
      {rankings.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Top Performers</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {rankings.filter(r => r.performance_tier === 'top_performer').length}
              </div>
              <p className="text-xs text-muted-foreground">Score 85-100</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>High Performers</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {rankings.filter(r => r.performance_tier === 'high_performer').length}
              </div>
              <p className="text-xs text-muted-foreground">Score 70-84</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Average</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {rankings.filter(r => r.performance_tier === 'average').length}
              </div>
              <p className="text-xs text-muted-foreground">Score 50-69</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Need Attention</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {rankings.filter(r => ['below_average', 'poor'].includes(r.performance_tier)).length}
              </div>
              <p className="text-xs text-muted-foreground">Score &lt; 50</p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Performance Rankings</CardTitle>
              <CardDescription>
                Ranked by overall performance score based on efficiency, performance, quality, and volume
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2">
                <Switch
                  id="include-inactive"
                  checked={includeInactive}
                  onCheckedChange={setIncludeInactive}
                  data-testid="switch-include-inactive"
                />
                <Label htmlFor="include-inactive" className="text-sm cursor-pointer">
                  Include Inactive
                </Label>
              </div>
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" data-testid="button-column-selector">
                    <Settings className="h-4 w-4 mr-2" />
                    Columns ({enabledColumnsCount})
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>Select Columns</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {columns.map(col => (
                    <DropdownMenuCheckboxItem
                      key={col.id}
                      checked={col.enabled}
                      onCheckedChange={() => toggleColumn(col.id)}
                      data-testid={`column-toggle-${col.id}`}
                    >
                      {col.label}
                    </DropdownMenuCheckboxItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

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
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs value={objectType} onValueChange={(value) => setObjectType(value as ObjectType)}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger 
                value="campaign" 
                data-testid="tab-campaigns"
                className="data-[state=active]:bg-blue-100 data-[state=active]:text-blue-700 dark:data-[state=active]:bg-blue-900/40 dark:data-[state=active]:text-blue-300"
              >
                <Layers className="h-4 w-4 mr-2" />
                Campaigns
              </TabsTrigger>
              <TabsTrigger 
                value="adset" 
                data-testid="tab-adsets"
                className="data-[state=active]:bg-purple-100 data-[state=active]:text-purple-700 dark:data-[state=active]:bg-purple-900/40 dark:data-[state=active]:text-purple-300"
              >
                <LayoutGrid className="h-4 w-4 mr-2" />
                Ad Sets
              </TabsTrigger>
              <TabsTrigger 
                value="ad" 
                data-testid="tab-ads"
                className="data-[state=active]:bg-green-100 data-[state=active]:text-green-700 dark:data-[state=active]:bg-green-900/40 dark:data-[state=active]:text-green-300"
              >
                <FileImage className="h-4 w-4 mr-2" />
                Ads
              </TabsTrigger>
            </TabsList>

            <TabsContent value={objectType} className="mt-6">
              {isLoading ? (
                <div className="text-center py-12 text-muted-foreground">Loading rankings...</div>
              ) : rankings.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  No performance data available for this time period
                </div>
              ) : (
                <>
                  <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {isColumnEnabled('rank') && (
                          <TableHead className="w-16">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleSort('rank')}
                              className="hover-elevate"
                              data-testid="sort-rank"
                            >
                              Rank
                              <SortIcon field="rank" />
                            </Button>
                          </TableHead>
                        )}
                        {isColumnEnabled('name') && (
                          <TableHead>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleSort('name')}
                              className="hover-elevate"
                              data-testid="sort-name"
                            >
                              Name
                              <SortIcon field="name" />
                            </Button>
                          </TableHead>
                        )}
                        {isColumnEnabled('status') && (
                          <TableHead>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleSort('status')}
                              className="hover-elevate"
                              data-testid="sort-status"
                            >
                              Status
                              <SortIcon field="status" />
                            </Button>
                          </TableHead>
                        )}
                        {isColumnEnabled('score') && (
                          <TableHead>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleSort('score')}
                              className="hover-elevate"
                              data-testid="sort-score"
                            >
                              Score
                              <SortIcon field="score" />
                            </Button>
                          </TableHead>
                        )}
                        {isColumnEnabled('tier') && (
                          <TableHead>Tier</TableHead>
                        )}
                        {isColumnEnabled('conversions') && (
                          <TableHead>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleSort('conversions')}
                              className="hover-elevate"
                              data-testid="sort-conversions"
                            >
                              Results
                              <SortIcon field="conversions" />
                            </Button>
                          </TableHead>
                        )}
                        {isColumnEnabled('spend') && (
                          <TableHead>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleSort('spend')}
                              className="hover-elevate"
                              data-testid="sort-spend"
                            >
                              Spend
                              <SortIcon field="spend" />
                            </Button>
                          </TableHead>
                        )}
                        {isColumnEnabled('cpc') && (
                          <TableHead>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleSort('cpc')}
                              className="hover-elevate"
                              data-testid="sort-cpc"
                            >
                              CPC
                              <SortIcon field="cpc" />
                            </Button>
                          </TableHead>
                        )}
                        {isColumnEnabled('ctr') && (
                          <TableHead>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleSort('ctr')}
                              className="hover-elevate"
                              data-testid="sort-ctr"
                            >
                              CTR
                              <SortIcon field="ctr" />
                            </Button>
                          </TableHead>
                        )}
                        {isColumnEnabled('roas') && (
                          <TableHead>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleSort('roas')}
                              className="hover-elevate"
                              data-testid="sort-roas"
                            >
                              ROAS
                              <SortIcon field="roas" />
                            </Button>
                          </TableHead>
                        )}
                        {isColumnEnabled('cpa') && (
                          <TableHead>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleSort('cpa')}
                              className="hover-elevate"
                              data-testid="sort-cpa"
                            >
                              CPA
                              <SortIcon field="cpa" />
                            </Button>
                          </TableHead>
                        )}
                        {isColumnEnabled('strength') && (
                          <TableHead>Strength</TableHead>
                        )}
                        {isColumnEnabled('weakness') && (
                          <TableHead>Weakness</TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {/* Flat rendering for campaigns */}
                      {groupedData.type === 'flat' && (groupedData as any).items.map((item: PerformanceScore, index: number) => 
                        renderDataRow(item, index, index)
                      )}
                      
                      {/* Ad sets grouped by campaign - always expanded */}
                      {groupedData.type === 'by_campaign' && (() => {
                        let globalIndex = 0;
                        return (groupedData as any).groups.map(([campaignId, group]: [string, { campaign_name: string; items: PerformanceScore[] }]) => {
                          return (
                            <Fragment key={`campaign-group-${campaignId}`}>
                              <TableRow 
                                className="bg-blue-50 dark:bg-blue-950/30 border-l-4 border-l-blue-500"
                                data-testid={`campaign-header-${campaignId}`}
                              >
                                <TableCell colSpan={enabledColumnsCount} className="py-2.5">
                                  <div className="flex items-center gap-2">
                                    <Badge className="text-xs bg-blue-500 hover:bg-blue-600 text-white">
                                      <Layers className="h-3 w-3 mr-1" />
                                      Campaign
                                    </Badge>
                                    <span className="font-semibold text-sm">{group.campaign_name}</span>
                                    <span className="text-xs text-muted-foreground">({group.items.length} ad sets)</span>
                                  </div>
                                </TableCell>
                              </TableRow>
                              {group.items.map((item: PerformanceScore, index: number) => {
                                const row = renderDataRow(item, index, globalIndex);
                                globalIndex++;
                                return row;
                              })}
                            </Fragment>
                          );
                        });
                      })()}
                      
                      {/* Ads grouped by campaign and ad set - always expanded */}
                      {groupedData.type === 'by_campaign_adset' && (() => {
                        let globalIndex = 0;
                        return (groupedData as any).groups.map((campaign: { campaign_id: string; campaign_name: string; adsetGroups: [string, { adset_name: string; items: PerformanceScore[] }][] }) => {
                          return (
                            <Fragment key={`campaign-group-${campaign.campaign_id}`}>
                              <TableRow 
                                className="bg-blue-50 dark:bg-blue-950/30 border-l-4 border-l-blue-500"
                                data-testid={`campaign-header-${campaign.campaign_id}`}
                              >
                                <TableCell colSpan={enabledColumnsCount} className="py-2.5">
                                  <div className="flex items-center gap-2">
                                    <Badge className="text-xs bg-blue-500 hover:bg-blue-600 text-white">
                                      <Layers className="h-3 w-3 mr-1" />
                                      Campaign
                                    </Badge>
                                    <span className="font-semibold text-sm">{campaign.campaign_name}</span>
                                    <span className="text-xs text-muted-foreground">
                                      ({campaign.adsetGroups.reduce((acc, [, g]) => acc + g.items.length, 0)} ads in {campaign.adsetGroups.length} ad sets)
                                    </span>
                                  </div>
                                </TableCell>
                              </TableRow>
                              {campaign.adsetGroups.map(([adsetId, adsetGroup]) => {
                                return (
                                  <Fragment key={`adset-group-${adsetId}`}>
                                    <TableRow 
                                      className="bg-purple-50 dark:bg-purple-950/30 border-l-4 border-l-purple-500"
                                      data-testid={`adset-header-${adsetId}`}
                                    >
                                      <TableCell colSpan={enabledColumnsCount} className="py-2 pl-10">
                                        <div className="flex items-center gap-2">
                                          <Badge className="text-xs bg-purple-500 hover:bg-purple-600 text-white">
                                            <LayoutGrid className="h-3 w-3 mr-1" />
                                            Ad Set
                                          </Badge>
                                          <span className="font-medium text-sm">{adsetGroup.adset_name}</span>
                                          <span className="text-xs text-muted-foreground">({adsetGroup.items.length} ads)</span>
                                        </div>
                                      </TableCell>
                                    </TableRow>
                                    {adsetGroup.items.map((item: PerformanceScore, index: number) => {
                                      const row = renderDataRow(item, index, globalIndex);
                                      globalIndex++;
                                      return row;
                                    })}
                                  </Fragment>
                                );
                              })}
                            </Fragment>
                          );
                        });
                      })()}
                    </TableBody>
                  </Table>
                </div>
                </>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
