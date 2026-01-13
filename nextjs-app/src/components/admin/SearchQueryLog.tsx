import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { 
  Loader2, Search, ChevronLeft, ChevronRight, Clock, Globe, 
  Filter, AlertTriangle, Database, History
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { format } from "date-fns";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface SearchQuery {
  id: string;
  query: string | null;
  vertical: string;
  filters: Record<string, any> | null;
  resultCount: number;
  userId: string | null;
  sessionId: string;
  ipAddress: string | null;
  userAgent: string | null;
  referer: string | null;
  searchType: string;
  searchedAt: string;
}

interface SearchQueryResponse {
  queries: SearchQuery[];
  total: number;
  limit: number;
  offset: number;
}

const verticalOptions = [
  { value: 'all', label: 'All Verticals' },
  { value: 'rv', label: 'RVs' },
  { value: 'boat', label: 'Boats' },
  { value: 'cycle', label: 'Cycles' },
  { value: 'atv', label: 'ATVs' },
  { value: 'auto', label: 'Autos' },
  { value: 'snowmobile', label: 'Snowmobiles' },
];

export function SearchQueryLog() {
  const [page, setPage] = useState(1);
  const [limit] = useState(25);
  const [vertical, setVertical] = useState<string>('all');
  const [zeroResultsOnly, setZeroResultsOnly] = useState(false);
  const [hasQueryOnly, setHasQueryOnly] = useState(false);
  const [expandedFilters, setExpandedFilters] = useState<Set<string>>(new Set());
  
  const offset = (page - 1) * limit;
  
  // Build URL with query parameters
  const buildQueryUrl = () => {
    const params = new URLSearchParams();
    params.set('limit', limit.toString());
    params.set('offset', offset.toString());
    if (vertical !== 'all') params.set('vertical', vertical);
    if (zeroResultsOnly) params.set('zeroResults', 'true');
    if (hasQueryOnly) params.set('hasQuery', 'true');
    return `/api/admin/search-queries?${params.toString()}`;
  };
  
  const queryUrl = buildQueryUrl();
  
  const { data, isLoading, isError } = useQuery<SearchQueryResponse>({
    queryKey: [queryUrl],
    refetchInterval: 30000,
  });

  const toggleFilters = (id: string) => {
    const newExpanded = new Set(expandedFilters);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedFilters(newExpanded);
  };

  const formatFilters = (filters: Record<string, any> | null): string => {
    if (!filters) return 'None';
    const activeFilters = Object.entries(filters)
      .filter(([_, v]) => v !== undefined && v !== null && v !== '' && (!Array.isArray(v) || v.length > 0))
      .map(([k, v]) => {
        if (Array.isArray(v)) return `${k}: ${v.join(', ')}`;
        return `${k}: ${v}`;
      });
    return activeFilters.length > 0 ? activeFilters.join(' | ') : 'None';
  };

  const countActiveFilters = (filters: Record<string, any> | null): number => {
    if (!filters) return 0;
    return Object.entries(filters)
      .filter(([_, v]) => v !== undefined && v !== null && v !== '' && (!Array.isArray(v) || v.length > 0))
      .length;
  };

  const parseUserAgent = (ua: string | null): string => {
    if (!ua) return 'Unknown';
    if (ua.includes('Mobile')) return 'Mobile';
    if (ua.includes('Tablet')) return 'Tablet';
    return 'Desktop';
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Error</AlertTitle>
        <AlertDescription>
          Failed to load search query log. Please try again.
        </AlertDescription>
      </Alert>
    );
  }

  const totalPages = data ? Math.ceil(data.total / limit) : 0;

  return (
    <div className="space-y-6" data-testid="search-query-log">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <History className="w-5 h-5" />
            Search Query Log
          </h3>
          <p className="text-sm text-muted-foreground">
            Raw search queries stored permanently for analysis
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1">
            <Database className="w-3 h-3" />
            {data?.total.toLocaleString() || 0} queries
          </Badge>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Label htmlFor="vertical-filter" className="text-sm">Vertical:</Label>
              <Select value={vertical} onValueChange={(v) => { setVertical(v); setPage(1); }}>
                <SelectTrigger id="vertical-filter" className="w-36" data-testid="select-vertical">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {verticalOptions.map(opt => (
                    <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="flex items-center gap-2">
              <Checkbox 
                id="zero-results" 
                checked={zeroResultsOnly} 
                onCheckedChange={(v) => { setZeroResultsOnly(v === true); setPage(1); }}
                data-testid="checkbox-zero-results"
              />
              <Label htmlFor="zero-results" className="text-sm cursor-pointer">Zero results only</Label>
            </div>
            
            <div className="flex items-center gap-2">
              <Checkbox 
                id="has-query" 
                checked={hasQueryOnly} 
                onCheckedChange={(v) => { setHasQueryOnly(v === true); setPage(1); }}
                data-testid="checkbox-has-query"
              />
              <Label htmlFor="has-query" className="text-sm cursor-pointer">With search text only</Label>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <ScrollArea className="w-full">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[180px]">Time</TableHead>
                  <TableHead>Query</TableHead>
                  <TableHead className="w-[100px]">Vertical</TableHead>
                  <TableHead className="w-[80px] text-right">Results</TableHead>
                  <TableHead className="w-[100px]">Filters</TableHead>
                  <TableHead className="w-[80px]">Type</TableHead>
                  <TableHead className="w-[80px]">Device</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.queries.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      No search queries found matching the current filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  data?.queries.map((query) => (
                    <Collapsible key={query.id} asChild>
                      <>
                        <TableRow 
                          className="cursor-pointer hover-elevate"
                          onClick={() => toggleFilters(query.id)}
                          data-testid={`query-row-${query.id}`}
                        >
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {format(new Date(query.searchedAt), 'MMM d, h:mm:ss a')}
                            </div>
                          </TableCell>
                          <TableCell className="font-medium max-w-[300px] truncate">
                            {query.query ? (
                              <div className="flex items-center gap-1">
                                <Search className="w-3 h-3 text-muted-foreground flex-shrink-0" />
                                <span className="truncate">{query.query}</span>
                              </div>
                            ) : (
                              <span className="text-muted-foreground italic">Filter-only search</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="capitalize text-xs">
                              {query.vertical}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-mono">
                            <span className={query.resultCount === 0 ? 'text-destructive font-semibold' : ''}>
                              {query.resultCount.toLocaleString()}
                            </span>
                          </TableCell>
                          <TableCell>
                            <CollapsibleTrigger asChild>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="h-6 px-2 text-xs"
                                onClick={(e) => { e.stopPropagation(); toggleFilters(query.id); }}
                                data-testid={`btn-filters-${query.id}`}
                              >
                                <Filter className="w-3 h-3 mr-1" />
                                {countActiveFilters(query.filters)}
                              </Button>
                            </CollapsibleTrigger>
                          </TableCell>
                          <TableCell>
                            <Badge 
                              variant={query.searchType === 'ai' ? 'default' : 'secondary'} 
                              className="text-xs capitalize"
                            >
                              {query.searchType}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <span className="text-xs text-muted-foreground">
                              {parseUserAgent(query.userAgent)}
                            </span>
                          </TableCell>
                        </TableRow>
                        <CollapsibleContent asChild>
                          <TableRow className="bg-muted/30">
                            <TableCell colSpan={7} className="p-4">
                              <div className="space-y-3 text-sm">
                                <div className="grid grid-cols-2 gap-4">
                                  <div>
                                    <span className="font-medium text-muted-foreground">Session ID:</span>
                                    <span className="ml-2 font-mono text-xs">{query.sessionId}</span>
                                  </div>
                                  <div>
                                    <span className="font-medium text-muted-foreground">IP Address:</span>
                                    <span className="ml-2 font-mono text-xs">{query.ipAddress || 'N/A'}</span>
                                  </div>
                                  {query.userId && (
                                    <div>
                                      <span className="font-medium text-muted-foreground">User ID:</span>
                                      <span className="ml-2 font-mono text-xs">{query.userId}</span>
                                    </div>
                                  )}
                                  {query.referer && (
                                    <div className="col-span-2">
                                      <span className="font-medium text-muted-foreground">Referer:</span>
                                      <span className="ml-2 text-xs truncate">{query.referer}</span>
                                    </div>
                                  )}
                                </div>
                                {query.filters && countActiveFilters(query.filters) > 0 && (
                                  <div>
                                    <span className="font-medium text-muted-foreground block mb-1">Applied Filters:</span>
                                    <div className="flex flex-wrap gap-1">
                                      {Object.entries(query.filters)
                                        .filter(([_, v]) => v !== undefined && v !== null && v !== '' && (!Array.isArray(v) || v.length > 0))
                                        .map(([key, value]) => (
                                          <Badge key={key} variant="outline" className="text-xs font-mono">
                                            {key}: {Array.isArray(value) ? value.join(', ') : String(value)}
                                          </Badge>
                                        ))
                                      }
                                    </div>
                                  </div>
                                )}
                                {query.userAgent && (
                                  <div>
                                    <span className="font-medium text-muted-foreground">User Agent:</span>
                                    <span className="ml-2 text-xs text-muted-foreground break-all">{query.userAgent}</span>
                                  </div>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        </CollapsibleContent>
                      </>
                    </Collapsible>
                  ))
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {offset + 1}-{Math.min(offset + limit, data?.total || 0)} of {data?.total.toLocaleString()} queries
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              data-testid="btn-prev-page"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </Button>
            <span className="text-sm text-muted-foreground px-2">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              data-testid="btn-next-page"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
