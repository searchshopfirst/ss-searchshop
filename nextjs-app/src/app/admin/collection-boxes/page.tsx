"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Pencil, Trash2, GripVertical, Eye, EyeOff, LayoutGrid } from "lucide-react";

const VERTICALS = [
  { value: "all", label: "All Verticals" },
  { value: "rv", label: "RV" },
  { value: "boat", label: "Boat" },
  { value: "auto", label: "Auto" },
  { value: "cycle", label: "Motorcycle" },
  { value: "atv", label: "ATV" },
  { value: "snowmobile", label: "Snowmobile" },
];

const ZONES = [
  { value: "root_home", label: "Main Homepage" },
  { value: "rv_home", label: "RV Homepage" },
  { value: "boat_home", label: "Boat Homepage" },
  { value: "auto_home", label: "Auto Homepage" },
  { value: "cycle_home", label: "Motorcycle Homepage" },
  { value: "atv_home", label: "ATV Homepage" },
  { value: "snowmobile_home", label: "Snowmobile Homepage" },
];

interface CollectionBox {
  id: string;
  title: string;
  subtitle: string | null;
  displayZone: string;
  vertical: string | null;
  displayType: string;
  maxVehicles: number;
  gridColumns: number;
  vehicleCount: number;
  order: number;
  isActive: boolean;
  searchUrl?: string | null;
  filterCriteria?: {
    minPrice?: number;
    maxPrice?: number;
    types?: string[];
    makes?: string[];
    conditions?: string[];
  };
}

