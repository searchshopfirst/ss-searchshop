"use client";

import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Search, FileText, AlertCircle, CheckCircle, Edit2, ExternalLink, 
  Loader2, AlertTriangle, ChevronLeft, ChevronRight, TrendingUp, 
  BarChart3, RefreshCw, Zap, Smartphone, Shield, Link2, Tag, 
  Image as ImageIcon, FileSearch, FileCode, ArrowUp, ArrowDown,
  ChevronDown, X
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";

interface HealthItem {
  checkType: string;
  label: string;
  description: string;
  score: number | null;
  status: string;
  affectedUrls: string[] | null;
  recommendations: string | null;
  checkedAt: string | null;
}

interface HealthResponse {
  overallScore: number | null;
  healthItems: HealthItem[];
  stats: {
    pagesIndexed: number;
    brokenLinks: number;
    missingMeta: number;
    avgPageScore: number;
  };
}

interface CategoryItem {
  id: string;
  path?: string;
  sourceUrl?: string;
  brokenUrl?: string;
  issues?: string[];
  actualTitle?: string;
  actualDescription?: string;
  titleLength?: number;
  descriptionLength?: number;
  title?: string;
  description?: string;
  score?: number;
  linkText?: string;
  statusCode?: number;
  errorType?: string;
  lastChecked?: string;
  lastAnalyzed?: string;
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  h1?: string;
  canonical?: string;
  noindex?: boolean;
  nofollow?: boolean;
  isManualOverride?: boolean;
}

interface CategoryResponse {
  items: CategoryItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  type: string;
}

const HEALTH_ICONS: Record<string, any> = {
  page_speed: Zap,
  mobile_friendly: Smartphone,
  ssl_certificate: Shield,
  broken_links: Link2,
  missing_meta_tags: Tag,
  image_optimization: ImageIcon,
  sitemap_status: FileSearch,
  robots_txt_status: FileCode,
};

function getScoreColor(score: number | null): string {
  if (score === null) return "text-muted-foreground";
  if (score >= 90) return "text-green-600";
  if (score >= 70) return "text-yellow-600";
  if (score >= 50) return "text-orange-500";
  return "text-red-500";
}

function getStatusBadge(status: string, score: number | null) {
  if (status === "pending" || score === null) {
    return <Badge variant="outline" className="text-muted-foreground">Pending</Badge>;
  }
  if (status === "pass" || score >= 90) {
    return <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">pass</Badge>;
  }
  if (status === "warning" || score >= 70) {
    return <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">warning</Badge>;
  }
  return <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">fail</Badge>;
}

