"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { 
  Server, Zap, Search, Shield, Plus, CheckCircle2, Clock, AlertCircle, Trash2, 
  RefreshCw, FileCode, ChevronDown, ChevronRight, Activity, BarChart3, Eye,
  Code2, Layers, Image, Loader2, FileWarning, Database, Wand2, Sparkles, LayoutGrid,
  Gauge, HardDrive, MemoryStick, List, Type, Route, Archive
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { AdminLayout } from "@/components/admin/AdminLayout";

interface DevTask {
  id: string;
  category: string;
  title: string;
  description: string | null;
  pagePath: string | null;
  status: string;
  priority: number;
  completedAt: string | null;
  notes: string | null;
  createdAt: string;
}

interface AuditResult {
  category: string;
  metric: string;
  value: number | string;
  details?: string[];
  status: "good" | "warning" | "needs_attention";
  recommendation?: string;
}

interface AuditData {
  results: AuditResult[];
  summary: {
    totalFiles: number;
    totalPages: number;
    serverComponentPages: number;
    clientPages: number;
    serverComponentPercent: number;
    dynamicImportsCount: number;
    legacyImportsCount: number;
  };
  timestamp: string;
}

const CATEGORIES = [
  { value: "server_components", label: "Server Components", icon: Server, color: "bg-blue-500" },
  { value: "performance", label: "Performance", icon: Zap, color: "bg-yellow-500" },
  { value: "seo", label: "SEO", icon: Search, color: "bg-green-500" },
  { value: "accessibility", label: "Accessibility", icon: Shield, color: "bg-purple-500" },
  { value: "migration", label: "Migration", icon: FileWarning, color: "bg-orange-500" },
  { value: "react_patterns", label: "React Patterns", icon: Code2, color: "bg-pink-500" },
  { value: "data_fetching", label: "Data Fetching", icon: Database, color: "bg-cyan-500" },
  { value: "streaming", label: "Streaming", icon: Layers, color: "bg-indigo-500" },
  { value: "error_handling", label: "Error Handling", icon: AlertCircle, color: "bg-red-500" },
  { value: "ux", label: "UX", icon: Eye, color: "bg-teal-500" },
  { value: "bundle_size", label: "Bundle Size", icon: Layers, color: "bg-amber-500" },
  { value: "code_quality", label: "Code Quality", icon: Code2, color: "bg-emerald-500" },
  { value: "typescript_errors", label: "TypeScript Errors", icon: FileWarning, color: "bg-rose-500" },
  { value: "caching", label: "Caching", icon: Database, color: "bg-sky-500" },
  { value: "scroll_performance", label: "Scroll Performance", icon: Layers, color: "bg-cyan-500" },
  { value: "network_loading", label: "Network & Loading", icon: Activity, color: "bg-violet-500" },
  { value: "image_optimization", label: "Image Optimization", icon: Image, color: "bg-lime-500" },
  { value: "javascript_performance", label: "JavaScript Performance", icon: Code2, color: "bg-fuchsia-500" },
  { value: "rendering", label: "Rendering", icon: Layers, color: "bg-orange-400" },
  { value: "build_optimization", label: "Build Optimization", icon: Wand2, color: "bg-blue-400" },
  { value: "animation_best_practices", label: "Animation Best Practices", icon: Sparkles, color: "bg-pink-400" },
  { value: "hydration", label: "Hydration", icon: Zap, color: "bg-amber-400" },
  { value: "css_dom", label: "CSS & DOM", icon: LayoutGrid, color: "bg-slate-500" },
  { value: "core_web_vitals", label: "Core Web Vitals", icon: Gauge, color: "bg-emerald-400" },
  { value: "database_api", label: "Database & API", icon: HardDrive, color: "bg-rose-400" },
  { value: "memory_management", label: "Memory Management", icon: MemoryStick, color: "bg-purple-400" },
  { value: "list_virtualization", label: "List Virtualization", icon: List, color: "bg-cyan-400" },
  { value: "font_optimization", label: "Font Optimization", icon: Type, color: "bg-gray-500" },
  { value: "critical_path", label: "Critical Path", icon: Route, color: "bg-red-400" },
  { value: "caching_layers", label: "Caching Layers", icon: Archive, color: "bg-green-400" },
];

