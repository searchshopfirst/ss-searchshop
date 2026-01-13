"use client";

import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  Search, 
  AlertCircle, 
  AlertTriangle, 
  CheckCircle2, 
  Info, 
  Loader2, 
  ChevronDown, 
  ChevronRight,
  Target,
  Sparkles,
  TrendingUp,
  BarChart3,
  Users,
  FileText,
  Percent,
  ArrowUpRight,
  ArrowDownRight,
  Minus
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface KeywordDensity {
  keyword: string;
  count: number;
  density: number;
  inTitle: boolean;
  inDescription: boolean;
  inH1: boolean;
  status: "optimal" | "low" | "high";
}

interface CompetitorData {
  avgWordCount: number;
  avgHeadings: number;
  avgImages: number;
  avgKeywordDensity: number;
  topKeywords: string[];
}

interface CategoryBenchmark {
  category: string;
  avgScore: number;
  articleCount: number;
  topPerformers: { title: string; score: number }[];
}

interface SEOAnalysis {
  overallScore: number;
  titleScore: number;
  descriptionScore: number;
  contentScore: number;
  keywordScore: number;
  readabilityScore: number;
  aiDetectionRisk: "low" | "medium" | "high";
  issues: { type: "error" | "warning" | "info"; message: string }[];
  recommendations: string[];
  keywordSuggestions: string[];
  titleSuggestion?: string;
  descriptionSuggestion?: string;
  keywordDensity?: KeywordDensity[];
  competitorAnalysis?: CompetitorData;
  wordCount?: number;
  headingCount?: number;
  imageCount?: number;
}

interface Article {
  id: string;
  title: string;
  category: string;
  vertical: string;
  status: string;
}