export function SeoPageAnalyzer() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [categoryPage, setCategoryPage] = useState(1);
  const [categorySearch, setCategorySearch] = useState("");
  const [editingPage, setEditingPage] = useState<CategoryItem | null>(null);
  const [formData, setFormData] = useState({
    pageTitle: "",
    metaDescription: "",
    ogTitle: "",
    ogDescription: "",
    ogImage: "",
    canonicalUrl: "",
    h1Text: "",
    keywords: "",
    noindex: false,
    nofollow: false,
  });

  // Fetch health data
  const { data: healthData, isLoading: healthLoading, refetch: refetchHealth } = useQuery<HealthResponse>({
    queryKey: ["/api/admin/seo/health"],
    queryFn: async () => {
      const res = await fetch("/api/admin/seo/health", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch health data");
      return res.json();
    },
  });

  // Fetch category details
  const { data: categoryData, isLoading: categoryLoading, refetch: refetchCategory } = useQuery<CategoryResponse>({
    queryKey: ["/api/admin/seo/category", selectedCategory, categoryPage, categorySearch],
    queryFn: async () => {
      if (!selectedCategory) return null;
      const params = new URLSearchParams({
        page: String(categoryPage),
        limit: "25",
      });
      if (categorySearch) params.set("search", categorySearch);
      const res = await fetch(`/api/admin/seo/category/${selectedCategory}?${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch category data");
      return res.json();
    },
    enabled: !!selectedCategory,
  });

  // Run health checks
  const runChecksMutation = useMutation({
    mutationFn: async (checkType: string) => {
      const res = await fetch("/api/admin/seo/health", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checkType }),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to run checks");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Health checks completed" });
      refetchHealth();
    },
    onError: (error: Error) => {
      toast({ variant: "destructive", title: "Check failed", description: error.message });
    },
  });

  // Scan pages for metadata
  const scanPagesMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/seo/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to scan pages");
      return res.json();
    },
    onSuccess: (data) => {
      toast({ 
        title: "Page scan completed", 
        description: `Scanned ${data.scanned} pages, avg score: ${data.avgScore}` 
      });
      refetchHealth();
      if (selectedCategory === "missing_meta" || selectedCategory === "pages") {
        refetchCategory();
      }
    },
    onError: (error: Error) => {
      toast({ variant: "destructive", title: "Scan failed", description: error.message });
    },
  });

  // Save page metadata
  const saveMetadataMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch("/api/admin/seo/pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to save");
      return res.json();
    },
    onSuccess: (result) => {
      toast({ title: "Metadata Saved", description: `SEO score: ${result.seoScore}/100` });
      setEditingPage(null);
      refetchCategory();
      refetchHealth();
    },
    onError: (error: Error) => {
      toast({ variant: "destructive", title: "Save Failed", description: error.message });
    },
  });

  const handleCategoryClick = (checkType: string) => {
    const typeMap: Record<string, string> = {
      missing_meta_tags: "missing_meta",
      broken_links: "broken_links",
    };
    const categoryType = typeMap[checkType] || "pages";
    setSelectedCategory(categoryType);
    setCategoryPage(1);
    setCategorySearch("");
    setActiveTab("details");
  };

  const handleEditPage = (item: CategoryItem) => {
    setEditingPage(item);
    setFormData({
      pageTitle: item.actualTitle || item.title || "",
      metaDescription: item.actualDescription || item.description || "",
      ogTitle: item.ogTitle || "",
      ogDescription: item.ogDescription || "",
      ogImage: item.ogImage || "",
      canonicalUrl: item.canonical || "",
      h1Text: item.h1 || "",
      keywords: "",
      noindex: item.noindex || false,
      nofollow: item.nofollow || false,
    });
  };

  const calculateLiveScore = () => {
    let score = 0;
    const title = formData.pageTitle;
    const desc = formData.metaDescription;
    
    if (title) {
      const len = title.length;
      if (len >= 30 && len <= 60) score += 30;
      else if (len > 0 && len < 30) score += 15;
      else if (len > 60) score += 20;
    }
    
    if (desc) {
      const len = desc.length;
      if (len >= 120 && len <= 160) score += 25;
      else if (len > 0 && len < 120) score += 12;
      else if (len > 160) score += 18;
    }
    
    if (formData.ogTitle || title) score += 10;
    if (formData.ogDescription || desc) score += 10;
    if (formData.ogImage) score += 10;
    if (formData.h1Text) score += 10;
    if (formData.canonicalUrl) score += 5;
    
    return score;
  };

  const getTitleStatus = () => {
    const len = formData.pageTitle.length;
    if (len === 0) return { status: "error", message: "Title is required" };
    if (len < 30) return { status: "warning", message: "Too short - aim for 30-60 characters" };
    if (len > 60) return { status: "warning", message: "Too long - may be truncated in search results" };
    return { status: "success", message: "Optimal length" };
  };

  const getDescriptionStatus = () => {
    const len = formData.metaDescription.length;
    if (len === 0) return { status: "error", message: "Description is required" };
    if (len < 120) return { status: "warning", message: "Too short - aim for 120-160 characters" };
    if (len > 160) return { status: "warning", message: "Too long - will be truncated" };
    return { status: "success", message: "Optimal length" };
  };

  const handleSave = () => {
    if (!editingPage) return;
    saveMetadataMutation.mutate({
      pagePath: editingPage.path,
      ...formData,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Overall SEO Score</p>
              <div className="flex items-center gap-2">
                <span className={`text-3xl font-bold ${getScoreColor(healthData?.overallScore ?? null)}`}>
                  {healthData?.overallScore ?? "--"}
                </span>
                {healthData?.overallScore && healthData.overallScore >= 70 && (
                  <Badge className="bg-green-100 text-green-800">Good</Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <ArrowUp className="h-3 w-3 text-green-500" />
                +5% from last month
              </p>
            </div>
          </CardContent>
        </Card>
        
        <Card 
          className="cursor-pointer hover-elevate transition-all"
          onClick={() => {
            setSelectedCategory("pages");
            setCategoryPage(1);
            setCategorySearch("");
            setActiveTab("details");
          }}
          data-testid="card-pages-indexed"
        >
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Pages Indexed</p>
              <div className="flex items-center gap-2">
                <span className="text-3xl font-bold">{healthData?.stats.pagesIndexed || 0}</span>
                <Badge variant="outline" className="text-green-600 border-green-300">Active</Badge>
              </div>
              <p className="text-xs text-muted-foreground">Click to view all pages</p>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Avg. Position</p>
              <div className="flex items-center gap-2">
                <span className="text-3xl font-bold">12.4</span>
                <span className="text-sm text-green-500 flex items-center">
                  <ArrowUp className="h-3 w-3" /> 2.1
                </span>
              </div>
              <p className="text-xs text-muted-foreground">Improved this week</p>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="pt-6">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">Organic Clicks</p>
              <div className="flex items-center gap-2">
                <span className="text-3xl font-bold">8,542</span>
                <span className="text-sm text-green-500">+12%</span>
              </div>
              <p className="text-xs text-muted-foreground">Last 30 days</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview" data-testid="tab-overview">
            <BarChart3 className="h-4 w-4 mr-2" />
            Technical SEO Health
          </TabsTrigger>
          <TabsTrigger value="details" data-testid="tab-details">
            <FileText className="h-4 w-4 mr-2" />
            Category Details
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          {/* Technical SEO Health */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Technical SEO Health</CardTitle>
                <CardDescription>Real-time monitoring of technical SEO factors</CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => scanPagesMutation.mutate()}
                  disabled={scanPagesMutation.isPending}
                  data-testid="button-scan-pages"
                >
                  {scanPagesMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4 mr-2" />
                  )}
                  Scan Pages
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => runChecksMutation.mutate("all")}
                  disabled={runChecksMutation.isPending}
                  data-testid="button-run-checks"
                >
                  {runChecksMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4 mr-2" />
                  )}
                  Run Checks
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => {
                    setSelectedCategory("pages");
                    setCategoryPage(1);
                    setCategorySearch("");
                    setActiveTab("details");
                  }}
                  data-testid="button-view-all-pages"
                >
                  <FileText className="h-4 w-4 mr-2" />
                  View All Pages
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {healthLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="space-y-2">
                  {healthData?.healthItems.map((item) => {
                    const Icon = HEALTH_ICONS[item.checkType] || CheckCircle;
                    const isClickable = ["missing_meta_tags", "broken_links"].includes(item.checkType);
                    
                    return (
                      <div
                        key={item.checkType}
                        className={`flex items-center justify-between p-4 rounded-lg border ${
                          isClickable ? "cursor-pointer hover-elevate" : ""
                        }`}
                        onClick={() => isClickable && handleCategoryClick(item.checkType)}
                        data-testid={`health-item-${item.checkType}`}
                      >
                        <div className="flex items-center gap-4">
                          <div className={`p-2 rounded-full ${
                            item.status === "pass" ? "bg-green-100 text-green-600" :
                            item.status === "warning" ? "bg-yellow-100 text-yellow-600" :
                            item.status === "fail" ? "bg-red-100 text-red-600" :
                            "bg-muted text-muted-foreground"
                          }`}>
                            {item.status === "pass" ? (
                              <CheckCircle className="h-5 w-5" />
                            ) : item.status === "warning" ? (
                              <AlertTriangle className="h-5 w-5" />
                            ) : item.status === "fail" ? (
                              <AlertCircle className="h-5 w-5" />
                            ) : (
                              <Icon className="h-5 w-5" />
                            )}
                          </div>
                          <div>
                            <p className="font-medium">{item.label}</p>
                            <p className="text-sm text-muted-foreground">{item.description}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`text-lg font-bold ${getScoreColor(item.score)}`}>
                            {item.score !== null ? `${item.score}/100` : "--"}
                          </span>
                          {getStatusBadge(item.status, item.score)}
                          {isClickable && <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="details" className="space-y-4">
          {/* Category selector */}
          <div className="flex flex-wrap gap-2 mb-4">
            {["missing_meta", "broken_links", "pages", "low_score"].map((cat) => (
              <Button
                key={cat}
                variant={selectedCategory === cat ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setSelectedCategory(cat);
                  setCategoryPage(1);
                }}
                data-testid={`button-category-${cat}`}
              >
                {cat === "missing_meta" && <Tag className="h-4 w-4 mr-2" />}
                {cat === "broken_links" && <Link2 className="h-4 w-4 mr-2" />}
                {cat === "pages" && <FileText className="h-4 w-4 mr-2" />}
                {cat === "low_score" && <AlertTriangle className="h-4 w-4 mr-2" />}
                {cat.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}
              </Button>
            ))}
          </div>

          {selectedCategory && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>
                    {selectedCategory.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search..."
                        value={categorySearch}
                        onChange={(e) => {
                          setCategorySearch(e.target.value);
                          setCategoryPage(1);
                        }}
                        className="pl-9 w-64"
                        data-testid="input-category-search"
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setSelectedCategory(null)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {categoryLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : categoryData?.items.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <CheckCircle className="h-12 w-12 mx-auto mb-2 text-green-500" />
                    <p>No issues found in this category</p>
                  </div>
                ) : (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Page / URL</TableHead>
                          {selectedCategory === "missing_meta" && <TableHead>Issues</TableHead>}
                          {selectedCategory === "broken_links" && (
                            <>
                              <TableHead>Broken Link</TableHead>
                              <TableHead>Status</TableHead>
                            </>
                          )}
                          {(selectedCategory === "pages" || selectedCategory === "low_score") && (
                            <>
                              <TableHead>Title</TableHead>
                              <TableHead>Score</TableHead>
                            </>
                          )}
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {categoryData?.items.map((item) => (
                          <TableRow key={item.id}>
                            <TableCell>
                              <code className="text-sm bg-muted px-2 py-0.5 rounded">
                                {item.path || item.sourceUrl}
                              </code>
                            </TableCell>
                            
                            {selectedCategory === "missing_meta" && (
                              <TableCell>
                                <div className="flex flex-wrap gap-1">
                                  {item.issues?.map((issue, idx) => (
                                    <Badge key={idx} variant="outline" className="text-orange-600 border-orange-300 text-xs">
                                      {issue}
                                    </Badge>
                                  ))}
                                </div>
                              </TableCell>
                            )}
                            
                            {selectedCategory === "broken_links" && (
                              <>
                                <TableCell>
                                  <code className="text-sm text-red-600">{item.brokenUrl}</code>
                                </TableCell>
                                <TableCell>
                                  <Badge variant="outline" className="text-red-600">
                                    {item.statusCode || item.errorType || "Error"}
                                  </Badge>
                                </TableCell>
                              </>
                            )}
                            
                            {(selectedCategory === "pages" || selectedCategory === "low_score") && (
                              <>
                                <TableCell className="max-w-[200px] truncate">
                                  {item.title || <span className="text-muted-foreground italic">Not set</span>}
                                </TableCell>
                                <TableCell>
                                  <span className={`font-bold ${getScoreColor(item.score ?? null)}`}>
                                    {item.score ?? "--"}
                                  </span>
                                </TableCell>
                              </>
                            )}
                            
                            <TableCell className="text-right">
                              {(selectedCategory === "missing_meta" || selectedCategory === "pages" || selectedCategory === "low_score") && (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => handleEditPage(item)}
                                  data-testid={`button-edit-${item.id}`}
                                >
                                  <Edit2 className="h-4 w-4" />
                                </Button>
                              )}
                              <Button size="icon" variant="ghost" asChild>
                                <a 
                                  href={item.path || item.sourceUrl} 
                                  target="_blank" 
                                  rel="noopener noreferrer"
                                >
                                  <ExternalLink className="h-4 w-4" />
                                </a>
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>

                    {categoryData?.pagination && categoryData.pagination.totalPages > 1 && (
                      <div className="flex items-center justify-between mt-4">
                        <p className="text-sm text-muted-foreground">
                          Page {categoryData.pagination.page} of {categoryData.pagination.totalPages} 
                          ({categoryData.pagination.total} items)
                        </p>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={categoryPage <= 1}
                            onClick={() => setCategoryPage(categoryPage - 1)}
                          >
                            <ChevronLeft className="h-4 w-4" />
                            Previous
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={categoryPage >= categoryData.pagination.totalPages}
                            onClick={() => setCategoryPage(categoryPage + 1)}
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
          )}
        </TabsContent>
      </Tabs>

      {/* Edit Dialog */}
      <Dialog open={!!editingPage} onOpenChange={(open) => !open && setEditingPage(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Edit2 className="h-5 w-5" />
                Edit SEO Metadata
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Live Score:</span>
                <span className={`text-2xl font-bold ${getScoreColor(calculateLiveScore())}`}>
                  {calculateLiveScore()}
                </span>
                <span className="text-sm text-muted-foreground">/100</span>
                {editingPage?.score && calculateLiveScore() > editingPage.score && (
                  <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                    <ArrowUp className="h-3 w-3 mr-1" />
                    +{calculateLiveScore() - editingPage.score}
                  </Badge>
                )}
              </div>
            </DialogTitle>
            <DialogDescription className="flex items-center gap-2">
              <code className="bg-muted px-2 py-1 rounded">{editingPage?.path}</code>
              {editingPage?.isManualOverride && (
                <Badge variant="outline" className="text-blue-600 border-blue-300">Manual Override</Badge>
              )}
            </DialogDescription>
          </DialogHeader>
          
          <ScrollArea className="flex-1 pr-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 py-4">
              {/* Left Column - Form Fields */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="pageTitle" className="flex items-center gap-2">
                      Page Title
                      {getTitleStatus().status === "success" && <CheckCircle className="h-4 w-4 text-green-500" />}
                      {getTitleStatus().status === "warning" && <AlertTriangle className="h-4 w-4 text-yellow-500" />}
                      {getTitleStatus().status === "error" && <AlertCircle className="h-4 w-4 text-red-500" />}
                    </Label>
                    <span className={`text-xs ${
                      formData.pageTitle.length >= 30 && formData.pageTitle.length <= 60 
                        ? "text-green-600" 
                        : formData.pageTitle.length > 60 
                          ? "text-orange-500" 
                          : "text-muted-foreground"
                    }`}>
                      {formData.pageTitle.length}/60
                    </span>
                  </div>
                  <Input
                    id="pageTitle"
                    value={formData.pageTitle}
                    onChange={(e) => setFormData({ ...formData, pageTitle: e.target.value })}
                    placeholder="Enter page title..."
                    className={getTitleStatus().status === "error" ? "border-red-300" : ""}
                    data-testid="input-page-title"
                  />
                  <div className="flex items-center gap-2">
                    <Progress 
                      value={Math.min(100, (formData.pageTitle.length / 60) * 100)} 
                      className={`h-1.5 flex-1 ${
                        formData.pageTitle.length >= 30 && formData.pageTitle.length <= 60 
                          ? "[&>div]:bg-green-500" 
                          : formData.pageTitle.length > 60 
                            ? "[&>div]:bg-orange-500" 
                            : ""
                      }`}
                    />
                  </div>
                  <p className={`text-xs ${
                    getTitleStatus().status === "success" ? "text-green-600" :
                    getTitleStatus().status === "warning" ? "text-yellow-600" : "text-red-500"
                  }`}>
                    {getTitleStatus().message}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="metaDescription" className="flex items-center gap-2">
                      Meta Description
                      {getDescriptionStatus().status === "success" && <CheckCircle className="h-4 w-4 text-green-500" />}
                      {getDescriptionStatus().status === "warning" && <AlertTriangle className="h-4 w-4 text-yellow-500" />}
                      {getDescriptionStatus().status === "error" && <AlertCircle className="h-4 w-4 text-red-500" />}
                    </Label>
                    <span className={`text-xs ${
                      formData.metaDescription.length >= 120 && formData.metaDescription.length <= 160 
                        ? "text-green-600" 
                        : formData.metaDescription.length > 160 
                          ? "text-orange-500" 
                          : "text-muted-foreground"
                    }`}>
                      {formData.metaDescription.length}/160
                    </span>
                  </div>
                  <Textarea
                    id="metaDescription"
                    value={formData.metaDescription}
                    onChange={(e) => setFormData({ ...formData, metaDescription: e.target.value })}
                    placeholder="Enter meta description..."
                    rows={3}
                    className={getDescriptionStatus().status === "error" ? "border-red-300" : ""}
                    data-testid="input-meta-description"
                  />
                  <Progress 
                    value={Math.min(100, (formData.metaDescription.length / 160) * 100)} 
                    className={`h-1.5 ${
                      formData.metaDescription.length >= 120 && formData.metaDescription.length <= 160 
                        ? "[&>div]:bg-green-500" 
                        : formData.metaDescription.length > 160 
                          ? "[&>div]:bg-orange-500" 
                          : ""
                    }`}
                  />
                  <p className={`text-xs ${
                    getDescriptionStatus().status === "success" ? "text-green-600" :
                    getDescriptionStatus().status === "warning" ? "text-yellow-600" : "text-red-500"
                  }`}>
                    {getDescriptionStatus().message}
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="h1Text" className="flex items-center gap-2">
                    H1 Heading
                    {formData.h1Text && <CheckCircle className="h-4 w-4 text-green-500" />}
                  </Label>
                  <Input
                    id="h1Text"
                    value={formData.h1Text}
                    onChange={(e) => setFormData({ ...formData, h1Text: e.target.value })}
                    placeholder="Enter H1 heading..."
                  />
                  <p className="text-xs text-muted-foreground">Primary heading for the page (+10 points if set)</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="keywords">Keywords</Label>
                  <Input
                    id="keywords"
                    value={formData.keywords}
                    onChange={(e) => setFormData({ ...formData, keywords: e.target.value })}
                    placeholder="keyword1, keyword2, keyword3..."
                  />
                  <p className="text-xs text-muted-foreground">Comma-separated list of target keywords</p>
                </div>

                <div className="border-t pt-4 mt-2">
                  <h4 className="font-medium mb-3 flex items-center gap-2">
                    Open Graph
                    {formData.ogImage && <Badge className="bg-green-100 text-green-800 text-xs">Image Set</Badge>}
                  </h4>
                  <div className="grid gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="ogTitle">OG Title</Label>
                      <Input
                        id="ogTitle"
                        value={formData.ogTitle}
                        onChange={(e) => setFormData({ ...formData, ogTitle: e.target.value })}
                        placeholder="Leave empty to use page title"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="ogDescription">OG Description</Label>
                      <Textarea
                        id="ogDescription"
                        value={formData.ogDescription}
                        onChange={(e) => setFormData({ ...formData, ogDescription: e.target.value })}
                        placeholder="Leave empty to use meta description"
                        rows={2}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="ogImage">OG Image URL</Label>
                      <Input
                        id="ogImage"
                        value={formData.ogImage}
                        onChange={(e) => setFormData({ ...formData, ogImage: e.target.value })}
                        placeholder="https://..."
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="canonicalUrl" className="flex items-center gap-2">
                    Canonical URL
                    {formData.canonicalUrl && <CheckCircle className="h-4 w-4 text-green-500" />}
                  </Label>
                  <Input
                    id="canonicalUrl"
                    value={formData.canonicalUrl}
                    onChange={(e) => setFormData({ ...formData, canonicalUrl: e.target.value })}
                    placeholder="Leave empty for default"
                  />
                  <p className="text-xs text-muted-foreground">Set if this page has duplicate content (+5 points if set)</p>
                </div>

                <div className="flex items-center gap-6 pt-2 border-t mt-2">
                  <div className="flex items-center gap-2">
                    <Switch
                      id="noindex"
                      checked={formData.noindex}
                      onCheckedChange={(checked) => setFormData({ ...formData, noindex: checked })}
                    />
                    <Label htmlFor="noindex" className="cursor-pointer">Noindex</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      id="nofollow"
                      checked={formData.nofollow}
                      onCheckedChange={(checked) => setFormData({ ...formData, nofollow: checked })}
                    />
                    <Label htmlFor="nofollow" className="cursor-pointer">Nofollow</Label>
                  </div>
                </div>
                {(formData.noindex || formData.nofollow) && (
                  <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-md p-3">
                    <p className="text-xs text-yellow-700 dark:text-yellow-300 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4" />
                      {formData.noindex && "This page will not appear in search results. "}
                      {formData.nofollow && "Search engines will not follow links on this page."}
                    </p>
                  </div>
                )}
              </div>

              {/* Right Column - Live Preview */}
              <div className="space-y-4">
                <div className="sticky top-0">
                  <h4 className="font-medium mb-3 flex items-center gap-2">
                    <Search className="h-4 w-4" />
                    Google Search Preview
                  </h4>
                  <div className="border rounded-lg p-4 bg-white dark:bg-gray-950">
                    <div className="space-y-1">
                      <p className="text-sm text-green-700 dark:text-green-400 truncate">
                        searchshop.com{editingPage?.path}
                      </p>
                      <h3 className="text-lg text-blue-600 dark:text-blue-400 font-medium leading-tight hover:underline cursor-pointer">
                        {formData.pageTitle || <span className="text-muted-foreground italic">Enter a page title...</span>}
                      </h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                        {formData.metaDescription || <span className="italic">Enter a meta description to see how it will appear in search results...</span>}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">This is a preview of how your page may appear in Google search results</p>

                  <div className="mt-6">
                    <h4 className="font-medium mb-3 flex items-center gap-2">
                      <BarChart3 className="h-4 w-4" />
                      SEO Score Breakdown
                    </h4>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm">Page Title</span>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">
                            {formData.pageTitle.length >= 30 && formData.pageTitle.length <= 60 ? "30" : 
                             formData.pageTitle.length > 60 ? "20" : 
                             formData.pageTitle.length > 0 ? "15" : "0"}/30
                          </span>
                          {formData.pageTitle.length >= 30 && formData.pageTitle.length <= 60 ? 
                            <CheckCircle className="h-4 w-4 text-green-500" /> : 
                            <AlertTriangle className="h-4 w-4 text-yellow-500" />}
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm">Meta Description</span>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">
                            {formData.metaDescription.length >= 120 && formData.metaDescription.length <= 160 ? "25" : 
                             formData.metaDescription.length > 160 ? "18" : 
                             formData.metaDescription.length > 0 ? "12" : "0"}/25
                          </span>
                          {formData.metaDescription.length >= 120 && formData.metaDescription.length <= 160 ? 
                            <CheckCircle className="h-4 w-4 text-green-500" /> : 
                            <AlertTriangle className="h-4 w-4 text-yellow-500" />}
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm">OG Tags</span>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">
                            {(formData.ogTitle || formData.pageTitle ? 10 : 0) + 
                             (formData.ogDescription || formData.metaDescription ? 10 : 0) + 
                             (formData.ogImage ? 10 : 0)}/30
                          </span>
                          {(formData.ogTitle || formData.pageTitle) && 
                           (formData.ogDescription || formData.metaDescription) && 
                           formData.ogImage ? 
                            <CheckCircle className="h-4 w-4 text-green-500" /> : 
                            <AlertTriangle className="h-4 w-4 text-yellow-500" />}
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm">H1 Heading</span>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{formData.h1Text ? "10" : "0"}/10</span>
                          {formData.h1Text ? 
                            <CheckCircle className="h-4 w-4 text-green-500" /> : 
                            <AlertCircle className="h-4 w-4 text-muted-foreground" />}
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm">Canonical URL</span>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{formData.canonicalUrl ? "5" : "0"}/5</span>
                          {formData.canonicalUrl ? 
                            <CheckCircle className="h-4 w-4 text-green-500" /> : 
                            <AlertCircle className="h-4 w-4 text-muted-foreground" />}
                        </div>
                      </div>
                      <div className="border-t pt-2 mt-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">Total Score</span>
                          <span className={`text-lg font-bold ${getScoreColor(calculateLiveScore())}`}>
                            {calculateLiveScore()}/100
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {calculateLiveScore() < 70 && (
                    <div className="mt-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-md p-3">
                      <h5 className="font-medium text-sm text-blue-700 dark:text-blue-300 mb-2">Recommendations</h5>
                      <ul className="text-xs text-blue-600 dark:text-blue-400 space-y-1">
                        {formData.pageTitle.length < 30 && <li>Expand your title to 30-60 characters</li>}
                        {formData.pageTitle.length > 60 && <li>Shorten your title to under 60 characters</li>}
                        {formData.metaDescription.length < 120 && <li>Add more detail to your description (120-160 chars)</li>}
                        {formData.metaDescription.length > 160 && <li>Shorten your description to under 160 characters</li>}
                        {!formData.h1Text && <li>Add an H1 heading for better structure</li>}
                        {!formData.ogImage && <li>Add an OG image for better social sharing</li>}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </ScrollArea>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingPage(null)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSave}
              disabled={saveMetadataMutation.isPending}
              data-testid="button-save-metadata"
            >
              {saveMetadataMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