export default function CollectionBoxesAdmin() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedZone, setSelectedZone] = useState("all");
  const [editingBox, setEditingBox] = useState<CollectionBox | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    subtitle: "",
    displayZone: "rv_home",
    vertical: "all",
    maxVehicles: 8,
    gridColumns: 4,
    minPrice: "",
    maxPrice: "",
    types: "",
    searchUrl: "",
  });

  const { data, isLoading } = useQuery<{ collections: CollectionBox[] }>({
    queryKey: ["/api/admin/collection-boxes", selectedZone],
    queryFn: async () => {
      const params = selectedZone !== "all" ? `?displayZone=${selectedZone}` : "";
      const res = await fetch(`/api/admin/collection-boxes${params}`);
      return res.json();
    },
  });

  const collections = data?.collections || [];

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const filterCriteria: any = {};
      if (data.minPrice) filterCriteria.minPrice = Number(data.minPrice);
      if (data.maxPrice) filterCriteria.maxPrice = Number(data.maxPrice);
      if (data.types) filterCriteria.types = data.types.split(",").map(t => t.trim());
      
      const res = await fetch("/api/admin/collection-boxes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: data.title,
          subtitle: data.subtitle || null,
          displayZone: data.displayZone,
          vertical: data.vertical === "all" ? null : data.vertical,
          maxVehicles: data.maxVehicles,
          gridColumns: data.gridColumns,
          filterCriteria: Object.keys(filterCriteria).length > 0 ? filterCriteria : null,
          searchUrl: data.searchUrl || null,
        }),
      });
      if (!res.ok) throw new Error("Failed to create");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/collection-boxes"] });
      setIsCreating(false);
      resetForm();
      toast({ title: "Created", description: "Collection box created successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to create collection box" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await fetch(`/api/admin/collection-boxes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/collection-boxes"] });
      setEditingBox(null);
      resetForm();
      toast({ title: "Updated", description: "Collection box updated successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to update collection box" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/collection-boxes/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/collection-boxes"] });
      setDeleteConfirm(null);
      toast({ title: "Deleted", description: "Collection box deleted successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to delete collection box" });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await fetch(`/api/admin/collection-boxes/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      });
      if (!res.ok) throw new Error("Failed to toggle");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/collection-boxes"] });
    },
  });

  const resetForm = () => {
    setFormData({
      title: "",
      subtitle: "",
      displayZone: "rv_home",
      vertical: "all",
      maxVehicles: 8,
      gridColumns: 4,
      minPrice: "",
      maxPrice: "",
      types: "",
      searchUrl: "",
    });
  };

  const openEdit = (box: CollectionBox) => {
    setEditingBox(box);
    setFormData({
      title: box.title,
      subtitle: box.subtitle || "",
      displayZone: box.displayZone,
      vertical: box.vertical || "all",
      maxVehicles: box.maxVehicles,
      gridColumns: box.gridColumns,
      minPrice: box.filterCriteria?.minPrice?.toString() || "",
      maxPrice: box.filterCriteria?.maxPrice?.toString() || "",
      types: box.filterCriteria?.types?.join(", ") || "",
      searchUrl: box.searchUrl || "",
    });
  };

  const handleSave = () => {
    if (editingBox) {
      const filterCriteria: any = {};
      if (formData.minPrice) filterCriteria.minPrice = Number(formData.minPrice);
      if (formData.maxPrice) filterCriteria.maxPrice = Number(formData.maxPrice);
      if (formData.types) filterCriteria.types = formData.types.split(",").map(t => t.trim());
      
      updateMutation.mutate({
        id: editingBox.id,
        data: {
          title: formData.title,
          subtitle: formData.subtitle || null,
          displayZone: formData.displayZone,
          vertical: formData.vertical === "all" ? null : formData.vertical,
          maxVehicles: formData.maxVehicles,
          gridColumns: formData.gridColumns,
          filterCriteria: Object.keys(filterCriteria).length > 0 ? filterCriteria : null,
          searchUrl: formData.searchUrl || null,
        },
      });
    } else {
      createMutation.mutate(formData);
    }
  };

  const getZoneLabel = (zone: string) => {
    return ZONES.find(z => z.value === zone)?.label || zone;
  };

  const getVerticalLabel = (vertical: string | null) => {
    if (!vertical) return "All";
    return VERTICALS.find(v => v.value === vertical)?.label || vertical;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Collection Boxes</h1>
          <p className="text-muted-foreground">Manage curated vehicle displays on homepages</p>
        </div>
        <Button onClick={() => setIsCreating(true)} data-testid="button-create-collection">
          <Plus className="w-4 h-4 mr-2" />
          New Collection
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <LayoutGrid className="w-5 h-5" />
                All Collection Boxes
              </CardTitle>
              <CardDescription>
                {collections.length} collection{collections.length !== 1 ? "s" : ""} configured
              </CardDescription>
            </div>
            <Select value={selectedZone} onValueChange={setSelectedZone}>
              <SelectTrigger className="w-48" data-testid="select-zone-filter">
                <SelectValue placeholder="Filter by zone" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Zones</SelectItem>
                {ZONES.map(zone => (
                  <SelectItem key={zone.value} value={zone.value}>{zone.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : collections.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No collection boxes found. Create one to get started.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Zone</TableHead>
                  <TableHead>Vertical</TableHead>
                  <TableHead>Vehicles</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {collections.map((box) => (
                  <TableRow key={box.id} data-testid={`row-collection-${box.id}`}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{box.title}</div>
                        {box.subtitle && (
                          <div className="text-sm text-muted-foreground">{box.subtitle}</div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{getZoneLabel(box.displayZone)}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{getVerticalLabel(box.vertical)}</Badge>
                    </TableCell>
                    <TableCell>{box.vehicleCount}</TableCell>
                    <TableCell>
                      <Switch
                        checked={box.isActive}
                        onCheckedChange={(checked) => 
                          toggleActiveMutation.mutate({ id: box.id, isActive: checked })
                        }
                        data-testid={`switch-active-${box.id}`}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(box)}
                          data-testid={`button-edit-${box.id}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteConfirm(box.id)}
                          data-testid={`button-delete-${box.id}`}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" />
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

      <Dialog open={isCreating || !!editingBox} onOpenChange={(open) => {
        if (!open) {
          setIsCreating(false);
          setEditingBox(null);
          resetForm();
        }
      }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingBox ? "Edit Collection Box" : "Create Collection Box"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g., Budget-Friendly RVs Under $50K"
                data-testid="input-title"
              />
            </div>
            <div className="space-y-2">
              <Label>Subtitle (optional)</Label>
              <Input
                value={formData.subtitle}
                onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                placeholder="e.g., Great deals for first-time buyers"
                data-testid="input-subtitle"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Display Zone</Label>
                <Select 
                  value={formData.displayZone} 
                  onValueChange={(v) => setFormData({ ...formData, displayZone: v })}
                >
                  <SelectTrigger data-testid="select-display-zone">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ZONES.map(zone => (
                      <SelectItem key={zone.value} value={zone.value}>{zone.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Vertical Filter</Label>
                <Select 
                  value={formData.vertical} 
                  onValueChange={(v) => setFormData({ ...formData, vertical: v })}
                >
                  <SelectTrigger data-testid="select-vertical">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {VERTICALS.map(v => (
                      <SelectItem key={v.value} value={v.value}>{v.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Min Price</Label>
                <Input
                  type="number"
                  value={formData.minPrice}
                  onChange={(e) => setFormData({ ...formData, minPrice: e.target.value })}
                  placeholder="e.g., 10000"
                  data-testid="input-min-price"
                />
              </div>
              <div className="space-y-2">
                <Label>Max Price</Label>
                <Input
                  type="number"
                  value={formData.maxPrice}
                  onChange={(e) => setFormData({ ...formData, maxPrice: e.target.value })}
                  placeholder="e.g., 50000"
                  data-testid="input-max-price"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Vehicle Types (comma-separated)</Label>
              <Input
                value={formData.types}
                onChange={(e) => setFormData({ ...formData, types: e.target.value })}
                placeholder="e.g., class-a, class-c, travel-trailer"
                data-testid="input-types"
              />
            </div>
            <div className="space-y-2">
              <Label>Search URL (optional)</Label>
              <Input
                value={formData.searchUrl}
                onChange={(e) => setFormData({ ...formData, searchUrl: e.target.value })}
                placeholder="e.g., /rv/search?minPrice=10000&maxPrice=50000"
                data-testid="input-search-url"
              />
              <p className="text-xs text-muted-foreground">
                Paste a search URL from the site to use its filters. This overrides the filters above.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Max Vehicles</Label>
                <Input
                  type="number"
                  value={formData.maxVehicles}
                  onChange={(e) => setFormData({ ...formData, maxVehicles: Number(e.target.value) })}
                  data-testid="input-max-vehicles"
                />
              </div>
              <div className="space-y-2">
                <Label>Grid Columns</Label>
                <Select 
                  value={String(formData.gridColumns)} 
                  onValueChange={(v) => setFormData({ ...formData, gridColumns: Number(v) })}
                >
                  <SelectTrigger data-testid="select-grid-columns">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2">2 Columns</SelectItem>
                    <SelectItem value="3">3 Columns</SelectItem>
                    <SelectItem value="4">4 Columns</SelectItem>
                    <SelectItem value="5">5 Columns</SelectItem>
                    <SelectItem value="6">6 Columns</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button 
              onClick={handleSave}
              disabled={!formData.title || createMutation.isPending || updateMutation.isPending}
              data-testid="button-save"
            >
              {(createMutation.isPending || updateMutation.isPending) && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              {editingBox ? "Save Changes" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteConfirm} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Collection Box</DialogTitle>
          </DialogHeader>
          <p>Are you sure you want to delete this collection box? This action cannot be undone.</p>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button 
              variant="destructive"
              onClick={() => deleteConfirm && deleteMutation.mutate(deleteConfirm)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
