"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { 
  Plus, 
  Trash2, 
  Edit2, 
  Megaphone, 
  ExternalLink,
  Calendar,
  Target,
  Loader2,
  ArrowLeft,
  Image,
  Check,
  X,
  AlertCircle,
  Upload,
  RefreshCw,
  Sparkles,
  Link2,
  Wand2
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { AdminPageWrapper } from "@/components/admin/AdminPageWrapper";

interface AdZone {
  id: string;
  key: string;
  name: string;
  status: string;
  pagePattern: string | null;
  sizes: string | null;
}

const REQUIRED_CREATIVE_SIZES = [
  { width: 728, height: 90, name: "Leaderboard", description: "Desktop top banner" },
  { width: 320, height: 100, name: "Large Mobile Banner", description: "Mobile top banner" },
  { width: 320, height: 50, name: "Mobile Banner", description: "Mobile standard banner" },
  { width: 300, height: 600, name: "Half Page", description: "Desktop sidebar" },
  { width: 300, height: 250, name: "Medium Rectangle", description: "Inline content ads" },
  { width: 160, height: 600, name: "Wide Skyscraper", description: "Desktop sidebar" },
] as const;

const SIZE_TO_ZONE_MAPPING: Record<string, string[]> = {
  "728x90": ["search-top-banner", "detail-top-banner", "home-banner", "article-top-banner", "categories-top-banner", "dealers-top-banner", "saved-top-banner", "reviews-top-banner", "articles-top-banner", "vehiscore-top-banner", "manufacturer-top-banner"],
  "320x100": ["search-mobile-banner", "detail-mobile-banner", "mobile-top-banner"],
  "320x50": ["search-mobile-footer", "detail-mobile-footer", "mobile-banner"],
  "300x600": ["search-sidebar", "detail-sidebar", "sidebar-half-page"],
  "300x250": ["search-inline-card", "detail-sidebar-rectangle", "inline-rectangle"],
  "160x600": ["search-sidebar-skyscraper", "detail-sidebar-skyscraper", "sidebar-skyscraper"],
};

interface LineItem {
  id: string;
  name: string;
  advertiser: string | null;
  priority: number;
  startAt: string;
  endAt: string | null;
  status: string;
  zoneIds: string[] | null;
  targetVerticals: string[] | null;
}

interface Creative {
  id: string;
  lineItemId: string;
  fileUrl: string | null;
  width: number;
  height: number;
  clickUrl: string | null;
  auditStatus: string;
}

interface BannerDesignSpec {
  theme: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    backgroundColor: string;
    textColor: string;
  };
  banners: Array<{
    size: string;
    name: string;
    headline: string;
    subheadline: string | null;
    cta: string;
    layout: string;
    background: string;
    visualElements: string[];
  }>;
}

