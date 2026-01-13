"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Pencil, Trash2, FolderOpen, Package } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

interface ProductCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  verticals: string[] | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
}

const VERTICALS = [
  { value: "rv", label: "RVs" },
  { value: "boat", label: "Boats" },
  { value: "auto", label: "Autos" },
  { value: "cycle", label: "Motorcycles" },
  { value: "atv", label: "ATVs/UTVs" },
  { value: "snowmobile", label: "Snowmobiles" },
];

const ICON_OPTIONS = [
  { value: "Package", label: "Package" },
  { value: "Shield", label: "Shield (Safety)" },
  { value: "Wrench", label: "Wrench (Tools)" },
  { value: "Zap", label: "Zap (Electronics)" },
  { value: "Tent", label: "Tent (Camping)" },
  { value: "Droplet", label: "Droplet (Cleaning)" },
  { value: "Anchor", label: "Anchor (Marine)" },
  { value: "Car", label: "Car (Auto)" },
  { value: "Truck", label: "Truck (Towing)" },
  { value: "Settings", label: "Settings (Parts)" },
];

export default function ProductCategoriesAdmin() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isCreating, setIsCreating] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ProductCategory | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    icon: "Package",
    verticals: [] as string[],
    displayOrder: 0,
    isActive: true,
  });

  const { data, isLoading } = useQuery<{ categories: ProductCategory[] }>({
    queryKey: ["/api/admin/product-categories"],
    queryFn: async () => {
      const res = await fetch("/api/admin/product-categories");
      return res.json();
    },
  });

  const categories = data?.categories || [];

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const res = await fetch("/api/admin/product-categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/product-categories"] });
      setIsCreating(false);
      resetForm();
      toast({ title: "Created", description: "Category created successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to create category" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await fetch(`/api/admin/product-categories/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/product-categories"] });
      setEditingCategory(null);
      resetForm();
      toast({ title: "Updated", description: "Category updated successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to update category" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/product-categories/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/product-categories"] });
      setDeleteConfirm(null);
      toast({ title: "Deleted", description: "Category deleted successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to delete category" });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await fetch(`/api/admin/product-categories/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      });
      if (!res.ok) throw new Error("Failed to toggle");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/product-categories"] });
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      icon: "Package",
      verticals: [],
      displayOrder: 0,
      isActive: true,
    });
  };

  const toggleVertical = (vertical: string) => {
    if (formData.verticals.includes(vertical)) {
      setFormData({ ...formData, verticals: formData.verticals.filter(v => v !== vertical) });
    } else {
      setFormData({ ...formData, verticals: [...formData.verticals, vertical] });
    }
  };

  const openEditDialog = (category: ProductCategory) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      description: category.description || "",
      icon: category.icon || "Package",
      verticals: category.verticals || [],
      displayOrder: category.displayOrder,
      isActive: category.isActive,
    });
  };

  const handleSubmit = () => {
    if (editingCategory) {
      updateMutation.mutate({ id: editingCategory.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FolderOpen className="h-6 w-6" />
            Product Categories
          </h1>
          <p className="text-muted-foreground">
            Manage categories for e-commerce accessories
          </p>
        </div>
        <Button onClick={() => setIsCreating(true)} data-testid="button-create-category">
          <Plus className="h-4 w-4 mr-2" />
          Add Category
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Categories ({categories.length})</CardTitle>
          <CardDescription>
            Organize products into categories like Covers, Hitches, Electronics, etc.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : categories.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No categories yet. Create your first category to get started.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Slug</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Verticals</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((category) => (
                  <TableRow key={category.id} data-testid={`row-category-${category.id}`}>
                    <TableCell className="font-medium">{category.name}</TableCell>
                    <TableCell className="text-muted-foreground">{category.slug}</TableCell>
                    <TableCell className="max-w-xs truncate">
                      {category.description || "-"}
                    </TableCell>
                    <TableCell>
                      {category.verticals && category.verticals.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {category.verticals.slice(0, 3).map(v => (
                            <Badge key={v} variant="secondary" className="text-xs">
                              {VERTICALS.find(vert => vert.value === v)?.label || v}
                            </Badge>
                          ))}
                          {category.verticals.length > 3 && (
                            <Badge variant="outline" className="text-xs">+{category.verticals.length - 3}</Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">All</span>
                      )}
                    </TableCell>
                    <TableCell>{category.displayOrder}</TableCell>
                    <TableCell>
                      <Switch
                        checked={category.isActive}
                        onCheckedChange={(checked) =>
                          toggleActiveMutation.mutate({ id: category.id, isActive: checked })
                        }
                        data-testid={`switch-active-${category.id}`}
                      />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => openEditDialog(category)}
                          data-testid={`button-edit-${category.id}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setDeleteConfirm(category.id)}
                          data-testid={`button-delete-${category.id}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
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

      <Dialog open={isCreating || !!editingCategory} onOpenChange={(open) => {
        if (!open) {
          setIsCreating(false);
          setEditingCategory(null);
          resetForm();
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingCategory ? "Edit Category" : "Create Category"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Covers & Protection"
                data-testid="input-category-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Optional description"
                data-testid="input-category-description"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="displayOrder">Display Order</Label>
              <Input
                id="displayOrder"
                type="number"
                value={formData.displayOrder}
                onChange={(e) => setFormData({ ...formData, displayOrder: parseInt(e.target.value) || 0 })}
                data-testid="input-category-order"
              />
            </div>
            <div className="space-y-3">
              <Label>Verticals</Label>
              <p className="text-xs text-muted-foreground">
                Select which vehicle types this category applies to. Leave empty for all.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {VERTICALS.map((v) => (
                  <div key={v.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={`cat-vertical-${v.value}`}
                      checked={formData.verticals.includes(v.value)}
                      onCheckedChange={() => toggleVertical(v.value)}
                      data-testid={`checkbox-cat-vertical-${v.value}`}
                    />
                    <Label htmlFor={`cat-vertical-${v.value}`} className="text-sm font-normal">
                      {v.label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="isActive">Active</Label>
              <Switch
                id="isActive"
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                data-testid="switch-category-active"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsCreating(false);
                setEditingCategory(null);
                resetForm();
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!formData.name || createMutation.isPending || updateMutation.isPending}
              data-testid="button-save-category"
            >
              {(createMutation.isPending || updateMutation.isPending) && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              {editingCategory ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteConfirm} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Category</DialogTitle>
          </DialogHeader>
          <p>Are you sure you want to delete this category? Products in this category will become uncategorized.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteConfirm && deleteMutation.mutate(deleteConfirm)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
