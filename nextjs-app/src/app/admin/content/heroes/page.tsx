"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Pencil, Trash2, Eye, EyeOff, Image as ImageIcon, ExternalLink, Database } from "lucide-react";

interface HeroSection {
  id: string;
  pageSlug: string;
  pageName: string;
  component: string | null;
  title: string;
  subtitle: string | null;
  badgeText: string | null;
  badgeIcon: string | null;
  badgeVariant: string | null;
  buttonText: string | null;
  buttonAction: string | null;
  backgroundImage: string | null;
  backgroundColor: string | null;
  height: string | null;
  enabled: boolean;
  displayOrder: number;
  updatedAt: string;
  createdAt: string;
}

const COMPONENT_OPTIONS = [
  { value: "MainHero", label: "MainHero" },
  { value: "VideoHero", label: "VideoHero" },
  { value: "InlineHero", label: "InlineHero" },
  { value: "HeroAdSection", label: "HeroAdSection" },
];

const BADGE_ICONS = [
  { value: "none", label: "None" },
  { value: "Sparkles", label: "Sparkles" },
  { value: "Star", label: "Star" },
  { value: "Building2", label: "Building" },
  { value: "ShoppingCart", label: "Shopping Cart" },
  { value: "Phone", label: "Phone" },
  { value: "Map", label: "Map" },
  { value: "Info", label: "Info" },
  { value: "HelpCircle", label: "Help" },
  { value: "DollarSign", label: "Dollar" },
];

const HEIGHT_OPTIONS = [
  { value: "informational", label: "Informational (Standard)", description: "Fixed height: 100px mobile / 300px desktop. Content is vertically centered." },
  { value: "home", label: "Home (Larger)", description: "Fixed height: 100px mobile / 300px desktop. Use for home pages with search cards." },
  { value: "auto", label: "Auto (Content-based)", description: "Height expands to fit content with padding. Best for long titles or multiple buttons." },
];

const BADGE_VARIANTS = [
  { value: "default", label: "Default (White/Transparent)" },
  { value: "scout", label: "Scout (Orange Gradient)" },
  { value: "custom", label: "Custom" },
];

const MAIN_HERO_BADGE_VARIANTS = [
  { value: "scout", label: "Scout (Orange Gradient)", description: "Bold orange gradient badge - reserved for Scout branding" },
  { value: "standard", label: "Standard (Frosted Glass)", description: "Clean white semi-transparent badge with subtle border" },
];

const DEFAULT_HERO_BACKGROUND_COLOR = "hsl(206, 80%, 39%)";

const DEFAULT_HERO_PAGES = [
  { pageSlug: "sell", pageName: "Sell Your Vehicle" },
  { pageSlug: "reviews", pageName: "Reviews & Ratings" },
  { pageSlug: "for-dealers", pageName: "For Dealers" },
  { pageSlug: "contact", pageName: "Contact Us" },
  { pageSlug: "resources", pageName: "Resources" },
  { pageSlug: "how-it-works", pageName: "How It Works" },
  { pageSlug: "buyers-guide", pageName: "Buyers Guide" },
  { pageSlug: "vehiscore", pageName: "Vehiscore Matching" },
  { pageSlug: "accessories", pageName: "Accessories" },
  { pageSlug: "explore", pageName: "Explore Vehicles" },
  { pageSlug: "dealers", pageName: "Find a Dealer" },
];

function getPreviewUrl(pageSlug: string): string {
  const verticals = ["rv", "boat", "auto", "cycle", "atv", "snowmobile"];
  
  for (const vertical of verticals) {
    if (pageSlug === `${vertical}-home`) {
      return `/${vertical}`;
    }
    if (pageSlug === `${vertical}-accessories`) {
      return `/${vertical}/accessories`;
    }
    if (pageSlug === `${vertical}-buyers-guide`) {
      return `/${vertical}/buyers-guide`;
    }
    if (pageSlug === `${vertical}-reviews`) {
      return `/${vertical}/reviews`;
    }
    if (pageSlug === `${vertical}-explore`) {
      return `/${vertical}/explore`;
    }
    if (pageSlug === `${vertical}-dealers`) {
      return `/${vertical}/dealers`;
    }
  }
  
  return `/${pageSlug}`;
}