export default function CampaignsAdmin() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isCreating, setIsCreating] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<LineItem | null>(null);
  const [editZones, setEditZones] = useState<string[]>([]);
  const [editVerticals, setEditVerticals] = useState<string[]>([]);
  const [editStatus, setEditStatus] = useState("active");
  
  // Gemini Banner Designer state
  const [designerPrompt, setDesignerPrompt] = useState("");
  const [designerReferenceUrl, setDesignerReferenceUrl] = useState("");
  const [designSpec, setDesignSpec] = useState<BannerDesignSpec | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const { data: lineItemsData, isLoading: lineItemsLoading } = useQuery<{ lineItems: LineItem[] }>({
    queryKey: ["/api/admin/line-items"],
    queryFn: async () => {
      const res = await fetch("/api/admin/line-items", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch line items");
      return res.json();
    },
  });

  const { data: adZonesData } = useQuery<{ zones: AdZone[] }>({
    queryKey: ["/api/admin/ad-zones"],
    queryFn: async () => {
      const res = await fetch("/api/admin/ad-zones", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch ad zones");
      return res.json();
    },
  });

  const { data: creativesData } = useQuery<{ creatives: Creative[] }>({
    queryKey: ["/api/admin/creatives", editingCampaign?.id],
    queryFn: async () => {
      const res = await fetch(`/api/admin/creatives?campaignId=${editingCampaign?.id}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch creatives");
      return res.json();
    },
    enabled: !!editingCampaign?.id,
  });

  const lineItems = lineItemsData?.lineItems || [];
  const adZones = adZonesData?.zones || [];
  const creatives = creativesData?.creatives || [];

  const uploadedSizes = new Set(
    creatives.map((c) => `${c.width}x${c.height}`)
  );

  const getCreativeSizeStatus = () => {
    return REQUIRED_CREATIVE_SIZES.map((size) => {
      const sizeKey = `${size.width}x${size.height}`;
      const isUploaded = uploadedSizes.has(sizeKey);
      return { ...size, sizeKey, isUploaded };
    });
  };

  const creativeSizeStatus = getCreativeSizeStatus();
  const allSizesUploaded = creativeSizeStatus.every((s) => s.isUploaded);
  const uploadedCount = creativeSizeStatus.filter((s) => s.isUploaded).length;
  const missingSizes = creativeSizeStatus.filter((s) => !s.isUploaded);

  const getZoneRequiredSize = (zone: AdZone): string | null => {
    if (zone.sizes) {
      try {
        const parsed = JSON.parse(zone.sizes);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return `${parsed[0].width}x${parsed[0].height}`;
        }
      } catch {}
    }
    for (const [sizeKey, zoneKeys] of Object.entries(SIZE_TO_ZONE_MAPPING)) {
      if (zoneKeys.some((zk) => zone.key.includes(zk) || zone.key === zk)) {
        return sizeKey;
      }
    }
    if (zone.key === "vehiscore-top-banner") {
      return "728x90";
    }
    if (zone.key.includes("mobile") || zone.key.includes("320")) {
      return "320x100";
    }
    if (zone.key.includes("sidebar") && zone.key.includes("skyscraper")) {
      return "160x600";
    }
    if (zone.key.includes("sidebar") || zone.key.includes("300x600")) {
      return "300x600";
    }
    if (zone.key.includes("inline") || zone.key.includes("rectangle") || zone.key.includes("300x250")) {
      return "300x250";
    }
    return "728x90";
  };

  const isZoneEnabled = (zone: AdZone): boolean => {
    const requiredSize = getZoneRequiredSize(zone);
    if (!requiredSize) return true;
    return uploadedSizes.has(requiredSize);
  };

  const createCampaignMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch("/api/admin/line-items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create campaign");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/line-items"] });
      setIsCreating(false);
      toast({ title: "Campaign created successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateCampaignMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await fetch(`/api/admin/line-items/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update campaign");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/line-items"] });
      setEditingCampaign(null);
      toast({ title: "Campaign updated successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteCampaignMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/line-items/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete campaign");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/line-items"] });
      toast({ title: "Campaign deleted" });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteCreativeMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/creatives/${id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        console.error('[deleteCreative] Error:', errorData);
        throw new Error(errorData.error || "Failed to delete creative");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/creatives", editingCampaign?.id] });
      toast({ title: "Creative deleted" });
    },
    onError: (error: Error) => {
      console.error('[deleteCreative] Mutation error:', error);
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const uploadCreativeMutation = useMutation({
    mutationFn: async ({ size, file }: { size: string; file: File }) => {
      if (!editingCampaign) return;
      const [width, height] = size.split('x').map(Number);
      
      const formData = new FormData();
      formData.append('file', file);
      formData.append('lineItemId', editingCampaign.id);
      formData.append('width', width.toString());
      formData.append('height', height.toString());
      formData.append('name', `${editingCampaign.name} - ${size}`);

      const res = await fetch('/api/admin/creatives/upload', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      if (!res.ok) throw new Error('Failed to upload creative');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/creatives", editingCampaign?.id] });
      toast({ title: "Creative uploaded successfully" });
    },
    onError: (error: Error) => {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    }
  });

  const handleCreateSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const zoneIds = formData.getAll("zones") as string[];
    createCampaignMutation.mutate({
      name: formData.get("name"),
      advertiser: formData.get("advertiser"),
      zoneIds: zoneIds.length > 0 ? zoneIds : null,
      priority: parseInt(formData.get("priority") as string) || 5,
      startAt: new Date(formData.get("startAt") as string),
      endAt: formData.get("endAt") ? new Date(formData.get("endAt") as string) : null,
      status: "active",
    });
  };

  const handleSaveEdit = () => {
    if (!editingCampaign) return;
    updateCampaignMutation.mutate({
      id: editingCampaign.id,
      data: {
        zoneIds: editZones.length > 0 ? editZones : null,
        targetVerticals: editVerticals.length > 0 ? editVerticals : null,
        status: editStatus,
      },
    });
  };

  const openEditDialog = (campaign: LineItem) => {
    setEditingCampaign(campaign);
    setEditZones(campaign.zoneIds || []);
    setEditVerticals(campaign.targetVerticals || []);
    setEditStatus(campaign.status || "active");
  };

  const verticals = [
    { id: "rv", label: "RVs" },
    { id: "boat", label: "Boats" },
    { id: "auto", label: "Autos" },
    { id: "cycle", label: "Motorcycles" },
    { id: "atv", label: "ATVs" },
    { id: "snowmobile", label: "Snowmobiles" },
  ];

  const handleGenerateBanners = async () => {
    if (!designerPrompt.trim()) {
      toast({ title: "Please enter a design prompt", variant: "destructive" });
      return;
    }
    
    setIsGenerating(true);
    setDesignSpec(null);
    
    try {
      const res = await fetch("/api/admin/creatives/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          prompt: designerPrompt,
          referenceUrl: designerReferenceUrl || undefined,
          campaignName: editingCampaign?.name,
        }),
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate designs");
      }
      
      setDesignSpec(data.designSpec);
      toast({ title: "Banner designs generated!", description: "Review the AI-generated specifications below." });
    } catch (error: any) {
      toast({ title: "Generation failed", description: error.message, variant: "destructive" });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <AdminPageWrapper>
      <div className="flex-1 bg-background">
        <div className="border-b">
          <div className="px-6 py-4">
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Megaphone className="h-6 w-6" />
              Campaigns
            </h1>
            <p className="text-sm text-muted-foreground">Manage advertising campaigns and schedules</p>
          </div>
        </div>

        <div className="px-6 py-6 space-y-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Active Campaigns</CardTitle>
                <CardDescription>Create and manage advertising campaigns</CardDescription>
              </div>
              <Dialog open={isCreating} onOpenChange={setIsCreating}>
                <Button onClick={() => setIsCreating(true)} data-testid="button-create-campaign">
                  <Plus className="w-4 h-4 mr-2" />
                  New Campaign
                </Button>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>Create Campaign</DialogTitle>
                    <DialogDescription>Create a new advertising campaign</DialogDescription>
                  </DialogHeader>
                  <form className="space-y-4" onSubmit={handleCreateSubmit}>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Campaign Name</label>
                      <Input name="name" required placeholder="Summer Sale 2025" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Advertiser</label>
                      <Input name="advertiser" required placeholder="Acme RV Sales" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Ad Zones</label>
                      <select name="zones" multiple className="w-full px-3 py-2 border rounded-md" size={3}>
                        {adZones.filter((z) => z.status === "active").map((zone) => (
                          <option key={zone.id} value={zone.id}>
                            {zone.name}
                          </option>
                        ))}
                      </select>
                      <p className="text-xs text-muted-foreground">Hold Ctrl/Cmd to select multiple</p>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Priority (1-10)</label>
                      <Input name="priority" type="number" min="1" max="10" defaultValue="5" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Start Date</label>
                        <Input
                          name="startAt"
                          type="datetime-local"
                          required
                          defaultValue={new Date().toISOString().slice(0, 16)}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">End Date</label>
                        <Input name="endAt" type="datetime-local" />
                      </div>
                    </div>
                    <Button type="submit" className="w-full" disabled={createCampaignMutation.isPending}>
                      {createCampaignMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Create Campaign
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>
            </div>
          </CardHeader>
          <CardContent>
            {lineItemsLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : lineItems.length === 0 ? (
              <div className="text-center py-12">
                <Megaphone className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-lg font-medium mb-2">No campaigns yet</p>
                <p className="text-sm text-muted-foreground">Create your first advertising campaign</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campaign</TableHead>
                    <TableHead>Advertiser</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Schedule</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lineItems.map((item) => (
                    <TableRow key={item.id} data-testid={`campaign-row-${item.id}`}>
                      <TableCell className="font-medium">{item.name}</TableCell>
                      <TableCell>{item.advertiser || "-"}</TableCell>
                      <TableCell>{item.priority}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(item.startAt).toLocaleDateString()}
                        {item.endAt && ` - ${new Date(item.endAt).toLocaleDateString()}`}
                      </TableCell>
                      <TableCell>
                        <Badge variant={item.status === "active" ? "default" : "secondary"}>
                          {item.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditDialog(item)}
                            data-testid={`button-edit-campaign-${item.id}`}
                          >
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (confirm(`Delete campaign "${item.name}"?`)) {
                                deleteCampaignMutation.mutate(item.id);
                              }
                            }}
                            data-testid={`button-delete-campaign-${item.id}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Edit Campaign Dialog */}
        <Dialog open={!!editingCampaign} onOpenChange={(open) => !open && setEditingCampaign(null)}>
          <DialogContent 
            className="flex flex-col"
            style={{ 
              width: '95vw', 
              maxWidth: '1400px', 
              height: '90vh',
              maxHeight: '90vh'
            }}
          >
            <DialogHeader className="flex-shrink-0">
              <DialogTitle>Edit Campaign: {editingCampaign?.name}</DialogTitle>
              <DialogDescription>Manage campaign settings, targeting, and creatives</DialogDescription>
            </DialogHeader>

            {editingCampaign && (
              <Tabs defaultValue="settings" className="flex-1 flex flex-col min-h-0">
                <TabsList className="flex-shrink-0 grid w-full grid-cols-4 mb-4">
                  <TabsTrigger value="settings" data-testid="tab-settings">
                    Settings
                  </TabsTrigger>
                  <TabsTrigger value="verticals" data-testid="tab-verticals">
                    Verticals ({editVerticals.length || "All"})
                  </TabsTrigger>
                  <TabsTrigger value="zones" data-testid="tab-zones">
                    Ad Zones ({editZones.length})
                  </TabsTrigger>
                  <TabsTrigger value="creatives" data-testid="tab-creatives">
                    Creatives ({creatives.length})
                  </TabsTrigger>
                </TabsList>

                <div className="flex-1 overflow-y-auto min-h-0">
                  <TabsContent value="settings" className="mt-0 h-full">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-muted/50 rounded-lg">
                      <div>
                        <p className="text-sm text-muted-foreground">Advertiser</p>
                        <p className="font-medium">{editingCampaign.advertiser || "-"}</p>
                      </div>
                      <div>
                        <label className="text-sm text-muted-foreground">Status</label>
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value)}
                          className="w-full mt-1 px-3 py-2 border rounded-md bg-background"
                          data-testid="select-campaign-status"
                        >
                          <option value="active">Active</option>
                          <option value="paused">Paused</option>
                          <option value="completed">Completed</option>
                        </select>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Schedule</p>
                        <p className="font-medium">
                          {new Date(editingCampaign.startAt).toLocaleDateString()}
                          {editingCampaign.endAt && ` - ${new Date(editingCampaign.endAt).toLocaleDateString()}`}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">Priority</p>
                        <p className="font-medium">{editingCampaign.priority}</p>
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="verticals" className="mt-0 h-full">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-lg font-semibold">Vertical Targeting</h3>
                          <p className="text-sm text-muted-foreground">
                            Select which verticals this campaign should appear on. Leave empty to show on all verticals.
                          </p>
                        </div>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => setEditVerticals(editVerticals.length === verticals.length ? [] : verticals.map(v => v.id))}
                        >
                          {editVerticals.length === verticals.length ? "Clear All" : "Select All"}
                        </Button>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {verticals.map((vertical) => (
                          <label
                            key={vertical.id}
                            className={`flex items-center gap-3 p-4 border rounded-lg cursor-pointer transition-colors ${
                              editVerticals.includes(vertical.id)
                                ? "bg-primary/10 border-primary"
                                : "hover:bg-muted"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={editVerticals.includes(vertical.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setEditVerticals([...editVerticals, vertical.id]);
                                } else {
                                  setEditVerticals(editVerticals.filter((v) => v !== vertical.id));
                                }
                              }}
                              className="sr-only"
                            />
                            <Target className="w-5 h-5 flex-shrink-0" />
                            <span className="font-medium">{vertical.label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="zones" className="mt-0 h-full">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-lg font-semibold">Ad Zone Assignment</h3>
                          <p className="text-sm text-muted-foreground">
                            Choose where this campaign's ads will be displayed across the site.
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => setEditZones([])}
                          >
                            Clear All
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => setEditZones(adZones.filter(z => isZoneEnabled(z)).map(z => z.id))}
                          >
                            Select All Available
                          </Button>
                        </div>
                      </div>

                      {!allSizesUploaded && (
                        <div className="p-3 rounded-md bg-amber-50 border border-amber-200 dark:bg-amber-950/30 dark:border-amber-800 flex items-start gap-2">
                          <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                          <div>
                            <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                              Some zones are disabled due to missing creative sizes
                            </p>
                            <p className="text-xs text-amber-600 dark:text-amber-500 mt-1">
                              Upload the required creative sizes in the Creatives tab to enable all zones.
                            </p>
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                        {adZones.map((zone) => {
                          const zoneEnabled = isZoneEnabled(zone);
                          const requiredSize = getZoneRequiredSize(zone);
                          return (
                            <label
                              key={zone.id}
                              className={`flex items-center gap-2 px-3 py-2 border rounded-md transition-colors text-sm ${
                                !zoneEnabled
                                  ? "opacity-50 cursor-not-allowed bg-muted/50"
                                  : editZones.includes(zone.id)
                                    ? "bg-primary/10 border-primary cursor-pointer"
                                    : "hover:bg-muted cursor-pointer"
                              }`}
                              title={!zoneEnabled ? `Requires ${requiredSize} creative` : undefined}
                            >
                              <input
                                type="checkbox"
                                checked={editZones.includes(zone.id)}
                                disabled={!zoneEnabled}
                                onChange={(e) => {
                                  if (!zoneEnabled) return;
                                  if (e.target.checked) {
                                    setEditZones([...editZones, zone.id]);
                                  } else {
                                    setEditZones(editZones.filter((z) => z !== zone.id));
                                  }
                                }}
                                className="sr-only"
                              />
                              <div className="flex items-center gap-2 flex-1">
                                <span className={!zoneEnabled ? "text-muted-foreground" : ""}>{zone.name}</span>
                                {!zoneEnabled && (
                                  <Badge variant="outline" className="text-xs text-red-600 border-red-300 dark:text-red-400 dark:border-red-700">
                                    {requiredSize}
                                  </Badge>
                                )}
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="creatives" className="mt-0 h-full">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-lg font-semibold flex items-center gap-2">
                            <Image className="w-5 h-5" />
                            Campaign Creatives
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            Generate banners with AI or upload your own.
                          </p>
                        </div>
                      </div>

                      <Card className="border-primary/20 bg-gradient-to-r from-primary/5 to-transparent">
                        <CardHeader className="pb-3">
                          <CardTitle className="text-base flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-primary" />
                            AI Banner Designer
                          </CardTitle>
                          <CardDescription>
                            Describe your banner design and optionally provide a reference URL for inspiration.
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="space-y-2">
                            <Label htmlFor="designPrompt">Design Prompt</Label>
                            <Textarea
                              id="designPrompt"
                              placeholder="e.g., Create a modern, eye-catching banner for an RV summer sale. Use blue and orange colors, feature outdoor adventure imagery, and emphasize 'Up to 30% Off' with a strong call-to-action."
                              value={designerPrompt}
                              onChange={(e) => setDesignerPrompt(e.target.value)}
                              className="min-h-[80px] resize-none"
                              data-testid="input-designer-prompt"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="referenceUrl" className="flex items-center gap-2">
                              <Link2 className="w-3 h-3" />
                              Reference URL (optional)
                            </Label>
                            <Input
                              id="referenceUrl"
                              placeholder="https://example.com/inspiration-image.jpg"
                              value={designerReferenceUrl}
                              onChange={(e) => setDesignerReferenceUrl(e.target.value)}
                              data-testid="input-designer-reference-url"
                            />
                          </div>
                          <Button 
                            onClick={handleGenerateBanners} 
                            disabled={isGenerating || !designerPrompt.trim()}
                            className="w-full"
                            data-testid="button-generate-banners"
                          >
                            {isGenerating ? (
                              <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                Generating Designs...
                              </>
                            ) : (
                              <>
                                <Wand2 className="w-4 h-4 mr-2" />
                                Generate Banner Designs
                              </>
                            )}
                          </Button>

                          {designSpec && (
                            <div className="mt-4 space-y-4">
                              <div className="flex items-center gap-2 text-sm font-medium text-green-600 dark:text-green-400">
                                <Check className="w-4 h-4" />
                                Design specifications generated!
                              </div>
                              
                              <div className="p-3 rounded-lg border bg-muted/30">
                                <h4 className="text-sm font-semibold mb-2">Theme Colors</h4>
                                <div className="flex gap-2 flex-wrap">
                                  {Object.entries(designSpec.theme).map(([key, color]) => (
                                    <div key={key} className="flex items-center gap-1.5">
                                      <div 
                                        className="w-5 h-5 rounded border" 
                                        style={{ backgroundColor: color }}
                                      />
                                      <span className="text-xs text-muted-foreground">{key.replace('Color', '')}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              <div className="space-y-3">
                                <h4 className="text-sm font-semibold">Banner Specifications</h4>
                                <div className="grid gap-3">
                                  {designSpec.banners.map((banner) => (
                                    <div key={banner.size} className="p-3 rounded-lg border bg-card">
                                      <div className="flex items-center justify-between mb-2">
                                        <Badge variant="secondary">{banner.size}</Badge>
                                        <span className="text-xs text-muted-foreground">{banner.name}</span>
                                      </div>
                                      <div className="space-y-1 text-sm">
                                        <p><span className="font-medium">Headline:</span> {banner.headline}</p>
                                        {banner.subheadline && (
                                          <p><span className="font-medium">Subheadline:</span> {banner.subheadline}</p>
                                        )}
                                        <p><span className="font-medium">CTA:</span> {banner.cta}</p>
                                        <p className="text-xs text-muted-foreground">{banner.layout}</p>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              <p className="text-xs text-muted-foreground">
                                Use these specifications to create your banners, then upload them below.
                              </p>
                            </div>
                          )}
                        </CardContent>
                      </Card>

                      <div className="relative">
                        <div className="absolute inset-0 flex items-center">
                          <span className="w-full border-t" />
                        </div>
                        <div className="relative flex justify-center text-xs uppercase">
                          <span className="bg-background px-2 text-muted-foreground">Or upload existing banners</span>
                        </div>
                      </div>

                      <div className={`p-4 rounded-lg border ${allSizesUploaded ? 'bg-green-50 border-green-200 dark:bg-green-950/30 dark:border-green-800' : 'bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-800'}`}>
                        <div className="flex items-center gap-2 mb-3">
                          {allSizesUploaded ? (
                            <>
                              <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
                                <Check className="w-4 h-4 text-white" />
                              </div>
                              <span className="font-semibold text-green-700 dark:text-green-400">All 6 required sizes uploaded</span>
                            </>
                          ) : (
                            <>
                              <AlertCircle className="w-6 h-6 text-amber-600 dark:text-amber-400" />
                              <span className="font-semibold text-amber-700 dark:text-amber-400">
                                {uploadedCount} of 6 required sizes uploaded
                              </span>
                            </>
                          )}
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                          {creativeSizeStatus.map((size) => {
                            const existingCreative = creatives.find(c => `${c.width}x${c.height}` === size.sizeKey);
                            return (
                              <Card key={size.sizeKey} className={`relative overflow-hidden border-2 ${size.isUploaded ? 'border-green-200 bg-green-50/30' : 'border-dashed border-muted-foreground/20'}`}>
                                <div className="p-3">
                                  <div className="flex items-center justify-between mb-2">
                                    <span className="text-xs font-bold">{size.sizeKey}</span>
                                    {size.isUploaded ? (
                                      <Check className="w-3 h-3 text-green-600" />
                                    ) : (
                                      <AlertCircle className="w-3 h-3 text-amber-500" />
                                    )}
                                  </div>
                                  
                                  {existingCreative ? (
                                    <div className="space-y-2">
                                      <div className="aspect-video relative bg-white rounded border overflow-hidden">
                                        <img 
                                          src={existingCreative.fileUrl || ''} 
                                          alt={size.sizeKey}
                                          className="w-full h-full object-contain"
                                        />
                                      </div>
                                      <div className="flex gap-1">
                                        <Button 
                                          variant="outline" 
                                          size="sm" 
                                          className="flex-1 h-7 text-[10px]"
                                          disabled={deleteCreativeMutation.isPending || uploadCreativeMutation.isPending}
                                          data-testid={`button-swap-creative-${size.sizeKey}`}
                                          onClick={() => {
                                            const input = document.createElement('input');
                                            input.type = 'file';
                                            input.accept = 'image/*';
                                            input.onchange = async (e) => {
                                              const file = (e.target as HTMLInputElement).files?.[0];
                                              if (file && confirm(`Replace the ${size.sizeKey} creative?`)) {
                                                try {
                                                  const deleteRes = await fetch(`/api/admin/creatives/${existingCreative.id}`, {
                                                    method: 'DELETE',
                                                    headers: { 'Content-Type': 'application/json' },
                                                    credentials: 'include',
                                                  });
                                                  if (!deleteRes.ok) {
                                                    const err = await deleteRes.json().catch(() => ({}));
                                                    throw new Error(err.error || 'Failed to delete');
                                                  }
                                                  queryClient.invalidateQueries({ queryKey: ["/api/admin/creatives", editingCampaign?.id] });
                                                  uploadCreativeMutation.mutate({ size: size.sizeKey, file });
                                                } catch (err: any) {
                                                  console.error('[Swap] Error:', err);
                                                  toast({ title: 'Swap failed', description: err.message, variant: 'destructive' });
                                                }
                                              }
                                            };
                                            input.click();
                                          }}
                                        >
                                          <RefreshCw className="w-3 h-3 mr-1" />
                                          Swap
                                        </Button>
                                        <Button 
                                          variant="ghost" 
                                          size="sm" 
                                          className="h-7 w-7 p-0 text-red-500 hover:text-red-600 hover:bg-red-50"
                                          disabled={deleteCreativeMutation.isPending}
                                          data-testid={`button-delete-creative-${size.sizeKey}`}
                                          onClick={async () => {
                                            if (confirm(`Delete the ${size.sizeKey} creative?`)) {
                                              try {
                                                const res = await fetch(`/api/admin/creatives/${existingCreative.id}`, {
                                                  method: 'DELETE',
                                                  headers: { 'Content-Type': 'application/json' },
                                                  credentials: 'include',
                                                });
                                                if (!res.ok) {
                                                  const err = await res.json().catch(() => ({}));
                                                  throw new Error(err.error || 'Failed to delete creative');
                                                }
                                                queryClient.invalidateQueries({ queryKey: ["/api/admin/creatives", editingCampaign?.id] });
                                                toast({ title: 'Creative deleted' });
                                              } catch (err: any) {
                                                console.error('[Delete] Error:', err);
                                                toast({ title: 'Error', description: err.message, variant: 'destructive' });
                                              }
                                            }
                                          }}
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="aspect-video flex flex-col items-center justify-center border border-dashed rounded bg-muted/20">
                                      <Button 
                                        variant="ghost" 
                                        size="sm" 
                                        className="h-full w-full flex-col gap-1 hover:bg-primary/5"
                                        onClick={() => {
                                          const input = document.createElement('input');
                                          input.type = 'file';
                                          input.accept = 'image/*';
                                          input.onchange = (e) => {
                                            const file = (e.target as HTMLInputElement).files?.[0];
                                            if (file) uploadCreativeMutation.mutate({ size: size.sizeKey, file });
                                          };
                                          input.click();
                                        }}
                                      >
                                        <Upload className="w-4 h-4 text-muted-foreground" />
                                        <span className="text-[10px] text-muted-foreground">Upload</span>
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              </Card>
                            );
                          })}
                        </div>
                      </div>

                    </div>
                  </TabsContent>
                </div>

                <div className="flex-shrink-0 flex justify-end gap-3 pt-4 border-t mt-4">
                  <Button variant="outline" onClick={() => setEditingCampaign(null)}>
                    Cancel
                  </Button>
                  <Button onClick={handleSaveEdit} disabled={updateCampaignMutation.isPending}>
                    {updateCampaignMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    Save Changes
                  </Button>
                </div>
              </Tabs>
            )}
          </DialogContent>
        </Dialog>
        </div>
      </div>
    </AdminPageWrapper>
  );
}