function ScoreCircle({ score, size = "lg" }: { score: number; size?: "sm" | "lg" }) {
  const getColor = (s: number) => {
    if (s >= 80) return "text-green-500";
    if (s >= 60) return "text-yellow-500";
    return "text-red-500";
  };

  const getBgColor = (s: number) => {
    if (s >= 80) return "bg-green-500/10";
    if (s >= 60) return "bg-yellow-500/10";
    return "bg-red-500/10";
  };

  if (size === "sm") {
    return (
      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${getColor(score)} ${getBgColor(score)}`}>
        {score}
      </div>
    );
  }

  return (
    <div className={`w-24 h-24 rounded-full flex items-center justify-center border-4 ${score >= 80 ? "border-green-500" : score >= 60 ? "border-yellow-500" : "border-red-500"}`}>
      <span className={`text-3xl font-bold ${getColor(score)}`}>{score}</span>
    </div>
  );
}

function ScoreBar({ label, score, benchmark }: { label: string; score: number; benchmark?: number }) {
  const getColor = (s: number) => {
    if (s >= 80) return "bg-green-500";
    if (s >= 60) return "bg-yellow-500";
    return "bg-red-500";
  };

  const diff = benchmark ? score - benchmark : 0;

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <div className="flex items-center gap-2">
          <span className="font-medium">{score}/100</span>
          {benchmark !== undefined && (
            <span className={`text-xs flex items-center gap-0.5 ${diff > 0 ? "text-green-500" : diff < 0 ? "text-red-500" : "text-muted-foreground"}`}>
              {diff > 0 ? <ArrowUpRight className="w-3 h-3" /> : diff < 0 ? <ArrowDownRight className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
              {Math.abs(diff)}
            </span>
          )}
        </div>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden relative">
        <div 
          className={`h-full ${getColor(score)} transition-all duration-500`}
          style={{ width: `${score}%` }}
        />
        {benchmark !== undefined && (
          <div 
            className="absolute top-0 w-0.5 h-full bg-foreground/50"
            style={{ left: `${benchmark}%` }}
            title={`Category avg: ${benchmark}`}
          />
        )}
      </div>
    </div>
  );
}

function KeywordDensityTable({ keywords }: { keywords: KeywordDensity[] }) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case "optimal": return "bg-green-500";
      case "low": return "bg-yellow-500";
      case "high": return "bg-red-500";
      default: return "bg-muted";
    }
  };

  return (
    <div className="space-y-3">
      {keywords.map((kw, i) => (
        <div key={i} className="flex items-center gap-4 p-3 border rounded-lg">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-medium text-sm">{kw.keyword}</span>
              <Badge variant="outline" className={`text-xs ${getStatusColor(kw.status)} text-white`}>
                {kw.density.toFixed(1)}%
              </Badge>
            </div>
            <div className="flex gap-2">
              <Badge variant={kw.inTitle ? "default" : "secondary"} className="text-xs">
                Title {kw.inTitle ? "✓" : "✗"}
              </Badge>
              <Badge variant={kw.inDescription ? "default" : "secondary"} className="text-xs">
                Desc {kw.inDescription ? "✓" : "✗"}
              </Badge>
              <Badge variant={kw.inH1 ? "default" : "secondary"} className="text-xs">
                H1 {kw.inH1 ? "✓" : "✗"}
              </Badge>
            </div>
          </div>
          <div className="text-right">
            <p className="text-sm font-medium">{kw.count}x</p>
            <p className="text-xs text-muted-foreground">occurrences</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function CompetitorComparison({ analysis, competitor }: { analysis: SEOAnalysis; competitor?: CompetitorData }) {
  if (!competitor) return null;

  const metrics = [
    { label: "Word Count", yours: analysis.wordCount || 0, competitor: competitor.avgWordCount, unit: "words" },
    { label: "Headings", yours: analysis.headingCount || 0, competitor: competitor.avgHeadings, unit: "" },
    { label: "Images", yours: analysis.imageCount || 0, competitor: competitor.avgImages, unit: "" },
  ];

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <Users className="w-5 h-5" />
          Competitor Comparison
        </CardTitle>
        <CardDescription>How your article compares to top-ranking content</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-4">
          {metrics.map((m, i) => {
            const diff = m.yours - m.competitor;
            const pct = m.competitor > 0 ? Math.round((diff / m.competitor) * 100) : 0;
            return (
              <div key={i} className="text-center p-3 border rounded-lg">
                <p className="text-xs text-muted-foreground mb-1">{m.label}</p>
                <p className="text-2xl font-bold">{m.yours}</p>
                <div className={`text-xs flex items-center justify-center gap-1 mt-1 ${pct >= 0 ? "text-green-500" : "text-red-500"}`}>
                  {pct >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                  {Math.abs(pct)}% vs avg
                </div>
              </div>
            );
          })}
        </div>
        
        {competitor.topKeywords.length > 0 && (
          <div>
            <p className="text-sm font-medium mb-2">Top Competitor Keywords</p>
            <div className="flex flex-wrap gap-2">
              {competitor.topKeywords.map((kw, i) => (
                <Badge key={i} variant="outline">{kw}</Badge>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function IssueItem({ issue }: { issue: { type: string; message: string } }) {
  const icons = {
    error: <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />,
    warning: <AlertTriangle className="w-4 h-4 text-yellow-500 flex-shrink-0" />,
    info: <Info className="w-4 h-4 text-blue-500 flex-shrink-0" />,
  };

  return (
    <div className="flex items-start gap-2 py-2 border-b last:border-0">
      {icons[issue.type as keyof typeof icons] || icons.info}
      <span className="text-sm">{issue.message}</span>
    </div>
  );
}

export function ArticleSEOAnalyzer() {
  const [selectedArticle, setSelectedArticle] = useState<string | null>(null);
  const [targetKeyword, setTargetKeyword] = useState("");
  const [analysis, setAnalysis] = useState<SEOAnalysis | null>(null);
  const [benchmarks, setBenchmarks] = useState<CategoryBenchmark[]>([]);
  const [activeTab, setActiveTab] = useState("overview");
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    issues: true,
    recommendations: true,
    keywords: true,
  });

  const { data: articlesData, isLoading: articlesLoading } = useQuery<{ articles: Article[] }>({
    queryKey: ["/api/admin/articles/seo-analyze"],
  });

  const { data: benchmarkData } = useQuery<{ benchmarks: CategoryBenchmark[] }>({
    queryKey: ["/api/admin/articles/seo-benchmarks"],
    enabled: false,
  });

  const analyzeMutation = useMutation({
    mutationFn: async (params: { articleId: string; targetKeyword?: string }) => {
      const res = await apiRequest("POST", "/api/admin/articles/seo-analyze", params);
      return res.json();
    },
    onSuccess: (data: any) => {
      setAnalysis(data.analysis);
      if (data.benchmarks) setBenchmarks(data.benchmarks);
    },
  });

  const articles = articlesData?.articles || [];
  const selectedArticleData = articles.find(a => a.id === selectedArticle);
  const categoryBenchmark = benchmarks.find(b => b.category === selectedArticleData?.category);

  const handleAnalyze = () => {
    if (selectedArticle) {
      analyzeMutation.mutate({ articleId: selectedArticle, targetKeyword: targetKeyword || undefined });
    }
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const getRiskBadge = (risk: string) => {
    switch (risk) {
      case "low":
        return <Badge className="bg-green-500">Low Risk</Badge>;
      case "medium":
        return <Badge className="bg-yellow-500">Medium Risk</Badge>;
      case "high":
        return <Badge className="bg-red-500">High Risk</Badge>;
      default:
        return <Badge variant="secondary">Unknown</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="w-5 h-5" />
            SEO Content Analyzer
          </CardTitle>
          <CardDescription>
            Analyze articles for SEO effectiveness with competitor comparison, keyword density tracking, and category benchmarks
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex flex-wrap gap-4 items-end">
              <div className="flex-1 min-w-[300px]">
                <label className="text-sm font-medium mb-2 block">Select Article</label>
                <Select value={selectedArticle || ""} onValueChange={setSelectedArticle}>
                  <SelectTrigger data-testid="select-article-seo">
                    <SelectValue placeholder="Choose an article..." />
                  </SelectTrigger>
                  <SelectContent>
                    <ScrollArea className="h-[300px]">
                      {articlesLoading ? (
                        <div className="p-4 text-center text-sm text-muted-foreground">Loading articles...</div>
                      ) : articles.length === 0 ? (
                        <div className="p-4 text-center text-sm text-muted-foreground">No articles found</div>
                      ) : (
                        articles.map((article) => (
                          <SelectItem key={article.id} value={article.id}>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-xs uppercase">
                                {article.vertical || "N/A"}
                              </Badge>
                              <span className="truncate max-w-[400px]">{article.title}</span>
                            </div>
                          </SelectItem>
                        ))
                      )}
                    </ScrollArea>
                  </SelectContent>
                </Select>
              </div>
              <div className="w-[200px]">
                <label className="text-sm font-medium mb-2 block">Target Keyword (optional)</label>
                <Input 
                  placeholder="e.g., rv maintenance"
                  value={targetKeyword}
                  onChange={(e) => setTargetKeyword(e.target.value)}
                  data-testid="input-target-keyword"
                />
              </div>
              <Button 
                onClick={handleAnalyze} 
                disabled={!selectedArticle || analyzeMutation.isPending}
                data-testid="button-analyze-seo"
              >
                {analyzeMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4 mr-2" />
                    Analyze
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {analysis && (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview" data-testid="tab-seo-overview">Overview</TabsTrigger>
            <TabsTrigger value="keywords" data-testid="tab-seo-keywords">Keywords</TabsTrigger>
            <TabsTrigger value="competitor" data-testid="tab-seo-competitor">Competitor</TabsTrigger>
            <TabsTrigger value="recommendations" data-testid="tab-seo-recommendations">Actions</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6 mt-6">
            <div className="grid gap-6 md:grid-cols-3">
              <Card className="md:col-span-1">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">Overall Score</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col items-center gap-4">
                  <ScoreCircle score={analysis.overallScore} />
                  <div className="text-center">
                    <p className="text-sm text-muted-foreground">
                      {analysis.overallScore >= 80 ? "Excellent SEO" : 
                       analysis.overallScore >= 60 ? "Good, needs refinement" : 
                       "Needs improvement"}
                    </p>
                    {categoryBenchmark && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Category avg: {categoryBenchmark.avgScore}
                      </p>
                    )}
                  </div>
                  <div className="w-full pt-4 border-t">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium">AI Detection Risk</span>
                      {getRiskBadge(analysis.aiDetectionRisk)}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="md:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg">Score Breakdown</CardTitle>
                  {categoryBenchmark && (
                    <CardDescription>Compared to {categoryBenchmark.category} category average</CardDescription>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <ScoreBar label="Title Optimization" score={analysis.titleScore} benchmark={categoryBenchmark?.avgScore} />
                  <ScoreBar label="Meta Description" score={analysis.descriptionScore} benchmark={categoryBenchmark?.avgScore} />
                  <ScoreBar label="Content Quality" score={analysis.contentScore} benchmark={categoryBenchmark?.avgScore} />
                  <ScoreBar label="Keyword Usage" score={analysis.keywordScore} benchmark={categoryBenchmark?.avgScore} />
                  <ScoreBar label="Readability" score={analysis.readabilityScore} benchmark={categoryBenchmark?.avgScore} />
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardContent className="p-0">
                <Collapsible open={expandedSections.issues} onOpenChange={() => toggleSection("issues")}>
                  <CollapsibleTrigger className="flex items-center justify-between w-full p-4 hover:bg-muted/50">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-5 h-5 text-red-500" />
                      <span className="font-medium">Issues Found</span>
                      <Badge variant="secondary">{analysis.issues.length}</Badge>
                    </div>
                    {expandedSections.issues ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="px-4 pb-4">
                      {analysis.issues.length === 0 ? (
                        <div className="flex items-center gap-2 text-green-600 py-2">
                          <CheckCircle2 className="w-5 h-5" />
                          <span>No issues found!</span>
                        </div>
                      ) : (
                        analysis.issues.map((issue, i) => (
                          <IssueItem key={i} issue={issue} />
                        ))
                      )}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="keywords" className="space-y-6 mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Percent className="w-5 h-5" />
                  Keyword Density Analysis
                </CardTitle>
                <CardDescription>
                  Track keyword placement and density. Optimal density is 1-2% for primary keywords.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {analysis.keywordDensity && analysis.keywordDensity.length > 0 ? (
                  <KeywordDensityTable keywords={analysis.keywordDensity} />
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <Target className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>Enter a target keyword above to see density analysis</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Suggested Keywords</CardTitle>
                <CardDescription>Keywords to consider adding to your content</CardDescription>
              </CardHeader>
              <CardContent>
                {analysis.keywordSuggestions.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {analysis.keywordSuggestions.map((kw, i) => (
                      <Badge 
                        key={i} 
                        variant="outline" 
                        className="cursor-pointer hover:bg-primary hover:text-primary-foreground"
                        onClick={() => setTargetKeyword(kw)}
                      >
                        {kw}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No additional keywords suggested.</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="competitor" className="space-y-6 mt-6">
            <CompetitorComparison analysis={analysis} competitor={analysis.competitorAnalysis} />
            
            {categoryBenchmark && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="w-5 h-5" />
                    Category Benchmarks: {categoryBenchmark.category}
                  </CardTitle>
                  <CardDescription>
                    Based on {categoryBenchmark.articleCount} articles in this category
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-3 border rounded-lg">
                      <span className="text-sm">Category Average Score</span>
                      <Badge className={categoryBenchmark.avgScore >= 80 ? "bg-green-500" : categoryBenchmark.avgScore >= 60 ? "bg-yellow-500" : "bg-red-500"}>
                        {categoryBenchmark.avgScore}
                      </Badge>
                    </div>
                    
                    {categoryBenchmark.topPerformers.length > 0 && (
                      <div>
                        <p className="text-sm font-medium mb-2">Top Performers in Category</p>
                        <div className="space-y-2">
                          {categoryBenchmark.topPerformers.map((article, i) => (
                            <div key={i} className="flex items-center justify-between p-2 bg-muted/50 rounded">
                              <span className="text-sm truncate max-w-[400px]">{article.title}</span>
                              <Badge variant="outline">{article.score}</Badge>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="recommendations" className="space-y-6 mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5" />
                  Actionable Recommendations
                </CardTitle>
                <CardDescription>Specific steps to improve your SEO score</CardDescription>
              </CardHeader>
              <CardContent>
                {analysis.recommendations.length > 0 ? (
                  <div className="space-y-3">
                    {analysis.recommendations.map((rec, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 border rounded-lg">
                        <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                          {i + 1}
                        </div>
                        <span className="text-sm">{rec}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No recommendations at this time.</p>
                )}
              </CardContent>
            </Card>

            {(analysis.titleSuggestion || analysis.descriptionSuggestion) && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-primary" />
                    AI-Generated Improvements
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {analysis.titleSuggestion && (
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Suggested Title</label>
                      <p className="mt-1 p-3 bg-muted rounded-lg text-sm">{analysis.titleSuggestion}</p>
                    </div>
                  )}
                  {analysis.descriptionSuggestion && (
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Suggested Meta Description</label>
                      <p className="mt-1 p-3 bg-muted rounded-lg text-sm">{analysis.descriptionSuggestion}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
