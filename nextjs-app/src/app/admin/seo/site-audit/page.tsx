"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  ArrowLeft, Search, FileText, Globe, Building2, Car, Newspaper, Factory,
  ChevronLeft, ChevronRight, ExternalLink, Loader2, RefreshCw, Filter,
  LayoutGrid
} from "lucide-react";

interface PageItem {
  path: string;
  name: string;
  category: string;
  vertical?: string;
  entityId?: number | string;
  entityType?: string;
}

interface CategoryInfo {
  id: string;
  name: string;
  count: number;
}

interface SiteAuditResponse {
  pages: PageItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary: {
    total: number;
    static: number;
    vertical: number;
    vehicles: number;
    dealers: number;
    articles: number;
    manufacturers: number;
  };
  categories: CategoryInfo[];
}

const VERTICALS = ['rv', 'boat', 'cycle', 'atv', 'auto', 'snowmobile'];

const CATEGORY_ICONS: Record<string, any> = {
  static: Globe,
  vertical: LayoutGrid,
  vehicle: Car,
  dealer: Building2,
  article: Newspaper,
  manufacturer: Factory,
};

const CATEGORY_COLORS: Record<string, string> = {
  static: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  vertical: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
  vehicle: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  dealer: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
  article: 'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200',
  manufacturer: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200',
};

export default function SiteAuditPage() {
  const [category, setCategory] = useState('all');
  const [vertical, setVertical] = useState('');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [page, setPage] = useState(1);
  const limit = 50;

  const { data, isLoading, refetch, isFetching } = useQuery<SiteAuditResponse>({
    queryKey: ['/api/admin/seo/site-audit', { category, vertical, search, page, limit }],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('category', category);
      params.set('page', page.toString());
      params.set('limit', limit.toString());
      if (vertical) params.set('vertical', vertical);
      if (search) params.set('search', search);
      const res = await fetch(`/api/admin/seo/site-audit?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch site audit');
      return res.json();
    },
  });

  const handleSearch = () => {
    setSearch(searchInput);
    setPage(1);
  };

  const handleCategoryChange = (newCategory: string) => {
    setCategory(newCategory);
    setPage(1);
  };

  const handleVerticalChange = (newVertical: string) => {
    setVertical(newVertical === 'all' ? '' : newVertical);
    setPage(1);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center gap-4 mb-6">
        <Link href="/admin/seo">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">Site Audit - All Pages</h1>
          <p className="text-muted-foreground">
            Complete inventory of all web pages on your site
          </p>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={() => refetch()}
          disabled={isFetching}
          data-testid="button-refresh"
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {data?.summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 mb-6">
          <Card className="cursor-pointer hover-elevate" onClick={() => handleCategoryChange('all')} data-testid="card-summary-total">
            <CardContent className="pt-4 pb-3">
              <p className="text-2xl font-bold">{data.summary.total.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">Total Pages</p>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover-elevate" onClick={() => handleCategoryChange('static')} data-testid="card-summary-static">
            <CardContent className="pt-4 pb-3">
              <p className="text-2xl font-bold">{data.summary.static}</p>
              <p className="text-xs text-muted-foreground">Static</p>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover-elevate" onClick={() => handleCategoryChange('vertical')} data-testid="card-summary-vertical">
            <CardContent className="pt-4 pb-3">
              <p className="text-2xl font-bold">{data.summary.vertical}</p>
              <p className="text-xs text-muted-foreground">Vertical</p>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover-elevate" onClick={() => handleCategoryChange('vehicle')} data-testid="card-summary-vehicles">
            <CardContent className="pt-4 pb-3">
              <p className="text-2xl font-bold">{data.summary.vehicles.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">Vehicles</p>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover-elevate" onClick={() => handleCategoryChange('dealer')} data-testid="card-summary-dealers">
            <CardContent className="pt-4 pb-3">
              <p className="text-2xl font-bold">{data.summary.dealers.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">Dealers</p>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover-elevate" onClick={() => handleCategoryChange('article')} data-testid="card-summary-articles">
            <CardContent className="pt-4 pb-3">
              <p className="text-2xl font-bold">{data.summary.articles.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">Articles</p>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover-elevate" onClick={() => handleCategoryChange('manufacturer')} data-testid="card-summary-manufacturers">
            <CardContent className="pt-4 pb-3">
              <p className="text-2xl font-bold">{data.summary.manufacturers.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">Manufacturers</p>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search pages by URL or name..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  className="pl-10"
                  data-testid="input-search"
                />
              </div>
              <Button onClick={handleSearch} data-testid="button-search">
                Search
              </Button>
            </div>
            <div className="flex gap-2">
              <Select value={category} onValueChange={handleCategoryChange}>
                <SelectTrigger className="w-[180px]" data-testid="select-category">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Pages</SelectItem>
                  <SelectItem value="static">Static Pages</SelectItem>
                  <SelectItem value="vertical">Vertical Pages</SelectItem>
                  <SelectItem value="vehicle">Vehicle Pages</SelectItem>
                  <SelectItem value="dealer">Dealer Pages</SelectItem>
                  <SelectItem value="article">Article Pages</SelectItem>
                  <SelectItem value="manufacturer">Manufacturer Pages</SelectItem>
                </SelectContent>
              </Select>
              <Select value={vertical || 'all'} onValueChange={handleVerticalChange}>
                <SelectTrigger className="w-[150px]" data-testid="select-vertical">
                  <SelectValue placeholder="Vertical" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Verticals</SelectItem>
                  {VERTICALS.map(v => (
                    <SelectItem key={v} value={v}>{v.toUpperCase()}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              <ScrollArea className="h-[600px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[100px]">Category</TableHead>
                      <TableHead>Page Name</TableHead>
                      <TableHead>URL Path</TableHead>
                      <TableHead className="w-[100px]">Vertical</TableHead>
                      <TableHead className="w-[80px] text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data?.pages.map((pageItem, index) => {
                      const Icon = CATEGORY_ICONS[pageItem.category] || FileText;
                      return (
                        <TableRow key={`${pageItem.path}-${index}`} data-testid={`row-page-${index}`}>
                          <TableCell>
                            <Badge className={CATEGORY_COLORS[pageItem.category] || ''}>
                              <Icon className="h-3 w-3 mr-1" />
                              {pageItem.category}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-medium max-w-[300px] truncate">
                            {pageItem.name}
                          </TableCell>
                          <TableCell className="font-mono text-sm text-muted-foreground max-w-[300px] truncate">
                            {pageItem.path}
                          </TableCell>
                          <TableCell>
                            {pageItem.vertical && (
                              <Badge variant="outline">{pageItem.vertical.toUpperCase()}</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Link href={pageItem.path} target="_blank">
                              <Button variant="ghost" size="icon" data-testid={`button-view-${index}`}>
                                <ExternalLink className="h-4 w-4" />
                              </Button>
                            </Link>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {(!data?.pages || data.pages.length === 0) && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                          No pages found matching your criteria
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </ScrollArea>

              {data?.pagination && data.pagination.totalPages > 1 && (
                <div className="flex items-center justify-between mt-4 pt-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    Showing {((page - 1) * limit) + 1} - {Math.min(page * limit, data.pagination.total)} of {data.pagination.total.toLocaleString()} pages
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      disabled={page === 1}
                      data-testid="button-prev-page"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    <span className="text-sm text-muted-foreground px-2">
                      Page {page} of {data.pagination.totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(p => Math.min(data.pagination.totalPages, p + 1))}
                      disabled={page >= data.pagination.totalPages}
                      data-testid="button-next-page"
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