export default function HeroSectionsAdmin() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingHero, setEditingHero] = useState<HeroSection | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [showSeedDialog, setShowSeedDialog] = useState(false);
  const [formData, setFormData] = useState({
    pageSlug: "",
    pageName: "",
    component: "MainHero",
    title: "",
    subtitle: "",
    badgeText: "",
    badgeIcon: "none",
    badgeVariant: "default",
    buttonText: "",
    buttonAction: "",
    backgroundImage: "",
    backgroundColor: "hsl(206,80%,39%)",
    height: "informational",
    enabled: true,
    displayOrder: 0,
  });

  const { data, isLoading } = useQuery<{ heroes: HeroSection[] }>({
    queryKey: ["/api/admin/heroes"],
    queryFn: async () => {
      const res = await fetch("/api/admin/heroes");
      if (!res.ok) throw new Error("Failed to fetch heroes");
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const res = await fetch("/api/admin/heroes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to create");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/heroes"] });
      setIsCreating(false);
      resetForm();
      toast({ title: "Created", description: "Hero section created successfully" });
    },
    onError: (error: Error) => {
      toast({ variant: "destructive", title: "Error", description: error.message });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<HeroSection> }) => {
      const res = await fetch("/api/admin/heroes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...data }),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/heroes"] });
      setEditingHero(null);
      resetForm();
      toast({ title: "Updated", description: "Hero section updated successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to update hero section" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/heroes?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/heroes"] });
      toast({ title: "Deleted", description: "Hero section deleted" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to delete" });
    },
  });

  const seedMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/heroes/seed", { method: "POST" });
      if (!res.ok) throw new Error("Failed to seed");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/heroes"] });
      setShowSeedDialog(false);
      toast({ title: "Seeded", description: `${data.count} hero sections seeded successfully` });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to seed hero sections" });
    },
  });

  const resetForm = () => {
    setFormData({
      pageSlug: "",
      pageName: "",
      component: "MainHero",
      title: "",
      subtitle: "",
      badgeText: "",
      badgeIcon: "none",
      badgeVariant: "scout",
      buttonText: "",
      buttonAction: "",
      backgroundImage: "",
      backgroundColor: DEFAULT_HERO_BACKGROUND_COLOR,
      height: "informational",
      enabled: true,
      displayOrder: 0,
    });
  };

  const handleEdit = (hero: HeroSection) => {
    setEditingHero(hero);
    const isMainHeroComponent = hero.component === "MainHero";
    let badgeVariantValue = hero.badgeVariant || "scout";
    if (isMainHeroComponent && badgeVariantValue === "default") {
      badgeVariantValue = "standard";
    }
    setFormData({
      pageSlug: hero.pageSlug,
      pageName: hero.pageName,
      component: hero.component || "MainHero",
      title: hero.title,
      subtitle: hero.subtitle || "",
      badgeText: hero.badgeText || "",
      badgeIcon: hero.badgeIcon || "none",
      badgeVariant: badgeVariantValue,
      buttonText: hero.buttonText || "",
      buttonAction: hero.buttonAction || "",
      backgroundImage: hero.backgroundImage || "",
      backgroundColor: hero.backgroundColor || DEFAULT_HERO_BACKGROUND_COLOR,
      height: hero.height || "informational",
      enabled: hero.enabled,
      displayOrder: hero.displayOrder,
    });
  };

  const handleSubmit = () => {
    if (editingHero) {
      updateMutation.mutate({ id: editingHero.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const toggleEnabled = (hero: HeroSection) => {
    updateMutation.mutate({ id: hero.id, data: { enabled: !hero.enabled } });
  };

  const heroes = data?.heroes || [];

  const titleCharLimit = 60;
  const subtitleCharLimit = 150;
  const badgeCharLimit = 30;
  const buttonCharLimit = 25;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Hero Sections</h1>
          <p className="text-muted-foreground">
            Manage hero section content across all pages
          </p>
        </div>
        <div className="flex gap-2">
          <Dialog open={showSeedDialog} onOpenChange={setShowSeedDialog}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="button-seed-heroes">
                <Database className="w-4 h-4 mr-2" />
                Seed Defaults
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Seed Default Hero Sections</DialogTitle>
              </DialogHeader>
              <p className="text-muted-foreground">
                This will create hero sections with default content for all standard pages.
                Existing entries with the same page slug will be skipped.
              </p>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowSeedDialog(false)}>Cancel</Button>
                <Button 
                  onClick={() => seedMutation.mutate()} 
                  disabled={seedMutation.isPending}
                  data-testid="button-confirm-seed"
                >
                  {seedMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Seed Heroes
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog open={isCreating} onOpenChange={(open) => { setIsCreating(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-hero">
                <Plus className="w-4 h-4 mr-2" />
                Add Hero
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Hero Section</DialogTitle>
              </DialogHeader>
              <HeroForm 
                formData={formData} 
                setFormData={setFormData}
                titleCharLimit={titleCharLimit}
                subtitleCharLimit={subtitleCharLimit}
                badgeCharLimit={badgeCharLimit}
                buttonCharLimit={buttonCharLimit}
              />
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsCreating(false)}>Cancel</Button>
                <Button 
                  onClick={handleSubmit} 
                  disabled={createMutation.isPending || !formData.pageSlug || !formData.title}
                  data-testid="button-save-hero"
                >
                  {createMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                  Create
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : heroes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground mb-4">No hero sections configured yet.</p>
            <Button onClick={() => setShowSeedDialog(true)} variant="outline">
              <Database className="w-4 h-4 mr-2" />
              Seed Default Content
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>All Hero Sections</CardTitle>
            <CardDescription>{heroes.length} hero sections configured</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Page</TableHead>
                  <TableHead>Component</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Badge</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {heroes.map((hero) => (
                  <TableRow key={hero.id} data-testid={`row-hero-${hero.pageSlug}`}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{hero.pageName}</div>
                        <div className="text-xs text-muted-foreground">{getPreviewUrl(hero.pageSlug)}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs font-mono">
                        {hero.component || "MainHero"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="max-w-xs truncate">{hero.title}</div>
                      {hero.subtitle && (
                        <div className="text-xs text-muted-foreground truncate max-w-xs">{hero.subtitle}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      {hero.badgeText ? (
                        <Badge variant="secondary">{hero.badgeText}</Badge>
                      ) : (
                        <span className="text-muted-foreground text-xs">None</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleEnabled(hero)}
                        className={hero.enabled ? "text-green-600" : "text-muted-foreground"}
                        data-testid={`button-toggle-${hero.pageSlug}`}
                      >
                        {hero.enabled ? (
                          <><Eye className="w-4 h-4 mr-1" /> Active</>
                        ) : (
                          <><EyeOff className="w-4 h-4 mr-1" /> Hidden</>
                        )}
                      </Button>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => window.open(getPreviewUrl(hero.pageSlug), "_blank")}
                          title={getPreviewUrl(hero.pageSlug)}
                          data-testid={`button-preview-${hero.pageSlug}`}
                        >
                          <ExternalLink className="w-4 h-4" />
                        </Button>
                        <Dialog open={editingHero?.id === hero.id} onOpenChange={(open) => { if (!open) { setEditingHero(null); resetForm(); } }}>
                          <DialogTrigger asChild>
                            <Button variant="ghost" size="icon" onClick={() => handleEdit(hero)} data-testid={`button-edit-${hero.pageSlug}`}>
                              <Pencil className="w-4 h-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                            <DialogHeader>
                              <DialogTitle>Edit Hero: {hero.pageName}</DialogTitle>
                            </DialogHeader>
                            <HeroForm 
                              formData={formData} 
                              setFormData={setFormData}
                              titleCharLimit={titleCharLimit}
                              subtitleCharLimit={subtitleCharLimit}
                              badgeCharLimit={badgeCharLimit}
                              buttonCharLimit={buttonCharLimit}
                              isEditing
                            />
                            <DialogFooter>
                              <Button variant="outline" onClick={() => { setEditingHero(null); resetForm(); }}>Cancel</Button>
                              <Button 
                                onClick={handleSubmit} 
                                disabled={updateMutation.isPending}
                                data-testid="button-save-hero"
                              >
                                {updateMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                                Save Changes
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          onClick={() => deleteMutation.mutate(hero.id)}
                          data-testid={`button-delete-${hero.pageSlug}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

interface HeroFormData {
  pageSlug: string;
  pageName: string;
  component: string;
  title: string;
  subtitle: string;
  badgeText: string;
  badgeIcon: string;
  badgeVariant: string;
  buttonText: string;
  buttonAction: string;
  backgroundImage: string;
  backgroundColor: string;
  height: string;
  enabled: boolean;
  displayOrder: number;
}

interface HeroFormProps {
  formData: HeroFormData;
  setFormData: React.Dispatch<React.SetStateAction<HeroFormData>>;
  titleCharLimit: number;
  subtitleCharLimit: number;
  badgeCharLimit: number;
  buttonCharLimit: number;
  isEditing?: boolean;
}

function HeroForm({ formData, setFormData, titleCharLimit, subtitleCharLimit, badgeCharLimit, buttonCharLimit, isEditing }: HeroFormProps) {
  const isMainHero = formData.component === "MainHero";
  
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Page Slug</Label>
          <Input
            value={formData.pageSlug}
            onChange={(e) => setFormData(prev => ({ ...prev, pageSlug: e.target.value }))}
            placeholder="sell"
            disabled={isEditing}
            data-testid="input-page-slug"
          />
          <p className="text-xs text-muted-foreground">URL path (e.g., "sell" for /sell)</p>
        </div>
        <div className="space-y-2">
          <Label>Page Name</Label>
          <Input
            value={formData.pageName}
            onChange={(e) => setFormData(prev => ({ ...prev, pageName: e.target.value }))}
            placeholder="Sell Your Vehicle"
            data-testid="input-page-name"
          />
          <p className="text-xs text-muted-foreground">Display name for admin</p>
        </div>
      </div>

      <div className="space-y-2">
        <Label>Component</Label>
        <Select value={formData.component} onValueChange={(v) => setFormData(prev => ({ ...prev, component: v }))}>
          <SelectTrigger data-testid="select-component">
            <SelectValue placeholder="Select component" />
          </SelectTrigger>
          <SelectContent>
            {COMPONENT_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">React component used to render this hero</p>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between">
          <Label>Title</Label>
          <span className={`text-xs ${formData.title.length > titleCharLimit ? 'text-destructive' : 'text-muted-foreground'}`}>
            {formData.title.length}/{titleCharLimit}
          </span>
        </div>
        <Input
          value={formData.title}
          onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value.slice(0, titleCharLimit + 20) }))}
          placeholder="Sell Today, Hassle-Free"
          data-testid="input-title"
        />
        {formData.title.length > titleCharLimit && (
          <p className="text-xs text-destructive">Title may wrap on smaller screens</p>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex justify-between">
          <Label>Subtitle (Optional)</Label>
          <span className={`text-xs ${formData.subtitle.length > subtitleCharLimit ? 'text-destructive' : 'text-muted-foreground'}`}>
            {formData.subtitle.length}/{subtitleCharLimit}
          </span>
        </div>
        <Textarea
          value={formData.subtitle}
          onChange={(e) => setFormData(prev => ({ ...prev, subtitle: e.target.value.slice(0, subtitleCharLimit + 50) }))}
          placeholder="List in 5 minutes on our secure marketplace..."
          rows={2}
          data-testid="input-subtitle"
        />
        {formData.subtitle.length > subtitleCharLimit && (
          <p className="text-xs text-destructive">Subtitle may wrap on smaller screens</p>
        )}
      </div>

      <div className="border rounded-lg p-4 space-y-4">
        <h4 className="font-medium">Badge Settings</h4>
        {isMainHero ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <Label>Badge Text</Label>
                  <span className={`text-xs ${formData.badgeText.length > badgeCharLimit ? 'text-destructive' : 'text-muted-foreground'}`}>
                    {formData.badgeText.length}/{badgeCharLimit}
                  </span>
                </div>
                <Input
                  value={formData.badgeText}
                  onChange={(e) => setFormData(prev => ({ ...prev, badgeText: e.target.value.slice(0, badgeCharLimit + 10) }))}
                  placeholder="Private Seller"
                  data-testid="input-badge-text"
                />
              </div>
              <div className="space-y-2">
                <Label>Badge Style</Label>
                <Select value={formData.badgeVariant} onValueChange={(v) => setFormData(prev => ({ ...prev, badgeVariant: v }))}>
                  <SelectTrigger data-testid="select-main-hero-badge-variant">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MAIN_HERO_BADGE_VARIANTS.map((variant) => (
                      <SelectItem key={variant.value} value={variant.value}>{variant.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {MAIN_HERO_BADGE_VARIANTS.find(v => v.value === formData.badgeVariant)?.description || "Select a badge style"}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <div className="flex justify-between">
                <Label>Badge Text</Label>
                <span className={`text-xs ${formData.badgeText.length > badgeCharLimit ? 'text-destructive' : 'text-muted-foreground'}`}>
                  {formData.badgeText.length}/{badgeCharLimit}
                </span>
              </div>
              <Input
                value={formData.badgeText}
                onChange={(e) => setFormData(prev => ({ ...prev, badgeText: e.target.value.slice(0, badgeCharLimit + 10) }))}
                placeholder="Scout Guides"
                data-testid="input-badge-text"
              />
            </div>
            <div className="space-y-2">
              <Label>Badge Icon</Label>
              <Select value={formData.badgeIcon} onValueChange={(v) => setFormData(prev => ({ ...prev, badgeIcon: v }))}>
                <SelectTrigger data-testid="select-badge-icon">
                  <SelectValue placeholder="Select icon" />
                </SelectTrigger>
                <SelectContent>
                  {BADGE_ICONS.map((icon) => (
                    <SelectItem key={icon.value} value={icon.value}>{icon.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Badge Style</Label>
              <Select value={formData.badgeVariant} onValueChange={(v) => setFormData(prev => ({ ...prev, badgeVariant: v }))}>
                <SelectTrigger data-testid="select-badge-variant">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BADGE_VARIANTS.map((variant) => (
                    <SelectItem key={variant.value} value={variant.value}>{variant.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
      </div>

      <div className="border rounded-lg p-4 space-y-4">
        <h4 className="font-medium">Button Settings</h4>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex justify-between">
              <Label>Button Text</Label>
              <span className={`text-xs ${formData.buttonText.length > buttonCharLimit ? 'text-destructive' : 'text-muted-foreground'}`}>
                {formData.buttonText.length}/{buttonCharLimit}
              </span>
            </div>
            <Input
              value={formData.buttonText}
              onChange={(e) => setFormData(prev => ({ ...prev, buttonText: e.target.value.slice(0, buttonCharLimit + 10) }))}
              placeholder="Get Started"
              data-testid="input-button-text"
            />
          </div>
          <div className="space-y-2">
            <Label>Button Action</Label>
            <Input
              value={formData.buttonAction}
              onChange={(e) => setFormData(prev => ({ ...prev, buttonAction: e.target.value }))}
              placeholder="#section-id or /path"
              data-testid="input-button-action"
            />
            <p className="text-xs text-muted-foreground">Scroll target (#id) or link (/path)</p>
          </div>
        </div>
      </div>

      {!isMainHero && (
        <div className="border rounded-lg p-4 space-y-4">
          <h4 className="font-medium">Visual Settings</h4>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Background Image URL</Label>
              <Input
                value={formData.backgroundImage}
                onChange={(e) => setFormData(prev => ({ ...prev, backgroundImage: e.target.value }))}
                placeholder="/stock_images/hero.jpg"
                data-testid="input-background-image"
              />
            </div>
            <div className="space-y-2">
              <Label>Background Color</Label>
              <Input
                value={formData.backgroundColor}
                onChange={(e) => setFormData(prev => ({ ...prev, backgroundColor: e.target.value }))}
                placeholder="hsl(206,80%,39%)"
                data-testid="input-background-color"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Height</Label>
            <Select value={formData.height} onValueChange={(v) => setFormData(prev => ({ ...prev, height: v }))}>
              <SelectTrigger data-testid="select-height">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {HEIGHT_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {HEIGHT_OPTIONS.find(h => h.value === formData.height)?.description || "Select a height option"}
            </p>
          </div>
        </div>
      )}
      
      {isMainHero && (
        <div className="border rounded-lg p-4 space-y-4">
          <h4 className="font-medium">Background Color</h4>
          <div className="flex items-center gap-3">
            <div 
              className="w-12 h-10 rounded-md border flex-shrink-0"
              style={{ backgroundColor: formData.backgroundColor }}
              data-testid="color-preview-swatch"
            />
            <Input
              type="color"
              value={formData.backgroundColor.startsWith('hsl') ? '#1a75c4' : formData.backgroundColor}
              onChange={(e) => setFormData(prev => ({ ...prev, backgroundColor: e.target.value }))}
              className="w-16 h-10 p-1 cursor-pointer"
              data-testid="input-color-picker"
            />
            <Input
              value={formData.backgroundColor}
              onChange={(e) => setFormData(prev => ({ ...prev, backgroundColor: e.target.value }))}
              placeholder="hsl(206, 80%, 39%) or #1a75c4"
              className="flex-1"
              data-testid="input-background-color-text"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFormData(prev => ({ ...prev, backgroundColor: DEFAULT_HERO_BACKGROUND_COLOR }))}
              disabled={formData.backgroundColor === DEFAULT_HERO_BACKGROUND_COLOR}
              data-testid="button-reset-color"
            >
              Reset to Default
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Default: {DEFAULT_HERO_BACKGROUND_COLOR}. Enter hex (#1a75c4) or HSL (hsl(206, 80%, 39%)) values.
          </p>
        </div>
      )}

      <div className="flex items-center justify-between pt-2 border-t">
        <div className="flex items-center gap-2">
          <Switch
            checked={formData.enabled}
            onCheckedChange={(checked) => setFormData(prev => ({ ...prev, enabled: checked }))}
            data-testid="switch-enabled"
          />
          <Label>Enabled</Label>
        </div>
        <div className="flex items-center gap-2">
          <Label>Display Order</Label>
          <Input
            type="number"
            value={formData.displayOrder}
            onChange={(e) => setFormData(prev => ({ ...prev, displayOrder: parseInt(e.target.value) || 0 }))}
            className="w-20"
            data-testid="input-display-order"
          />
        </div>
      </div>
    </div>
  );
}
