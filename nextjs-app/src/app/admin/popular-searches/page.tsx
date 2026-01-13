"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Pencil, Trash2, Sparkles, Check, X, TrendingUp, Calendar, MousePointerClick, Home, ExternalLink } from "lucide-react";

const VERTICALS = ["rv", "boat", "auto", "cycle", "atv", "snowmobile"];
const ZONES = [
  { value: "root_home", label: "Main Homepage", group: "Homepages" },
  { value: "rv_home", label: "RV Homepage", group: "Homepages" },
  { value: "boat_home", label: "Boat Homepage", group: "Homepages" },
  { value: "auto_home", label: "Auto Homepage", group: "Homepages" },
  { value: "cycle_home", label: "Motorcycle Homepage", group: "Homepages" },
  { value: "atv_home", label: "ATV Homepage", group: "Homepages" },
  { value: "snowmobile_home", label: "Snowmobile Homepage", group: "Homepages" },
  { value: "rv_search", label: "RV Search Results", group: "Search Pages" },
  { value: "boat_search", label: "Boat Search Results", group: "Search Pages" },
  { value: "auto_search", label: "Auto Search Results", group: "Search Pages" },
  { value: "cycle_search", label: "Motorcycle Search Results", group: "Search Pages" },
  { value: "atv_search", label: "ATV Search Results", group: "Search Pages" },
  { value: "snowmobile_search", label: "Snowmobile Search Results", group: "Search Pages" },
  { value: "dealer_page", label: "Dealer Pages", group: "Other" },
  { value: "footer", label: "Site Footer", group: "Other" },
];

interface PopularSearch {
  id: string;
  name: string;
  url: string;
  zone: string;
  vertical: string | null;
  alsoOnRootHome: boolean;
  sortOrder: number;
  isActive: boolean;
  clicks: number;
  startDate: string;
  endDate: string | null;
  createdAt: string;
}

interface AiSuggestion {
  id: string;
  name: string;
  url: string;
  vertical: string;
  trendScore: number | null;
  searchVolume: string | null;
  aiReasoning: string | null;
  status: string;
  createdAt: string;
}