const STATUS_CONFIG = {
  pending: { label: "Pending", icon: Clock, variant: "secondary" as const },
  in_progress: { label: "In Progress", icon: AlertCircle, variant: "default" as const },
  completed: { label: "Completed", icon: CheckCircle2, variant: "outline" as const },
};

const AUDIT_CATEGORY_ICONS: Record<string, typeof Server> = {
  "Server Components": Server,
  "Performance": Zap,
  "Migration": FileWarning,
  "React Patterns": Code2,
  "Data Fetching": Database,
  "Streaming": Layers,
  "Error Handling": AlertCircle,
  "UX": Eye,
  "Bundle Size": Layers,
  "Code Quality": Code2,
  "TypeScript Errors": FileWarning,
  "Caching": Database,
  "Scroll Performance": Layers,
  "Network & Loading": Activity,
  "Image Optimization": Image,
  "JavaScript Performance": Code2,
  "Rendering": Layers,
  "Build Optimization": Wand2,
  "Animation Best Practices": Sparkles,
  "Hydration": Zap,
  "CSS & DOM": LayoutGrid,
  "Core Web Vitals": Gauge,
  "Database & API": HardDrive,
  "Memory Management": MemoryStick,
  "List Virtualization": List,
  "Font Optimization": Type,
  "Critical Path": Route,
  "Caching Layers": Archive,
};

function AuditStatusBadge({ status }: { status: "good" | "warning" | "needs_attention" }) {
  const config = {
    good: { label: "Good", variant: "default" as const, className: "bg-green-500" },
    warning: { label: "Warning", variant: "secondary" as const, className: "bg-yellow-500" },
    needs_attention: { label: "Needs Attention", variant: "destructive" as const, className: "" },
  };
  const { label, variant, className } = config[status];
  return <Badge variant={variant} className={className}>{label}</Badge>;
}

