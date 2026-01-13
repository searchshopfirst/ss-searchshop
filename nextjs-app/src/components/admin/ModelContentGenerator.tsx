import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Loader2, Sparkles, Eye, Trash2, CheckCircle, XCircle, RefreshCw, ExternalLink, Image, Search, ChevronDown, FileEdit } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { formatCurrency } from "@/lib/utils";

interface ModelReview {
  id: string;
  vertical: string;
  makeSlug: string;
  modelSlug: string;
  makeName: string;
  modelName: string;
  status: "draft" | "published" | "archived";
  overview: string | null;
  keyHighlights: string[] | null;
  pros: string[] | null;
  cons: string[] | null;
  faq: { question: string; answer: string }[] | null;
  inventoryCount: number | null;
  priceRangeMin: string | null;
  priceRangeMax: string | null;
  yearRangeMin: number | null;
  yearRangeMax: number | null;
  heroImageUrl: string | null;
  galleryImages: string[] | null;
  generatedAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface InventoryItem {
  id: string;
  manufacturer: string;
  make: string;
  model: string;
  minYear: number | null;
  maxYear: number | null;
  years: number[];
  inventoryCount: number;
}

interface UnifiedModelRow {
  key: string;
  vertical: string;
  manufacturerName: string;
  makeName: string;
  modelName: string;
  makeSlug: string;
  modelSlug: string;
  minYear: number | null;
  maxYear: number | null;
  years: number[];
  inventoryCount: number;
  status: "none" | "draft" | "published" | "archived";
  review: ModelReview | null;
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function ModelContentGenerator() {
  const { toast } = useToast();
  const [selectedVertical, setSelectedVertical] = useState<string>("rv");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const [previewReview, setPreviewReview] = useState<ModelReview | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [generatingKey, setGeneratingKey] = useState<string | null>(null);
  const [yearSelectRow, setYearSelectRow] = useState<UnifiedModelRow | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [fillMissingMode, setFillMissingMode] = useState<boolean>(false);
  
  const pageSize = 20;
  
  const verticals = [
    { value: "rv", label: "RVs" },
    { value: "boat", label: "Boats" },
    { value: "cycle", label: "Motorcycles" },
    { value: "atv", label: "ATVs" },
    { value: "auto", label: "Automobiles" },
    { value: "snowmobile", label: "Snowmobiles" },
  ];

  const { data: reviewsData, isLoading: reviewsLoading } = useQuery<{
    reviews: ModelReview[];
    total: number;
  }>({
    queryKey: ["/api/admin/model-reviews", selectedVertical, "all", 1, 1000],
    queryFn: async () => {
      const params = new URLSearchParams({
        vertical: selectedVertical,
        status: "all",
        limit: "1000",
        offset: "0",
      });
      const res = await fetch(`/api/admin/model-reviews?${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch model reviews");
      return res.json();
    },
  });

  const { data: inventoryData, isLoading: inventoryLoading } = useQuery<InventoryItem[]>({
    queryKey: ["/api/admin/model-reviews/available-models", selectedVertical],
    queryFn: async () => {
      const res = await fetch(`/api/admin/model-reviews/available-models?vertical=${selectedVertical}`, { 
        credentials: "include" 
      });
      if (!res.ok) throw new Error("Failed to fetch available models");
      return res.json();
    },
  });

  const unifiedRows = useMemo(() => {
    const items = inventoryData || [];
    const reviews = reviewsData?.reviews || [];
    
    const reviewMap = new Map<string, ModelReview>();
    reviews.forEach(review => {
      const key = `${review.makeSlug}:${review.modelSlug}`;
      reviewMap.set(key, review);
    });
    
    const rows: UnifiedModelRow[] = [];
    
    items.forEach((item) => {
      const makeSlug = slugify(item.make);
      const modelSlug = slugify(item.model || '');
      const reviewKey = `${makeSlug}:${modelSlug}`;
      const review = reviewMap.get(reviewKey);
      
      rows.push({
        key: `${selectedVertical}:${item.id}`,
        vertical: selectedVertical,
        manufacturerName: item.manufacturer || '',
        makeName: item.make,
        modelName: item.model || '',
        makeSlug,
        modelSlug,
        minYear: item.minYear,
        maxYear: item.maxYear,
        years: item.years || [],
        inventoryCount: item.inventoryCount,
        status: review?.status || "none",
        review: review || null,
      });
    });
    
    rows.sort((a, b) => {
      const mfrCompare = a.manufacturerName.localeCompare(b.manufacturerName);
      if (mfrCompare !== 0) return mfrCompare;
      const makeCompare = a.makeName.localeCompare(b.makeName);
      if (makeCompare !== 0) return makeCompare;
      return a.modelName.localeCompare(b.modelName);
    });
    
    return rows;
  }, [inventoryData, reviewsData, selectedVertical]);

  const filteredRows = useMemo(() => {
    let rows = unifiedRows;
    
    if (statusFilter !== "all") {
      rows = rows.filter(row => row.status === statusFilter);
    }
    
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      rows = rows.filter(row => 
        row.manufacturerName.toLowerCase().includes(query) ||
        row.makeName.toLowerCase().includes(query) ||
        row.modelName.toLowerCase().includes(query)
      );
    }
    
    return rows;
  }, [unifiedRows, statusFilter, searchQuery]);

  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, currentPage, pageSize]);

  const totalPages = Math.ceil(filteredRows.length / pageSize);

  const stats = useMemo(() => {
    const total = unifiedRows.length;
    const published = unifiedRows.filter(r => r.status === "published").length;
    const draft = unifiedRows.filter(r => r.status === "draft").length;
    const none = unifiedRows.filter(r => r.status === "none").length;
    return { total, published, draft, none };
  }, [unifiedRows]);

  const generateMutation = useMutation({
    mutationFn: async ({ vertical, year, makeName, modelName, regenerate, fillMissingOnly }: { 
      vertical: string; 
      year: number;
      makeName: string; 
      modelName: string; 
      regenerate?: boolean;
      fillMissingOnly?: boolean;
    }) => {
      const res = await apiRequest("POST", "/api/admin/model-reviews/generate", {
        vertical,
        year,
        makeName,
        modelName,
        regenerate,
        fillMissingOnly,
      });
      return res.json();
    },
    onSuccess: (data: { fieldsUpdated?: string[]; message?: string }) => {
      const fieldsCount = data.fieldsUpdated?.length || 0;
      toast({
        title: "Content Generated",
        description: data.message || (fieldsCount > 0 
          ? `Updated ${fieldsCount} fields` 
          : "AI content has been generated successfully."),
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/model-reviews"] });
      setGeneratingKey(null);
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Generation Failed",
        description: error.message || "Failed to generate content",
      });
      setGeneratingKey(null);
    },
  });

  const publishMutation = useMutation({
    mutationFn: async (reviewId: string) => {
      const res = await apiRequest("POST", `/api/admin/model-reviews/${reviewId}/publish`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Published", description: "Model review is now live." });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/model-reviews"] });
    },
    onError: (error: Error) => {
      toast({ variant: "destructive", title: "Failed to Publish", description: error.message });
    },
  });

  const unpublishMutation = useMutation({
    mutationFn: async (reviewId: string) => {
      const res = await apiRequest("POST", `/api/admin/model-reviews/${reviewId}/unpublish`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Unpublished", description: "Model review has been unpublished." });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/model-reviews"] });
    },
    onError: (error: Error) => {
      toast({ variant: "destructive", title: "Failed to Unpublish", description: error.message });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (reviewId: string) => {
      const res = await apiRequest("DELETE", `/api/admin/model-reviews/${reviewId}`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Deleted", description: "Model review has been deleted." });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/model-reviews"] });
      setDeleteConfirmId(null);
    },
    onError: (error: Error) => {
      toast({ variant: "destructive", title: "Delete Failed", description: error.message });
    },
  });

  const openYearSelector = (row: UnifiedModelRow, fillMissing: boolean = false) => {
    setYearSelectRow(row);
    setFillMissingMode(fillMissing);
    const defaultYear = row.maxYear || row.minYear || new Date().getFullYear();
    setSelectedYear(defaultYear);
  };

  const handleGenerate = () => {
    if (!yearSelectRow || !selectedYear) return;
    
    setGeneratingKey(yearSelectRow.key);
    setYearSelectRow(null);
    
    generateMutation.mutate({
      vertical: yearSelectRow.vertical,
      year: selectedYear,
      makeName: yearSelectRow.makeName,
      modelName: yearSelectRow.modelName,
      regenerate: yearSelectRow.status !== "none" && !fillMissingMode,
      fillMissingOnly: fillMissingMode,
    });
  };
  
  const getYearOptions = (row: UnifiedModelRow): number[] => {
    const minYear = row.minYear || new Date().getFullYear();
    const maxYear = row.maxYear || new Date().getFullYear();
    const years: number[] = [];
    for (let y = maxYear; y >= minYear; y--) {
      years.push(y);
    }
    return years.length > 0 ? years : [new Date().getFullYear()];
  };

  const isLoading = reviewsLoading || inventoryLoading;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "published":
        return <Badge variant="default" className="bg-green-600">Published</Badge>;
      case "draft":
        return <Badge variant="secondary">Draft</Badge>;
      case "archived":
        return <Badge variant="outline">Archived</Badge>;
      default:
        return <Badge variant="outline" className="text-muted-foreground">No Content</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-primary" />
                AI Model Content Generator
              </CardTitle>
              <CardDescription>
                Generate comprehensive AI-powered content for model pages. Click Generate on any row to create content.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <span className="px-2 py-1 bg-green-100 dark:bg-green-900 rounded">{stats.published} Published</span>
                <span className="px-2 py-1 bg-muted rounded">{stats.draft} Draft</span>
                <span className="px-2 py-1 bg-muted rounded">{stats.none} No Content</span>
              </div>
            </div>
          </div>
        </CardHeader>
        
        <CardContent>
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <Select value={selectedVertical} onValueChange={(v) => { setSelectedVertical(v); setCurrentPage(1); }}>
              <SelectTrigger className="w-[150px]" data-testid="select-vertical">
                <SelectValue placeholder="Vertical" />
              </SelectTrigger>
              <SelectContent>
                {verticals.map(v => (
                  <SelectItem key={v.value} value={v.value}>{v.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setCurrentPage(1); }}>
              <SelectTrigger className="w-[140px]" data-testid="select-status">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="none">No Content</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="archived">Archived</SelectItem>
              </SelectContent>
            </Select>
            
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search make or model..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                className="pl-9"
                data-testid="input-search"
              />
            </div>
          </div>
          
          {(reviewsLoading || inventoryLoading) ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <p className="text-lg font-medium mb-2">No models found</p>
              <p className="text-sm">Try adjusting your filters or search query</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Make</TableHead>
                      <TableHead>Model</TableHead>
                      <TableHead>Years</TableHead>
                      <TableHead className="hidden md:table-cell">Status</TableHead>
                      <TableHead className="hidden lg:table-cell">Inventory</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedRows.map((row) => {
                      const isGenerating = generatingKey === row.key;
                      const yearsDisplay = row.years.length > 0 
                        ? row.years.slice(0, 5).join(', ') + (row.years.length > 5 ? ` +${row.years.length - 5}` : '')
                        : '-';
                      
                      return (
                        <TableRow key={row.key} data-testid={`model-row-${row.key}`}>
                          <TableCell>
                            <div className="font-medium">{row.makeName}</div>
                            <div className="md:hidden mt-1">{getStatusBadge(row.status)}</div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">{row.modelName || '-'}</div>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm text-muted-foreground" title={row.years.join(', ')}>{yearsDisplay}</div>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">{getStatusBadge(row.status)}</TableCell>
                          <TableCell className="hidden lg:table-cell">
                            <span className="text-sm">{row.inventoryCount} vehicles</span>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              {row.status === "none" ? (
                                <Button
                                  size="sm"
                                  onClick={() => openYearSelector(row, false)}
                                  disabled={isGenerating}
                                  data-testid={`button-generate-${row.key}`}
                                >
                                  {isGenerating ? (
                                    <>
                                      <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                                      Generating...
                                    </>
                                  ) : (
                                    <>
                                      <Sparkles className="w-4 h-4 mr-1" />
                                      Generate
                                    </>
                                  )}
                                </Button>
                              ) : (
                                <>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => setPreviewReview(row.review)}
                                    data-testid={`button-preview-${row.key}`}
                                  >
                                    <Eye className="w-4 h-4" />
                                  </Button>
                                  
                                  {row.status === "published" ? (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => row.review && unpublishMutation.mutate(row.review.id)}
                                      disabled={unpublishMutation.isPending}
                                      data-testid={`button-unpublish-${row.key}`}
                                    >
                                      <XCircle className="w-4 h-4" />
                                    </Button>
                                  ) : (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      onClick={() => row.review && publishMutation.mutate(row.review.id)}
                                      disabled={publishMutation.isPending}
                                      data-testid={`button-publish-${row.key}`}
                                    >
                                      <CheckCircle className="w-4 h-4" />
                                    </Button>
                                  )}
                                  
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        disabled={isGenerating}
                                        data-testid={`button-regenerate-${row.key}`}
                                      >
                                        {isGenerating ? (
                                          <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                          <RefreshCw className="w-4 h-4" />
                                        )}
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                      <DropdownMenuItem 
                                        onClick={() => openYearSelector(row, true)}
                                        data-testid={`button-fill-missing-${row.key}`}
                                      >
                                        <FileEdit className="w-4 h-4 mr-2" />
                                        Fill Missing Fields
                                      </DropdownMenuItem>
                                      <DropdownMenuItem 
                                        onClick={() => openYearSelector(row, false)}
                                        data-testid={`button-full-regenerate-${row.key}`}
                                      >
                                        <RefreshCw className="w-4 h-4 mr-2" />
                                        Full Regenerate
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                  
                                  {row.status === "published" && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      asChild
                                    >
                                      <a 
                                        href={`/${row.vertical}/models/${row.makeSlug}/${row.modelSlug}`} 
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        data-testid={`link-view-${row.key}`}
                                      >
                                        <ExternalLink className="w-4 h-4" />
                                      </a>
                                    </Button>
                                  )}
                                  
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => row.review && setDeleteConfirmId(row.review.id)}
                                    data-testid={`button-delete-${row.key}`}
                                  >
                                    <Trash2 className="w-4 h-4 text-destructive" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-4">
                  <div className="text-sm text-muted-foreground">
                    Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, filteredRows.length)} of {filteredRows.length}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(p => p - 1)}
                      disabled={currentPage === 1}
                    >
                      Previous
                    </Button>
                    <span className="text-sm px-2">
                      Page {currentPage} of {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(p => p + 1)}
                      disabled={currentPage === totalPages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
      
      <Dialog open={!!previewReview} onOpenChange={(open) => !open && setPreviewReview(null)}>
        <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-hidden">
          <DialogHeader>
            <DialogTitle>
              {previewReview?.makeName} {previewReview?.modelName} - Content Preview
            </DialogTitle>
            <DialogDescription>
              Review the AI-generated content before publishing
            </DialogDescription>
          </DialogHeader>
          
          {previewReview && (
            <ScrollArea className="h-[60vh] pr-4">
              <div className="space-y-6">
                {previewReview.heroImageUrl && (
                  <div>
                    <h4 className="font-semibold mb-2 flex items-center gap-2">
                      <Image className="w-4 h-4" />
                      Hero Image
                    </h4>
                    <img 
                      src={previewReview.heroImageUrl} 
                      alt={`${previewReview.makeName} ${previewReview.modelName}`}
                      className="w-full h-48 object-cover rounded-lg"
                    />
                  </div>
                )}
                
                <div>
                  <h4 className="font-semibold mb-2">Overview</h4>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {previewReview.overview || "No overview generated"}
                  </p>
                </div>
                
                {previewReview.keyHighlights && previewReview.keyHighlights.length > 0 && (
                  <div>
                    <h4 className="font-semibold mb-2">Key Highlights</h4>
                    <ul className="list-disc list-inside space-y-1 text-sm">
                      {previewReview.keyHighlights.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                
                <div className="grid grid-cols-2 gap-4">
                  {previewReview.pros && previewReview.pros.length > 0 && (
                    <div>
                      <h4 className="font-semibold mb-2 text-green-600">Pros</h4>
                      <ul className="list-disc list-inside space-y-1 text-sm">
                        {previewReview.pros.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {previewReview.cons && previewReview.cons.length > 0 && (
                    <div>
                      <h4 className="font-semibold mb-2 text-red-600">Cons</h4>
                      <ul className="list-disc list-inside space-y-1 text-sm">
                        {previewReview.cons.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
                
                {previewReview.faq && previewReview.faq.length > 0 && (
                  <div>
                    <h4 className="font-semibold mb-2">FAQ</h4>
                    <div className="space-y-3">
                      {previewReview.faq.map((item, i) => (
                        <div key={i} className="bg-muted p-3 rounded-lg">
                          <p className="font-medium text-sm">{item.question}</p>
                          <p className="text-sm text-muted-foreground mt-1">{item.answer}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {previewReview.galleryImages && previewReview.galleryImages.length > 0 && (
                  <div>
                    <h4 className="font-semibold mb-2 flex items-center gap-2">
                      <Image className="w-4 h-4" />
                      Gallery Images ({previewReview.galleryImages.length})
                    </h4>
                    <div className="grid grid-cols-4 gap-2">
                      {previewReview.galleryImages.slice(0, 8).map((url, i) => (
                        <img 
                          key={i}
                          src={url} 
                          alt={`Gallery ${i + 1}`}
                          className="w-full h-20 object-cover rounded"
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>
          )}
          
          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button variant="outline" onClick={() => setPreviewReview(null)}>
              Close
            </Button>
            {previewReview && previewReview.status !== "published" && (
              <Button 
                onClick={() => {
                  publishMutation.mutate(previewReview.id);
                  setPreviewReview(null);
                }}
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                Publish
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
      
      <AlertDialog open={!!deleteConfirmId} onOpenChange={(open) => !open && setDeleteConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Model Content?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the AI-generated content for this model. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteConfirmId && deleteMutation.mutate(deleteConfirmId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      
      <Dialog open={!!yearSelectRow} onOpenChange={(open) => !open && setYearSelectRow(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {fillMissingMode ? "Fill Missing Fields" : "Generate Content"}
            </DialogTitle>
            <DialogDescription>
              Select the model year for {yearSelectRow?.makeName} {yearSelectRow?.modelName}.
              Content will be generated specifically for this year.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Model Year</label>
              <Select 
                value={selectedYear?.toString() || ""} 
                onValueChange={(v) => setSelectedYear(parseInt(v))}
              >
                <SelectTrigger data-testid="select-year">
                  <SelectValue placeholder="Select year" />
                </SelectTrigger>
                <SelectContent>
                  {yearSelectRow && getYearOptions(yearSelectRow).map(year => (
                    <SelectItem key={year} value={year.toString()}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="text-sm text-muted-foreground">
              {fillMissingMode ? (
                <p>Only empty fields will be generated. Existing content will be preserved.</p>
              ) : (
                <p>All content fields will be generated fresh using AI.</p>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setYearSelectRow(null)}>
              Cancel
            </Button>
            <Button onClick={handleGenerate} disabled={!selectedYear}>
              <Sparkles className="w-4 h-4 mr-2" />
              {fillMissingMode ? "Fill Missing" : "Generate"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