export default function PopularSearchesAdmin() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("manage");
  const [selectedZone, setSelectedZone] = useState("all");
  const [selectedAiVertical, setSelectedAiVertical] = useState("rv");
  const [editingSearch, setEditingSearch] = useState<PopularSearch | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [newSearch, setNewSearch] = useState({
    name: "",
    url: "",
    zone: "rv_home",
    vertical: "rv",
    alsoOnRootHome: false,
    startDate: "",
    endDate: "",
  });

  useEffect(() => {
    setNewSearch(prev => ({ ...prev, startDate: format(new Date(), "yyyy-MM-dd") }));
  }, []);
  const [acceptOptions, setAcceptOptions] = useState<{
    id: string;
    alsoOnRootHome: boolean;
    startDate: string;
    endDate: string;
  } | null>(null);

  const { data: searchesData, isLoading } = useQuery<{ searches: PopularSearch[] }>({
    queryKey: ["/api/admin/popular-searches", selectedZone],
    queryFn: async () => {
      const res = await fetch(`/api/admin/popular-searches?zone=${selectedZone}`);
      return res.json();
    },
  });

  const { data: aiSuggestionsData, isLoading: isLoadingAi, refetch: refetchAi } = useQuery<{ suggestions: AiSuggestion[] }>({
    queryKey: ["/api/admin/ai-popular-searches", selectedAiVertical],
    queryFn: async () => {
      const res = await fetch(`/api/admin/ai-popular-searches?vertical=${selectedAiVertical}`);
      return res.json();
    },
    enabled: activeTab === "ai-generator",
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof newSearch) => {
      const res = await fetch("/api/admin/popular-searches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/popular-searches"] });
      setIsCreating(false);
      setNewSearch({ name: "", url: "", zone: "rv_home", vertical: "rv", alsoOnRootHome: false, startDate: format(new Date(), "yyyy-MM-dd"), endDate: "" });
      toast({ title: "Created", description: "Popular search created successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to create popular search" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<PopularSearch> }) => {
      const res = await fetch(`/api/admin/popular-searches/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/popular-searches"] });
      setEditingSearch(null);
      toast({ title: "Updated", description: "Popular search updated successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to update" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/popular-searches/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/popular-searches"] });
      toast({ title: "Deleted", description: "Popular search deleted" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to delete" });
    },
  });

  const generateMutation = useMutation({
    mutationFn: async (vertical: string) => {
      const res = await fetch("/api/admin/ai-popular-searches/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vertical }),
      });
      if (!res.ok) throw new Error("Failed to generate");
      return res.json();
    },
    onSuccess: (data) => {
      refetchAi();
      toast({ title: "Generated", description: data.message || "AI suggestions generated" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to generate AI suggestions" });
    },
  });

  const acceptMutation = useMutation({
    mutationFn: async ({ id, options }: { id: string; options: { alsoOnRootHome: boolean; startDate: string; endDate: string } }) => {
      const res = await fetch(`/api/admin/ai-popular-searches/${id}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alsoOnRootHome: options.alsoOnRootHome,
          startDate: options.startDate || null,
          endDate: options.endDate || null,
        }),
      });
      if (!res.ok) throw new Error("Failed to accept");
      return res.json();
    },
    onSuccess: () => {
      refetchAi();
      queryClient.invalidateQueries({ queryKey: ["/api/admin/popular-searches"] });
      setAcceptOptions(null);
      toast({ title: "Accepted", description: "Suggestion added to Popular Searches" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to accept suggestion" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/ai-popular-searches/${id}/reject`, { method: "POST" });
      if (!res.ok) throw new Error("Failed to reject");
      return res.json();
    },
    onSuccess: () => {
      refetchAi();
      toast({ title: "Rejected", description: "Suggestion rejected" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to reject" });
    },
  });

  const searches = searchesData?.searches || [];
  const aiSuggestions = (aiSuggestionsData?.suggestions || []).filter((s) => s.status === "pending");

  return (
    <div className="p-4 md:p-6 space-y-4 md:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl md:text-2xl font-bold" data-testid="text-page-title">Popular Searches</h1>
          <p className="text-sm text-muted-foreground">Manage and curate popular search suggestions</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="manage" className="flex-1 sm:flex-none" data-testid="tab-manage">Manage</TabsTrigger>
          <TabsTrigger value="ai-generator" className="flex-1 sm:flex-none" data-testid="tab-ai-generator">AI Generator</TabsTrigger>
        </TabsList>

        <TabsContent value="manage" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="p-4 md:p-6">
              <div className="flex flex-col gap-3">
                <div>
                  <CardTitle className="text-lg">Active Popular Searches</CardTitle>
                  <CardDescription className="text-sm">Click tracking, date ranges, and zone assignments</CardDescription>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <Select value={selectedZone} onValueChange={setSelectedZone}>
                    <SelectTrigger className="w-full sm:w-[180px]" data-testid="select-zone-filter">
                      <SelectValue placeholder="Filter by zone" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Zones</SelectItem>
                      {ZONES.map((z) => (
                        <SelectItem key={z.value} value={z.value}>{z.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Dialog open={isCreating} onOpenChange={setIsCreating}>
                    <DialogTrigger asChild>
                      <Button className="w-full sm:w-auto" data-testid="button-create-search">
                        <Plus className="h-4 w-4 mr-2" />
                        Add Search
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-[95vw] sm:max-w-md max-h-[90vh] overflow-hidden flex flex-col">
                      <DialogHeader>
                        <DialogTitle>Create Popular Search</DialogTitle>
                      </DialogHeader>
                      <ScrollArea className="flex-1 pr-4">
                        <div className="space-y-4 pb-4">
                          <div>
                            <Label>Display Name</Label>
                            <Input
                              value={newSearch.name}
                              onChange={(e) => setNewSearch({ ...newSearch, name: e.target.value })}
                              placeholder="e.g., Grand Design RVs"
                              data-testid="input-new-name"
                            />
                          </div>
                          <div>
                            <Label>URL</Label>
                            <Input
                              value={newSearch.url}
                              onChange={(e) => setNewSearch({ ...newSearch, url: e.target.value })}
                              placeholder="/rv/search?make=Grand+Design"
                              data-testid="input-new-url"
                            />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <Label>Zone</Label>
                              <Select value={newSearch.zone} onValueChange={(v) => setNewSearch({ ...newSearch, zone: v })}>
                                <SelectTrigger data-testid="select-new-zone">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {ZONES.map((z) => (
                                    <SelectItem key={z.value} value={z.value}>{z.label}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label>Vertical</Label>
                              <Select value={newSearch.vertical} onValueChange={(v) => setNewSearch({ ...newSearch, vertical: v })}>
                                <SelectTrigger data-testid="select-new-vertical">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {VERTICALS.map((v) => (
                                    <SelectItem key={v} value={v}>{v.toUpperCase()}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={newSearch.alsoOnRootHome}
                              onCheckedChange={(c) => setNewSearch({ ...newSearch, alsoOnRootHome: c })}
                              data-testid="switch-new-also-root"
                            />
                            <Label className="text-sm">Also show on Main Homepage</Label>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <Label>Start Date</Label>
                              <Input
                                type="date"
                                value={newSearch.startDate}
                                onChange={(e) => setNewSearch({ ...newSearch, startDate: e.target.value })}
                                data-testid="input-new-start-date"
                              />
                            </div>
                            <div>
                              <Label>End Date (optional)</Label>
                              <Input
                                type="date"
                                value={newSearch.endDate}
                                onChange={(e) => setNewSearch({ ...newSearch, endDate: e.target.value })}
                                data-testid="input-new-end-date"
                              />
                            </div>
                          </div>
                          <Button
                            onClick={() => createMutation.mutate(newSearch)}
                            disabled={!newSearch.name || !newSearch.url || createMutation.isPending}
                            className="w-full"
                            data-testid="button-submit-create"
                          >
                            {createMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                            Create Popular Search
                          </Button>
                        </div>
                      </ScrollArea>
                    </DialogContent>
                  </Dialog>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4 md:p-6 pt-0 md:pt-0">
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : searches.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No popular searches found</p>
              ) : (
                <div className="space-y-3">
                  {searches.map((search) => (
                    <Card key={search.id} className="p-3 md:p-4" data-testid={`row-search-${search.id}`}>
                      <div className="flex flex-col gap-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{search.name}</p>
                            <p className="text-xs text-muted-foreground truncate">{search.url}</p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Dialog open={editingSearch?.id === search.id} onOpenChange={(o) => !o && setEditingSearch(null)}>
                              <DialogTrigger asChild>
                                <Button size="icon" variant="ghost" onClick={() => setEditingSearch(search)} data-testid={`button-edit-${search.id}`}>
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="max-w-[95vw] sm:max-w-md max-h-[90vh] overflow-hidden flex flex-col">
                                <DialogHeader>
                                  <DialogTitle>Edit Popular Search</DialogTitle>
                                </DialogHeader>
                                {editingSearch && (
                                  <ScrollArea className="flex-1 pr-4">
                                    <div className="space-y-4 pb-4">
                                      <div>
                                        <Label>Display Name</Label>
                                        <Input
                                          value={editingSearch.name}
                                          onChange={(e) => setEditingSearch({ ...editingSearch, name: e.target.value })}
                                          data-testid="input-edit-name"
                                        />
                                      </div>
                                      <div>
                                        <Label>URL</Label>
                                        <Input
                                          value={editingSearch.url}
                                          onChange={(e) => setEditingSearch({ ...editingSearch, url: e.target.value })}
                                          data-testid="input-edit-url"
                                        />
                                      </div>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                          <Label>Zone</Label>
                                          <Select value={editingSearch.zone} onValueChange={(v) => setEditingSearch({ ...editingSearch, zone: v })}>
                                            <SelectTrigger>
                                              <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                              {ZONES.map((z) => (
                                                <SelectItem key={z.value} value={z.value}>{z.label}</SelectItem>
                                              ))}
                                            </SelectContent>
                                          </Select>
                                        </div>
                                        <div>
                                          <Label>Vertical</Label>
                                          <Select value={editingSearch.vertical || ""} onValueChange={(v) => setEditingSearch({ ...editingSearch, vertical: v })}>
                                            <SelectTrigger>
                                              <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                              {VERTICALS.map((v) => (
                                                <SelectItem key={v} value={v}>{v.toUpperCase()}</SelectItem>
                                              ))}
                                            </SelectContent>
                                          </Select>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <Switch
                                          checked={editingSearch.alsoOnRootHome}
                                          onCheckedChange={(c) => setEditingSearch({ ...editingSearch, alsoOnRootHome: c })}
                                          data-testid="switch-edit-also-root"
                                        />
                                        <Label className="text-sm">Also show on Main Homepage</Label>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <Switch
                                          checked={editingSearch.isActive}
                                          onCheckedChange={(c) => setEditingSearch({ ...editingSearch, isActive: c })}
                                          data-testid="switch-edit-active"
                                        />
                                        <Label className="text-sm">Active</Label>
                                      </div>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                          <Label>Start Date</Label>
                                          <Input
                                            type="date"
                                            value={editingSearch.startDate ? format(new Date(editingSearch.startDate), "yyyy-MM-dd") : ""}
                                            onChange={(e) => setEditingSearch({ ...editingSearch, startDate: e.target.value })}
                                            data-testid="input-edit-start-date"
                                          />
                                        </div>
                                        <div>
                                          <Label>End Date</Label>
                                          <Input
                                            type="date"
                                            value={editingSearch.endDate ? format(new Date(editingSearch.endDate), "yyyy-MM-dd") : ""}
                                            onChange={(e) => setEditingSearch({ ...editingSearch, endDate: e.target.value || "" })}
                                            data-testid="input-edit-end-date"
                                          />
                                        </div>
                                      </div>
                                      <Button
                                        onClick={() => updateMutation.mutate({ id: editingSearch.id, data: editingSearch })}
                                        disabled={updateMutation.isPending}
                                        className="w-full"
                                        data-testid="button-submit-edit"
                                      >
                                        {updateMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                                        Save Changes
                                      </Button>
                                    </div>
                                  </ScrollArea>
                                )}
                              </DialogContent>
                            </Dialog>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => deleteMutation.mutate(search.id)}
                              disabled={deleteMutation.isPending}
                              data-testid={`button-delete-${search.id}`}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className="text-xs">{ZONES.find((z) => z.value === search.zone)?.label || search.zone}</Badge>
                          {search.alsoOnRootHome && (
                            <Badge variant="secondary" className="text-xs">
                              <Home className="h-3 w-3 mr-1" />
                              +Homepage
                            </Badge>
                          )}
                          <Badge variant={search.isActive ? "default" : "secondary"} className="text-xs">
                            {search.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <MousePointerClick className="h-3 w-3" />
                            <span className="font-medium">{search.clicks || 0} clicks</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            <span>{search.startDate ? format(new Date(search.startDate), "MMM d, yyyy") : "N/A"}</span>
                            {search.endDate ? (
                              <span>to {format(new Date(search.endDate), "MMM d, yyyy")}</span>
                            ) : (
                              <span className="text-green-600">No expiration</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ai-generator" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="p-4 md:p-6">
              <div className="flex flex-col gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Sparkles className="h-5 w-5" />
                    AI-Generated Suggestions
                  </CardTitle>
                  <CardDescription className="text-sm">Generate trending search suggestions based on your inventory</CardDescription>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <Select value={selectedAiVertical} onValueChange={setSelectedAiVertical}>
                    <SelectTrigger className="w-full sm:w-[140px]" data-testid="select-ai-vertical">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {VERTICALS.map((v) => (
                        <SelectItem key={v} value={v}>{v.toUpperCase()}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={() => generateMutation.mutate(selectedAiVertical)}
                    disabled={generateMutation.isPending}
                    className="w-full sm:w-auto"
                    data-testid="button-generate-ai"
                  >
                    {generateMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4 mr-2" />
                    )}
                    Generate
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4 md:p-6 pt-0 md:pt-0">
              {isLoadingAi ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : aiSuggestions.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  No pending suggestions. Click Generate to create new ones.
                </p>
              ) : (
                <div className="space-y-3">
                  {aiSuggestions.map((suggestion) => (
                    <Card key={suggestion.id} className="p-3 md:p-4" data-testid={`card-suggestion-${suggestion.id}`}>
                      <div className="flex flex-col gap-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium">{suggestion.name}</span>
                              {suggestion.trendScore && (
                                <Badge variant="secondary" className="text-xs">
                                  <TrendingUp className="h-3 w-3 mr-1" />
                                  {suggestion.trendScore}
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                              <ExternalLink className="h-3 w-3 shrink-0" />
                              <span className="truncate">{suggestion.url}</span>
                            </p>
                          </div>
                        </div>
                        {suggestion.aiReasoning && (
                          <p className="text-xs text-muted-foreground">{suggestion.aiReasoning}</p>
                        )}
                        <div className="flex flex-col sm:flex-row gap-2">
                          <Dialog open={acceptOptions?.id === suggestion.id} onOpenChange={(o) => !o && setAcceptOptions(null)}>
                            <DialogTrigger asChild>
                              <Button
                                size="sm"
                                className="w-full sm:w-auto"
                                onClick={() => setAcceptOptions({
                                  id: suggestion.id,
                                  alsoOnRootHome: false,
                                  startDate: format(new Date(), "yyyy-MM-dd"),
                                  endDate: "",
                                })}
                                data-testid={`button-accept-${suggestion.id}`}
                              >
                                <Check className="h-4 w-4 mr-1" />
                                Accept
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-[95vw] sm:max-w-md max-h-[90vh] overflow-hidden flex flex-col">
                              <DialogHeader>
                                <DialogTitle>Accept Suggestion</DialogTitle>
                              </DialogHeader>
                              {acceptOptions && (
                                <ScrollArea className="flex-1 pr-4">
                                  <div className="space-y-4 pb-4">
                                    <p className="text-sm text-muted-foreground">
                                      This will add "{suggestion.name}" to the {suggestion.vertical.toUpperCase()} homepage.
                                    </p>
                                    <div className="flex items-center gap-2">
                                      <Switch
                                        checked={acceptOptions.alsoOnRootHome}
                                        onCheckedChange={(c) => setAcceptOptions({ ...acceptOptions, alsoOnRootHome: c })}
                                        data-testid="switch-accept-also-root"
                                      />
                                      <Label className="text-sm">Also show on Main Homepage</Label>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                      <div>
                                        <Label>Start Date</Label>
                                        <Input
                                          type="date"
                                          value={acceptOptions.startDate}
                                          onChange={(e) => setAcceptOptions({ ...acceptOptions, startDate: e.target.value })}
                                          data-testid="input-accept-start-date"
                                        />
                                      </div>
                                      <div>
                                        <Label>End Date (optional)</Label>
                                        <Input
                                          type="date"
                                          value={acceptOptions.endDate}
                                          onChange={(e) => setAcceptOptions({ ...acceptOptions, endDate: e.target.value })}
                                          data-testid="input-accept-end-date"
                                        />
                                      </div>
                                    </div>
                                    <Button
                                      onClick={() => acceptMutation.mutate({ id: suggestion.id, options: acceptOptions })}
                                      disabled={acceptMutation.isPending}
                                      className="w-full"
                                      data-testid="button-confirm-accept"
                                    >
                                      {acceptMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                                      Confirm Accept
                                    </Button>
                                  </div>
                                </ScrollArea>
                              )}
                            </DialogContent>
                          </Dialog>
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full sm:w-auto"
                            onClick={() => rejectMutation.mutate(suggestion.id)}
                            disabled={rejectMutation.isPending}
                            data-testid={`button-reject-${suggestion.id}`}
                          >
                            <X className="h-4 w-4 mr-1" />
                            Reject
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