export default function SystemPage() {
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("audit");
  const [activeCategory, setActiveCategory] = useState("server_components");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "completed">("active");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [expandedAuditCategories, setExpandedAuditCategories] = useState<string[]>(["Server Components"]);
  const [newTask, setNewTask] = useState({
    title: "",
    description: "",
    pagePath: "",
    priority: 0,
    category: "server_components",
  });

  const { data: tasks = [], isLoading: tasksLoading } = useQuery<DevTask[]>({
    queryKey: ["/api/admin/system/tasks"],
    queryFn: async () => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth-token') : null;
      const res = await fetch("/api/admin/system/tasks", {
        credentials: "include",
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("Failed to fetch tasks");
      const data = await res.json();
      return data;
    },
  });

  const handleModuleChange = (moduleId: string, subpageId?: string) => {
    const moduleRoutes: Record<string, string> = {
      "alerts": "/admin",
      "dealers": "/admin?tab=groups",
      "vehicles": "/admin?tab=data",
      "feeds": "/admin?tab=data&subpage=configurations",
      "normalization": "/admin?tab=data",
      "monitoring": "/admin?tab=system",
      "security": "/admin/security",
      "data-sync": "/admin/data-sync",
      "system-audit": "/admin/system",
    };
    router.push(moduleRoutes[moduleId] || "/admin");
  };

  const [auditData, setAuditData] = useState<AuditData | null>(null);
  const [auditFetching, setAuditFetching] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  
  // Fetch dismissed recommendations
  const { data: dismissedData = { dismissed: [] } } = useQuery<{ dismissed: string[] }>({
    queryKey: ["/api/admin/system/audit/dismiss"],
    queryFn: async () => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth-token') : null;
      const res = await fetch("/api/admin/system/audit/dismiss", {
        credentials: "include",
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (!res.ok) return { dismissed: [] };
      return res.json();
    },
  });
  
  const dismissedMetrics = new Set(dismissedData.dismissed);
  
  // Build a Set of existing task metrics from database tasks
  // Task titles follow format: "MetricName: Recommendation"
  const existingTaskMetrics = new Set(
    tasks.map(t => {
      // Extract metric name from title (before the colon)
      const colonIndex = t.title.indexOf(':');
      if (colonIndex > 0) {
        return t.title.substring(0, colonIndex).trim();
      }
      return t.title;
    })
  );
  
  // Mark as hydrated after initial render
  useEffect(() => {
    setIsHydrated(true);
  }, []);

  // Load audit data from database API after hydration
  useEffect(() => {
    if (!isHydrated) return;
    
    const loadSavedAudit = async () => {
      try {
        const token = localStorage.getItem('auth-token');
        const res = await fetch("/api/admin/system/audit/saved", {
          credentials: "include",
          headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        });
        if (res.ok) {
          const data = await res.json();
          if (data.results && Array.isArray(data.results)) {
            setAuditData(data);
          }
        }
      } catch {
      }
    };
    
    loadSavedAudit();
  }, [isHydrated]);
  
  const handleRunAudit = async () => {
    setAuditFetching(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth-token') : null;
      const res = await fetch("/api/admin/system/audit", {
        credentials: "include",
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        setAuditData(data);
        toast({ title: "Audit completed successfully" });
      } else {
        toast({ title: "Audit failed", variant: "destructive" });
      }
    } catch {
      toast({ title: "Audit failed", variant: "destructive" });
    } finally {
      setAuditFetching(false);
    }
  };

  const [generatingTasks, setGeneratingTasks] = useState(false);

  const categoryToValue: Record<string, string> = {
    "Server Components": "server_components",
    "Performance": "performance",
    "Migration": "migration",
    "React Patterns": "react_patterns",
    "Data Fetching": "data_fetching",
    "Streaming": "streaming",
    "Error Handling": "error_handling",
    "UX": "ux",
    "Bundle Size": "bundle_size",
    "Code Quality": "code_quality",
    "TypeScript Errors": "typescript_errors",
    "Caching": "caching",
    "Scroll Performance": "scroll_performance",
    "Network & Loading": "network_loading",
    "Image Optimization": "image_optimization",
    "JavaScript Performance": "javascript_performance",
    "Rendering": "rendering",
    "Build Optimization": "build_optimization",
    "Animation Best Practices": "animation_best_practices",
    "Hydration": "hydration",
    "CSS & DOM": "css_dom",
    "Core Web Vitals": "core_web_vitals",
    "Database & API": "database_api",
    "Memory Management": "memory_management",
    "List Virtualization": "list_virtualization",
    "Font Optimization": "font_optimization",
    "Critical Path": "critical_path",
    "Caching Layers": "caching_layers",
  };

  const handleGenerateTasks = async () => {
    if (!auditData) {
      toast({ title: "No audit data available. Run an audit first.", variant: "destructive" });
      return;
    }
    setGeneratingTasks(true);
    try {
      // Filter for issues that need attention and have recommendations
      const issuesWithRecommendations = auditData.results.filter(r => 
        (r.status === "warning" || r.status === "needs_attention") && r.recommendation
      );
      
      if (issuesWithRecommendations.length === 0) {
        toast({ title: "No actionable issues found in audit results" });
        setGeneratingTasks(false);
        return;
      }
      
      let created = 0;
      for (const issue of issuesWithRecommendations) {
        const affectedFiles = issue.details?.slice(0, 5);
        const descriptionParts: string[] = [];
        if (issue.value !== undefined && issue.value !== 0 && issue.value !== "0") {
          descriptionParts.push(`Current value: ${issue.value}`);
        }
        if (affectedFiles && affectedFiles.length > 0) {
          descriptionParts.push(`Affected files: ${affectedFiles.join(", ")}`);
        }
        const task = {
          title: `${issue.metric}: ${issue.recommendation}`,
          description: descriptionParts.length > 0 ? descriptionParts.join(". ") : issue.recommendation || "See audit for details",
          pagePath: issue.details?.[0] || "",
          priority: issue.status === "needs_attention" ? 8 : 5,
          category: categoryToValue[issue.category] || "performance",
        };
        const token = typeof window !== 'undefined' ? localStorage.getItem('auth-token') : null;
        const res = await fetch("/api/admin/system/tasks", {
          method: "POST",
          credentials: "include",
          headers: { 
            "Content-Type": "application/json",
            ...(token ? { 'Authorization': `Bearer ${token}` } : {})
          },
          body: JSON.stringify(task),
        });
        if (res.ok) created++;
      }
      queryClient.invalidateQueries({ queryKey: ["/api/admin/system/tasks"] });
      toast({ title: `Created ${created} tasks from audit findings` });
      setActiveTab("tasks");
    } catch {
      toast({ title: "Failed to generate tasks", variant: "destructive" });
    } finally {
      setGeneratingTasks(false);
    }
  };

  const addTaskMutation = useMutation({
    mutationFn: async (task: typeof newTask) => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth-token') : null;
      const res = await fetch("/api/admin/system/tasks", {
        method: "POST",
        credentials: "include",
        headers: { 
          "Content-Type": "application/json",
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify(task),
      });
      if (!res.ok) throw new Error("Failed to add task");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/system/tasks"] });
      setIsAddDialogOpen(false);
      setNewTask({ title: "", description: "", pagePath: "", priority: 0, category: activeCategory });
      toast({ title: "Task added successfully" });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth-token') : null;
      const res = await fetch(`/api/admin/system/tasks/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { 
          "Content-Type": "application/json",
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error("Failed to update task");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/system/tasks"] });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (id: string) => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth-token') : null;
      const res = await fetch(`/api/admin/system/tasks/${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error("Failed to delete task");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/system/tasks"] });
      toast({ title: "Task deleted" });
    },
  });

  const dismissRecommendationMutation = useMutation({
    mutationFn: async (metric: string) => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('auth-token') : null;
      const res = await fetch("/api/admin/system/audit/dismiss", {
        method: "POST",
        credentials: "include",
        headers: { 
          "Content-Type": "application/json",
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ metric }),
      });
      if (!res.ok) throw new Error("Failed to dismiss recommendation");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/system/audit/dismiss"] });
      toast({ title: "Recommendation dismissed. It may reappear in future audits." });
    },
  });

  const allCategoryTasks = tasks.filter((t) => t.category === activeCategory);
  const categoryTasks = allCategoryTasks.filter((t) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "active") return t.status !== "completed";
    if (statusFilter === "completed") return t.status === "completed";
    return true;
  });
  const completedCount = allCategoryTasks.filter((t) => t.status === "completed").length;
  const totalCount = allCategoryTasks.length;
  const progress = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  const overallStats = CATEGORIES.map((cat) => {
    const catTasks = tasks.filter((t) => t.category === cat.value);
    const completed = catTasks.filter((t) => t.status === "completed").length;
    return {
      ...cat,
      total: catTasks.length,
      completed,
      progress: catTasks.length > 0 ? (completed / catTasks.length) * 100 : 0,
    };
  });

  const auditCategories = auditData?.results.reduce((acc, result) => {
    if (!acc[result.category]) acc[result.category] = [];
    acc[result.category].push(result);
    return acc;
  }, {} as Record<string, AuditResult[]>) || {};

  const toggleAuditCategory = (category: string) => {
    setExpandedAuditCategories((prev) =>
      prev.includes(category) ? prev.filter((c) => c !== category) : [...prev, category]
    );
  };

  return (
    <AdminLayout
      currentModule="system-audit"
      onModuleChange={handleModuleChange}
    >
      <div className="container mx-auto py-8 px-4" data-testid="admin-system-page">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">System Audit & Dev Tracker</h1>
            <p className="text-muted-foreground mt-1">Analyze codebase quality and track optimization tasks</p>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="audit" className="gap-2">
            <BarChart3 className="w-4 h-4" />
            Code Audit
          </TabsTrigger>
          <TabsTrigger value="tasks" className="gap-2">
            <Activity className="w-4 h-4" />
            Dev Tasks
          </TabsTrigger>
        </TabsList>

        <TabsContent value="audit" className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold">Codebase Analysis</h2>
              <p className="text-sm text-muted-foreground">
                {auditData?.timestamp ? `Last run: ${new Date(auditData.timestamp).toLocaleString()}` : "Run audit to analyze codebase"}
              </p>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleRunAudit} disabled={auditFetching} data-testid="button-run-audit">
                {auditFetching ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
                {auditFetching ? "Analyzing..." : "Run Audit"}
              </Button>
            </div>
          </div>

          {auditData?.summary && (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Total Files</CardDescription>
                  <CardTitle className="text-2xl">{auditData.summary.totalFiles}</CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Total Pages</CardDescription>
                  <CardTitle className="text-2xl">{auditData.summary.totalPages}</CardTitle>
                </CardHeader>
              </Card>
              <Card className={auditData.summary.serverComponentPercent >= 80 ? "border-green-500" : "border-yellow-500"}>
                <CardHeader className="pb-2">
                  <CardDescription>Server Component %</CardDescription>
                  <CardTitle className="text-2xl">{auditData.summary.serverComponentPercent}%</CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Client Pages</CardDescription>
                  <CardTitle className="text-2xl">{auditData.summary.clientPages}</CardTitle>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Dynamic Imports</CardDescription>
                  <CardTitle className="text-2xl">{auditData.summary.dynamicImportsCount}</CardTitle>
                </CardHeader>
              </Card>
              <Card className={auditData.summary.legacyImportsCount === 0 ? "border-green-500" : "border-yellow-500"}>
                <CardHeader className="pb-2">
                  <CardDescription>Legacy Imports</CardDescription>
                  <CardTitle className="text-2xl">{auditData.summary.legacyImportsCount}</CardTitle>
                </CardHeader>
              </Card>
            </div>
          )}

          {auditFetching && !auditData ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : auditData ? (
            <div className="space-y-4">
              {Object.entries(auditCategories).map(([category, results]) => {
                const CategoryIcon = AUDIT_CATEGORY_ICONS[category] || FileCode;
                const isExpanded = expandedAuditCategories.includes(category);
                const filteredResults = results.filter(r => !existingTaskMetrics.has(r.metric) && !dismissedMetrics.has(r.metric));
                const hasIssues = filteredResults.some((r) => r.status !== "good");
                
                if (filteredResults.length === 0) return null;
                
                return (
                  <Collapsible key={category} open={isExpanded} onOpenChange={() => toggleAuditCategory(category)}>
                    <Card>
                      <CollapsibleTrigger asChild>
                        <CardHeader className="cursor-pointer hover-elevate">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                              <CategoryIcon className="w-5 h-5" />
                              <CardTitle className="text-lg">{category}</CardTitle>
                              <Badge variant="outline">{filteredResults.length} metrics</Badge>
                            </div>
                            {hasIssues && <Badge variant="secondary">Has recommendations</Badge>}
                          </div>
                        </CardHeader>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <CardContent className="pt-0">
                          <div className="space-y-4">
                            {filteredResults.map((result, idx) => (
                              <div key={idx} className="border rounded-lg p-4">
                                <div className="flex items-start justify-between gap-4">
                                  <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                      <span className="font-medium">{result.metric}</span>
                                      <AuditStatusBadge status={result.status} />
                                    </div>
                                    <div className="text-2xl font-bold mb-2">{result.value}</div>
                                    {result.recommendation && (
                                      <div className="space-y-2">
                                        <p className="text-sm text-muted-foreground">{result.recommendation}</p>
                                        {result.status !== "good" && (
                                          <div className="flex gap-2">
                                            <Button 
                                              variant="outline" 
                                              size="sm"
                                              data-testid={`button-create-task-${category}-${idx}`}
                                              onClick={async () => {
                                                const affectedFiles = result.details?.slice(0, 5);
                                                const descriptionParts: string[] = [];
                                                if (result.value !== undefined && result.value !== 0 && result.value !== "0") {
                                                  descriptionParts.push(`Current value: ${result.value}`);
                                                }
                                                if (affectedFiles && affectedFiles.length > 0) {
                                                  descriptionParts.push(`Affected files: ${affectedFiles.join(", ")}`);
                                                }
                                                const task = {
                                                  title: `${result.metric}: ${result.recommendation}`,
                                                  description: descriptionParts.length > 0 ? descriptionParts.join(". ") : result.recommendation || "See audit for details",
                                                  pagePath: result.details?.[0] || "",
                                                  priority: result.status === "needs_attention" ? 8 : 5,
                                                  category: categoryToValue[category] || "performance",
                                                };
                                                try {
                                                  const res = await fetch("/api/admin/system/tasks", {
                                                    method: "POST",
                                                    headers: { "Content-Type": "application/json" },
                                                    body: JSON.stringify(task),
                                                  });
                                                  if (res.ok) {
                                                    await queryClient.refetchQueries({ queryKey: ["/api/admin/system/tasks"] });
                                                    toast({ title: "Task created successfully" });
                                                    setActiveTab("tasks");
                                                  }
                                                } catch (error) {
                                                  toast({ title: "Failed to create task", variant: "destructive" });
                                                }
                                              }}
                                              disabled={addTaskMutation.isPending}
                                            >
                                              <Plus className="w-3 h-3 mr-1" />
                                              Create Task
                                            </Button>
                                            <Button
                                              variant="ghost"
                                              size="sm"
                                              data-testid={`button-dismiss-${category}-${idx}`}
                                              onClick={() => dismissRecommendationMutation.mutate(result.metric)}
                                              disabled={dismissRecommendationMutation.isPending}
                                            >
                                              <Trash2 className="w-3 h-3 mr-1" />
                                              Dismiss
                                            </Button>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>
                                {result.details && result.details.length > 0 && (
                                  <Collapsible className="mt-3">
                                    <CollapsibleTrigger asChild>
                                      <Button variant="ghost" size="sm" className="gap-1">
                                        <Eye className="w-3 h-3" />
                                        View files ({result.details.length})
                                      </Button>
                                    </CollapsibleTrigger>
                                    <CollapsibleContent>
                                      <div className="mt-2 p-3 bg-muted rounded-md max-h-48 overflow-y-auto">
                                        {result.details.map((file, i) => (
                                          <code key={i} className="block text-xs py-0.5">{file}</code>
                                        ))}
                                      </div>
                                    </CollapsibleContent>
                                  </Collapsible>
                                )}
                              </div>
                            ))}
                          </div>
                        </CardContent>
                      </CollapsibleContent>
                    </Card>
                  </Collapsible>
                );
              })}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                Click "Run Audit" to analyze your codebase for optimization opportunities.
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="tasks" className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Development Tasks</h2>
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-add-task">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Task
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Optimization Task</DialogTitle>
                  <DialogDescription>Track a new development optimization task</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <Select value={newTask.category} onValueChange={(v) => setNewTask({ ...newTask, category: v })}>
                      <SelectTrigger data-testid="select-category">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map((cat) => (
                          <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Title</Label>
                    <Input
                      data-testid="input-task-title"
                      value={newTask.title}
                      onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                      placeholder="e.g., Convert Search page to Server Component"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Page/Component Path</Label>
                    <Input
                      data-testid="input-task-path"
                      value={newTask.pagePath}
                      onChange={(e) => setNewTask({ ...newTask, pagePath: e.target.value })}
                      placeholder="e.g., /[vertical]/search"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Textarea
                      data-testid="input-task-description"
                      value={newTask.description}
                      onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                      placeholder="Details about the optimization..."
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Priority (0-10)</Label>
                    <Input
                      data-testid="input-task-priority"
                      type="number"
                      min={0}
                      max={10}
                      value={newTask.priority}
                      onChange={(e) => setNewTask({ ...newTask, priority: parseInt(e.target.value) || 0 })}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancel</Button>
                  <Button
                    data-testid="button-save-task"
                    onClick={() => addTaskMutation.mutate(newTask)}
                    disabled={!newTask.title || addTaskMutation.isPending}
                  >
                    Add Task
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {overallStats.map((stat) => {
              const pendingIssues = stat.total - stat.completed;
              const cardBgClass = stat.total === 0 
                ? "" 
                : pendingIssues === 0 
                  ? "bg-green-50 dark:bg-green-950/30" 
                  : "bg-red-50 dark:bg-red-950/30";
              return (
                <Card 
                  key={stat.value} 
                  className={`cursor-pointer hover-elevate ${cardBgClass} ${activeCategory === stat.value ? "ring-2 ring-primary" : ""}`} 
                  onClick={() => setActiveCategory(stat.value)}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center gap-2">
                      <div className={`p-2 rounded-lg ${pendingIssues === 0 && stat.total > 0 ? "bg-green-500" : pendingIssues > 0 ? "bg-red-500" : stat.color}`}>
                        <stat.icon className="w-4 h-4 text-white" />
                      </div>
                      <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-2xl font-bold">{stat.completed}/{stat.total}</span>
                      <Badge variant={stat.progress === 100 && stat.total > 0 ? "default" : pendingIssues > 0 ? "destructive" : "secondary"}>
                        {stat.total === 0 ? "No tasks" : pendingIssues === 0 ? "Complete" : `${pendingIssues} pending`}
                      </Badge>
                    </div>
                    <Progress value={stat.progress} className="h-2" />
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>{CATEGORIES.find((c) => c.value === activeCategory)?.label} Tasks</CardTitle>
                  <CardDescription>
                    {completedCount} of {totalCount} completed ({Math.round(progress)}%)
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-sm text-muted-foreground">Status:</Label>
                  <Select value={statusFilter} onValueChange={(v: "all" | "active" | "completed") => setStatusFilter(v)}>
                    <SelectTrigger className="w-[140px]" data-testid="select-status-filter">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active Only</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="all">All Tasks</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {tasksLoading ? (
                <div className="text-center py-8 text-muted-foreground">Loading tasks...</div>
              ) : categoryTasks.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No tasks in this category yet. Add one to start tracking.
                </div>
              ) : (
                <div className="space-y-3">
                  {categoryTasks
                    .sort((a, b) => b.priority - a.priority || a.status.localeCompare(b.status))
                    .map((task) => {
                      const statusConfig = STATUS_CONFIG[task.status as keyof typeof STATUS_CONFIG];
                      const StatusIcon = statusConfig?.icon || Clock;
                      return (
                        <div
                          key={task.id}
                          className={`flex items-start gap-4 p-4 rounded-lg border ${
                            task.status === "completed" ? "bg-muted/50" : ""
                          }`}
                          data-testid={`task-item-${task.id}`}
                        >
                          <Checkbox
                            data-testid={`checkbox-task-${task.id}`}
                            checked={task.status === "completed"}
                            onCheckedChange={(checked) => {
                              updateTaskMutation.mutate({
                                id: task.id,
                                status: checked ? "completed" : "pending",
                              });
                            }}
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <span className={`font-medium ${task.status === "completed" ? "line-through text-muted-foreground" : ""}`}>
                                {task.title}
                              </span>
                              {task.priority > 5 && (
                                <Badge variant="destructive" className="text-xs">High Priority</Badge>
                              )}
                            </div>
                            {task.pagePath && (
                              <code className="text-xs bg-muted px-2 py-0.5 rounded">{task.pagePath}</code>
                            )}
                            {task.description && (
                              <p className="text-sm text-muted-foreground mt-1">{task.description}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant={statusConfig?.variant || "secondary"}>
                              <StatusIcon className="w-3 h-3 mr-1" />
                              {statusConfig?.label || task.status}
                            </Badge>
                            <Select
                              value={task.status}
                              onValueChange={(status) => updateTaskMutation.mutate({ id: task.id, status })}
                            >
                              <SelectTrigger className="w-[130px]" data-testid={`select-status-${task.id}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="in_progress">In Progress</SelectItem>
                                <SelectItem value="completed">Completed</SelectItem>
                              </SelectContent>
                            </Select>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                const prompt = `Please fix the following issue in my codebase:

Task: ${task.title}
${task.description ? `Description: ${task.description}` : ""}
${task.pagePath ? `File/Path: ${task.pagePath}` : ""}

Please implement the fix.`;
                                navigator.clipboard.writeText(prompt);
                                toast({ title: "Prompt copied! Paste in chat to send to agent" });
                              }}
                              data-testid={`button-fix-${task.id}`}
                            >
                              <Wand2 className="w-4 h-4 mr-1" />
                              Send to Agent
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => deleteTaskMutation.mutate(task.id)}
                              data-testid={`button-delete-${task.id}`}
                            >
                              <Trash2 className="w-4 h-4 text-muted-foreground" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      </div>
    </AdminLayout>
  );
}
