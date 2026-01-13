"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Pencil, Trash2, Package, ExternalLink, Search, Star, Image as ImageIcon, Upload, ShoppingBag, Link2, Sparkles, Tag } from "lucide-react";
import { AdminPageWrapper } from "@/components/admin/AdminPageWrapper";
import { accessoriesConfig, type AccessorySubCategory } from "@/lib/config/accessories";

const extractAsinFromUrl = (url: string): string | null => {
  if (!url) return null;
  const patterns = [
    /\/dp\/([A-Z0-9]{10})/i,
    /\/gp\/product\/([A-Z0-9]{10})/i,
    /\/product\/([A-Z0-9]{10})/i,
    /asin=([A-Z0-9]{10})/i,
    /\/([A-Z0-9]{10})(?:\/|\?|$)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && match[1]) return match[1].toUpperCase();
  }
  return null;
};

const isValidAmazonUrl = (url: string): boolean => {
  if (!url) return false;
  return url.includes('amazon.com') || url.includes('amzn.to') || url.includes('amzn.com') || url.includes('a.co');
};

const VERTICALS = [
  { value: "rv", label: "RV" },
  { value: "boat", label: "Boat" },
  { value: "auto", label: "Auto" },
  { value: "cycle", label: "Motorcycle" },
  { value: "atv", label: "ATV" },
  { value: "snowmobile", label: "Snowmobile" },
];

// Vehicle types/subtypes for each vertical
// Get accessory sub-categories for a given vertical
const getAccessoryCategoriesForVertical = (vertical: string): AccessorySubCategory[] => {
  const config = accessoriesConfig[vertical];
  return config?.subCategories || [];
};

// Get all accessory categories across all verticals (for filtering)
const getAllAccessoryCategories = (): { id: string; name: string; vertical: string; verticalName: string }[] => {
  const categories: { id: string; name: string; vertical: string; verticalName: string }[] = [];
  Object.entries(accessoriesConfig).forEach(([vertical, config]) => {
    config.subCategories.forEach(sub => {
      categories.push({
        id: sub.id,
        name: sub.name,
        vertical,
        verticalName: config.verticalName,
      });
    });
  });
  return categories;
};

const VEHICLE_TYPES_BY_VERTICAL: Record<string, string[]> = {
  rv: [
    "Travel Trailer",
    "Fifth Wheel",
    "Class A",
    "Class B",
    "Class C",
    "Toy Hauler",
    "Pop-Up Camper",
    "Truck Camper",
    "Teardrop",
    "Park Model",
  ],
  boat: [
    "Bass Boat",
    "Bowrider",
    "Center Console",
    "Cruiser",
    "Deck Boat",
    "Fishing Boat",
    "Houseboat",
    "Jet Boat",
    "Pontoon",
    "PWC / Jet Ski",
    "Sailboat",
    "Ski / Wake Boat",
    "Yacht",
  ],
  auto: [
    "Sedan",
    "SUV",
    "Truck",
    "Coupe",
    "Hatchback",
    "Van",
    "Wagon",
    "Convertible",
    "Electric",
    "Hybrid",
    "Luxury",
    "Sports Car",
  ],
  cycle: [
    "Cruiser",
    "Sport Bike",
    "Touring",
    "Standard",
    "Dual Sport",
    "Off-Road / Dirt",
    "Scooter",
    "Trike",
    "Electric",
  ],
  atv: [
    "Sport ATV",
    "Utility ATV",
    "Youth ATV",
    "Side-by-Side / UTV",
    "Dune Buggy",
    "Golf Cart",
  ],
  snowmobile: [
    "Trail",
    "Touring",
    "Performance",
    "Mountain",
    "Crossover",
    "Youth",
    "Utility",
  ],
};

interface ProductCategory {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  verticals: string[] | null;
}

interface VerticalAssignment {
  vertical: string;
  vehicleTypes: string[];
}

interface Product {
  id: string;
  name: string;
  description: string | null;
  brand: string | null;
  sku: string | null;
  price: number;
  salePrice: number | null;
  externalUrl: string;
  images: string[] | null;
  categoryId: string | null;
  categoryName: string | null;
  accessoryCategory: string | null;
  isFeatured: boolean;
  accessoryHomeFeatured: boolean;
  mainHomeFeatured: boolean;
  isActive: boolean;
  clickCount: number;
  verticals: string[];
  verticalAssignments?: VerticalAssignment[];
  createdAt: string;
}

export default function ProductsAdmin() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterVertical, setFilterVertical] = useState("all");
  const [isCreating, setIsCreating] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    brand: "",
    sku: "",
    price: "",
    salePrice: "",
    externalUrl: "",
    images: [] as string[],
    categoryId: "",
    accessoryCategory: "",
    isFeatured: false,
    isActive: true,
    verticals: [] as string[],
    vehicleTypesByVertical: {} as Record<string, string[]>, // Track types per vertical
  });
  const [newImageUrl, setNewImageUrl] = useState("");
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [showAmazonImport, setShowAmazonImport] = useState(false);
  const [amazonUrl, setAmazonUrl] = useState("");
  const [extractedAsin, setExtractedAsin] = useState<string | null>(null);
  const [amazonImportData, setAmazonImportData] = useState({
    name: "",
    brand: "",
    description: "",
    price: "",
    salePrice: "",
    imageUrl: "",
    additionalImages: [] as string[],
  });
  const [aiRecommendations, setAiRecommendations] = useState<{
    shortName: string | null;
    categoryId: string | null;
    categoryName: string | null;
    verticals: string[];
    vehicleTypesByVertical: Record<string, string[]>;
    accessoryCategories: string[];
    confidence: string;
    reasoning: string;
  } | null>(null);
  const [isLoadingRecommendations, setIsLoadingRecommendations] = useState(false);
  const [showExtractProduct, setShowExtractProduct] = useState(false);
  const [extractUrl, setExtractUrl] = useState("");
  const [isExtracting, setIsExtracting] = useState(false);

  const { data: categoriesData } = useQuery<{ categories: ProductCategory[] }>({
    queryKey: ["/api/admin/product-categories"],
    queryFn: async () => {
      const res = await fetch("/api/admin/product-categories");
      return res.json();
    },
  });

  const categories = categoriesData?.categories?.filter(c => c.isActive) || [];

  // Filter categories based on selected verticals in the form
  const filteredFormCategories = categories.filter(cat => {
    // If no verticals selected in form, show all categories
    if (formData.verticals.length === 0) return true;
    // If category has no vertical restrictions, show it
    if (!cat.verticals || cat.verticals.length === 0) return true;
    // Show category if it includes any of the selected verticals
    return cat.verticals.some(v => formData.verticals.includes(v));
  });

  const { data, isLoading } = useQuery<{ products: Product[]; total: number }>({
    queryKey: ["/api/admin/products", searchQuery, filterCategory, filterVertical],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchQuery) params.set("search", searchQuery);
      if (filterCategory && filterCategory !== "all") params.set("categoryId", filterCategory);
      if (filterVertical && filterVertical !== "all") params.set("vertical", filterVertical);
      const res = await fetch(`/api/admin/products?${params.toString()}`);
      return res.json();
    },
  });

  const products = data?.products || [];

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          price: parseFloat(data.price) || 0,
          salePrice: data.salePrice ? parseFloat(data.salePrice) : null,
          categoryId: data.categoryId || null,
        }),
      });
      if (!res.ok) throw new Error("Failed to create");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/products"] });
      setIsCreating(false);
      resetForm();
      toast({ title: "Created", description: "Product created successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to create product" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          price: parseFloat(data.price) || 0,
          salePrice: data.salePrice ? parseFloat(data.salePrice) : null,
          categoryId: data.categoryId || null,
        }),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/products"] });
      setEditingProduct(null);
      resetForm();
      toast({ title: "Updated", description: "Product updated successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to update product" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/products"] });
      setDeleteConfirm(null);
      toast({ title: "Deleted", description: "Product deleted successfully" });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Error", description: "Failed to delete product" });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, field, value }: { id: string; field: string; value: boolean }) => {
      const res = await fetch(`/api/admin/products/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: value }),
      });
      if (!res.ok) throw new Error("Failed to toggle");
      return res.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/products"] });
      if (variables.field === "accessoryHomeFeatured") {
        queryClient.invalidateQueries({ queryKey: ["/api/products/accessory-home-featured"] });
      }
      if (variables.field === "mainHomeFeatured") {
        queryClient.invalidateQueries({ queryKey: ["/api/products/main-home-featured"] });
      }
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      brand: "",
      sku: "",
      price: "",
      salePrice: "",
      externalUrl: "",
      images: [],
      categoryId: "",
      accessoryCategory: "",
      isFeatured: false,
      isActive: true,
      verticals: [],
      vehicleTypesByVertical: {},
    });
    setNewImageUrl("");
  };

  const openEditDialog = (product: Product) => {
    setEditingProduct(product);
    // Build vehicleTypesByVertical from verticalAssignments
    const typesByVertical: Record<string, string[]> = {};
    if (product.verticalAssignments) {
      product.verticalAssignments.forEach(va => {
        typesByVertical[va.vertical] = va.vehicleTypes || [];
      });
    }
    setFormData({
      name: product.name,
      description: product.description || "",
      brand: product.brand || "",
      sku: product.sku || "",
      price: product.price.toString(),
      salePrice: product.salePrice?.toString() || "",
      externalUrl: product.externalUrl,
      images: product.images || [],
      categoryId: product.categoryId || "",
      accessoryCategory: product.accessoryCategory || "",
      isFeatured: product.isFeatured,
      isActive: product.isActive,
      verticals: product.verticals || [],
      vehicleTypesByVertical: typesByVertical,
    });
  };

  const handleSubmit = () => {
    if (editingProduct) {
      updateMutation.mutate({ id: editingProduct.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const addImage = () => {
    if (newImageUrl && !formData.images.includes(newImageUrl)) {
      setFormData({ ...formData, images: [...formData.images, newImageUrl] });
      setNewImageUrl("");
    }
  };

  const removeImage = (url: string) => {
    setFormData({ ...formData, images: formData.images.filter(i => i !== url) });
  };

  const toggleVertical = (vertical: string) => {
    if (formData.verticals.includes(vertical)) {
      // Remove vertical and its vehicle types
      const newTypesByVertical = { ...formData.vehicleTypesByVertical };
      delete newTypesByVertical[vertical];
      setFormData({ 
        ...formData, 
        verticals: formData.verticals.filter(v => v !== vertical),
        vehicleTypesByVertical: newTypesByVertical,
      });
    } else {
      // Add vertical with empty types (all types by default)
      setFormData({ 
        ...formData, 
        verticals: [...formData.verticals, vertical],
        vehicleTypesByVertical: { ...formData.vehicleTypesByVertical, [vertical]: [] },
      });
    }
  };

  const toggleVehicleType = (vertical: string, type: string) => {
    const currentTypes = formData.vehicleTypesByVertical[vertical] || [];
    let newTypes: string[];
    if (currentTypes.includes(type)) {
      newTypes = currentTypes.filter(t => t !== type);
    } else {
      newTypes = [...currentTypes, type];
    }
    setFormData({
      ...formData,
      vehicleTypesByVertical: { ...formData.vehicleTypesByVertical, [vertical]: newTypes },
    });
  };

  const toggleAllTypesForVertical = (vertical: string) => {
    const allTypes = VEHICLE_TYPES_BY_VERTICAL[vertical] || [];
    const currentTypes = formData.vehicleTypesByVertical[vertical] || [];
    const allSelected = allTypes.length === currentTypes.length;
    setFormData({
      ...formData,
      vehicleTypesByVertical: { 
        ...formData.vehicleTypesByVertical, 
        [vertical]: allSelected ? [] : [...allTypes] 
      },
    });
  };

  const handleAmazonUrlChange = (url: string) => {
    setAmazonUrl(url);
    const asin = extractAsinFromUrl(url);
    setExtractedAsin(asin);
  };

  const amazonFetchMutation = useMutation({
    mutationFn: async (url: string) => {
      const res = await fetch("/api/admin/products/import-amazon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amazonUrl: url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch product data");
      return data;
    },
    onSuccess: async (data) => {
      if (data.success && data.product) {
        setAmazonImportData({
          name: data.product.name || "",
          brand: data.product.brand || "",
          description: data.product.description || "",
          price: data.product.price || "",
          salePrice: "",
          imageUrl: data.product.imageUrl || "",
          additionalImages: data.product.additionalImages || [],
        });
        toast({ 
          title: "Product Data Fetched", 
          description: "Product details have been automatically filled in. Getting AI recommendations..." 
        });
        
        setIsLoadingRecommendations(true);
        try {
          const recRes = await fetch("/api/admin/products/recommend-category", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              productName: data.product.name || "",
              productDescription: data.product.description || "",
              brand: data.product.brand || "",
            }),
          });
          const recData = await recRes.json();
          if (recData.success && recData.recommendations) {
            setAiRecommendations(recData.recommendations);
            toast({
              title: "AI Recommendations Ready",
              description: `Suggested verticals: ${recData.recommendations.verticals.join(", ")}`,
            });
          }
        } catch {
          console.error("Failed to get AI recommendations");
        } finally {
          setIsLoadingRecommendations(false);
        }
      }
    },
    onError: (error: Error) => {
      toast({ 
        variant: "destructive", 
        title: "Fetch Failed", 
        description: error.message || "Could not fetch product data from Amazon. Please enter details manually." 
      });
    },
  });

  const transferToProductForm = () => {
    const allImages = amazonImportData.imageUrl 
      ? [amazonImportData.imageUrl, ...amazonImportData.additionalImages].filter(Boolean)
      : [];
    
    const finalUrl = amazonUrl;
    
    const aiVerticals = aiRecommendations?.verticals || [];
    const aiVehicleTypes = aiRecommendations?.vehicleTypesByVertical || {};
    const aiAccessoryCategory = aiRecommendations?.accessoryCategories?.[0] || "";
    const shortName = aiRecommendations?.shortName || amazonImportData.name;
    
    setFormData({
      ...formData,
      name: shortName,
      brand: amazonImportData.brand,
      description: amazonImportData.description,
      price: amazonImportData.price,
      salePrice: amazonImportData.salePrice,
      externalUrl: finalUrl,
      images: allImages,
      categoryId: aiRecommendations?.categoryId || "",
      accessoryCategory: aiAccessoryCategory,
      verticals: aiVerticals,
      vehicleTypesByVertical: aiVehicleTypes,
    });
    setShowAmazonImport(false);
    setIsCreating(true);
    setAmazonUrl("");
    setExtractedAsin(null);
    setAmazonImportData({
      name: "",
      brand: "",
      description: "",
      price: "",
      salePrice: "",
      imageUrl: "",
      additionalImages: [],
    });
    setAiRecommendations(null);
    toast({ title: "Imported", description: "Product data transferred with AI recommendations. Review and save." });
  };

  return (
    <AdminPageWrapper>
      <div className="flex-1 bg-background">
        <div className="border-b">
          <div className="px-6 py-4 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Package className="h-6 w-6" />
                Products
              </h1>
              <p className="text-muted-foreground">
                Manage e-commerce accessories for vehicle detail pages
              </p>
            </div>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                onClick={() => setShowAmazonImport(true)} 
                data-testid="button-import-amazon"
              >
                <ShoppingBag className="h-4 w-4 mr-2" />
                Import from Amazon
              </Button>
              <Button variant="outline" onClick={() => setShowExtractProduct(true)} data-testid="button-extract-product">
                <Sparkles className="h-4 w-4 mr-2" />
                Extract Product
              </Button>
              <Button onClick={() => setIsCreating(true)} data-testid="button-create-product">
                <Plus className="h-4 w-4 mr-2" />
                Add Product
              </Button>
            </div>
          </div>
        </div>
        <div className="p-6 space-y-6">

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle>Products ({data?.total || 0})</CardTitle>
              <CardDescription>
                Products are displayed as recommendations on vehicle detail pages
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search products..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 w-48"
                  data-testid="input-search-products"
                />
              </div>
              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger className="w-40" data-testid="select-filter-category">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterVertical} onValueChange={setFilterVertical}>
                <SelectTrigger className="w-40" data-testid="select-filter-vertical">
                  <SelectValue placeholder="Vertical" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Verticals</SelectItem>
                  {VERTICALS.map((v) => (
                    <SelectItem key={v.value} value={v.value}>{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No products found. Add your first product to get started.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Accessory Category</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Verticals</TableHead>
                    <TableHead>Clicks</TableHead>
                    <TableHead>Home</TableHead>
                    <TableHead>Main Home</TableHead>
                    <TableHead>Accessories</TableHead>
                    <TableHead>Active</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((product) => (
                    <TableRow key={product.id} data-testid={`row-product-${product.id}`}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {product.images?.[0] ? (
                            <img
                              src={product.images[0]}
                              alt={product.name}
                              className="w-10 h-10 object-cover rounded"
                            />
                          ) : (
                            <div className="w-10 h-10 bg-muted rounded flex items-center justify-center">
                              <ImageIcon className="h-4 w-4 text-muted-foreground" />
                            </div>
                          )}
                          <div>
                            <div className="font-medium">{product.name}</div>
                            {product.brand && (
                              <div className="text-sm text-muted-foreground">{product.brand}</div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {product.accessoryCategory ? (
                          <Badge variant="outline" className="text-xs">
                            <Tag className="h-3 w-3 mr-1" />
                            {getAllAccessoryCategories().find(c => c.id === product.accessoryCategory)?.name || product.accessoryCategory}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-xs">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div>
                          {product.salePrice ? (
                            <>
                              <span className="text-destructive font-medium">
                                ${product.salePrice.toFixed(2)}
                              </span>
                              <span className="text-muted-foreground line-through ml-2 text-sm">
                                ${product.price.toFixed(2)}
                              </span>
                            </>
                          ) : (
                            <span>${product.price.toFixed(2)}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {product.verticals?.map((v) => (
                            <Badge key={v} variant="secondary" className="text-xs">
                              {v.toUpperCase()}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>{product.clickCount}</TableCell>
                      <TableCell>
                        <Switch
                          checked={product.isFeatured}
                          onCheckedChange={(checked) =>
                            toggleMutation.mutate({ id: product.id, field: "isFeatured", value: checked })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={product.mainHomeFeatured}
                          onCheckedChange={(checked) =>
                            toggleMutation.mutate({ id: product.id, field: "mainHomeFeatured", value: checked })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={product.accessoryHomeFeatured}
                          onCheckedChange={(checked) =>
                            toggleMutation.mutate({ id: product.id, field: "accessoryHomeFeatured", value: checked })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Switch
                          checked={product.isActive}
                          onCheckedChange={(checked) =>
                            toggleMutation.mutate({ id: product.id, field: "isActive", value: checked })
                          }
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => window.open(product.externalUrl, "_blank")}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEditDialog(product)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => setDeleteConfirm(product.id)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isCreating || !!editingProduct} onOpenChange={(open) => {
        if (!open) {
          setIsCreating(false);
          setEditingProduct(null);
          resetForm();
        }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingProduct ? "Edit Product" : "Add Product"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Product Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., RV Cover 24-28ft"
                  data-testid="input-product-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="brand">Brand</Label>
                <Input
                  id="brand"
                  value={formData.brand}
                  onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                  placeholder="e.g., ADCO"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Product description..."
                rows={3}
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="price">Price *</Label>
                <Input
                  id="price"
                  type="number"
                  step="0.01"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  placeholder="99.99"
                  data-testid="input-product-price"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="salePrice">Sale Price</Label>
                <Input
                  id="salePrice"
                  type="number"
                  step="0.01"
                  value={formData.salePrice}
                  onChange={(e) => setFormData({ ...formData, salePrice: e.target.value })}
                  placeholder="79.99"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sku">SKU</Label>
                <Input
                  id="sku"
                  value={formData.sku}
                  onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                  placeholder="ABC-123"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="externalUrl">External URL *</Label>
              <Input
                id="externalUrl"
                value={formData.externalUrl}
                onChange={(e) => setFormData({ ...formData, externalUrl: e.target.value })}
                placeholder="https://amazon.com/product/..."
                data-testid="input-product-url"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="categoryId">Category</Label>
              <Select
                value={formData.categoryId}
                onValueChange={(value) => setFormData({ ...formData, categoryId: value })}
              >
                <SelectTrigger data-testid="select-product-category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {filteredFormCategories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {formData.verticals.length > 0 && filteredFormCategories.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  No categories available for selected verticals
                </p>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Vehicle Verticals *</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!formData.name || isLoadingRecommendations}
                  onClick={async () => {
                    if (!formData.name) {
                      toast({ variant: "destructive", title: "Error", description: "Enter a product name first" });
                      return;
                    }
                    setIsLoadingRecommendations(true);
                    try {
                      const recRes = await fetch("/api/admin/products/recommend-category", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          productName: formData.name,
                          productDescription: formData.description,
                          brand: formData.brand,
                        }),
                      });
                      const recData = await recRes.json();
                      if (recData.success && recData.recommendations) {
                        const rec = recData.recommendations;
                        setFormData({
                          ...formData,
                          name: rec.shortName || formData.name,
                          verticals: rec.verticals || [],
                          vehicleTypesByVertical: rec.vehicleTypesByVertical || {},
                          categoryId: rec.categoryId || formData.categoryId,
                          accessoryCategory: rec.accessoryCategories?.[0] || formData.accessoryCategory,
                        });
                        toast({
                          title: "AI Suggestions Applied",
                          description: rec.shortName 
                            ? `Name shortened to "${rec.shortName}" • ${rec.verticals.join(", ")}`
                            : `Suggested: ${rec.verticals.join(", ")}${rec.accessoryCategories?.[0] ? ` • ${rec.accessoryCategories[0]}` : ""}`,
                        });
                      }
                    } catch {
                      toast({ variant: "destructive", title: "Error", description: "Failed to get AI suggestions" });
                    } finally {
                      setIsLoadingRecommendations(false);
                    }
                  }}
                  data-testid="button-ai-suggest"
                >
                  {isLoadingRecommendations ? (
                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4 mr-1" />
                  )}
                  AI Suggest
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                Select verticals, then optionally choose specific types within each
              </p>
              <div className="grid grid-cols-3 gap-2">
                {VERTICALS.map((v) => (
                  <div key={v.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={`vertical-${v.value}`}
                      checked={formData.verticals.includes(v.value)}
                      onCheckedChange={() => toggleVertical(v.value)}
                      data-testid={`checkbox-vertical-${v.value}`}
                    />
                    <Label htmlFor={`vertical-${v.value}`} className="text-sm font-normal">
                      {v.label}
                    </Label>
                  </div>
                ))}
              </div>

              {/* Show vehicle types for selected verticals */}
              {formData.verticals.length > 0 && (
                <div className="space-y-3 mt-4 pt-3 border-t">
                  <Label className="text-sm font-medium">Vehicle Types (optional)</Label>
                  <p className="text-xs text-muted-foreground">
                    Leave all unchecked to show on ALL types. Check specific types to limit visibility.
                  </p>
                  {formData.verticals.map((vertical) => {
                    const verticalLabel = VERTICALS.find(v => v.value === vertical)?.label || vertical;
                    const types = VEHICLE_TYPES_BY_VERTICAL[vertical] || [];
                    const selectedTypes = formData.vehicleTypesByVertical[vertical] || [];
                    const allSelected = types.length > 0 && selectedTypes.length === types.length;
                    
                    return (
                      <div key={vertical} className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-primary">{verticalLabel} Types</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleAllTypesForVertical(vertical)}
                            className="text-xs h-6"
                          >
                            {allSelected ? "Deselect All" : "Select All"}
                          </Button>
                        </div>
                        <div className="grid grid-cols-2 gap-1 pl-2">
                          {types.map((type) => (
                            <div key={type} className="flex items-center space-x-2">
                              <Checkbox
                                id={`type-${vertical}-${type}`}
                                checked={selectedTypes.includes(type)}
                                onCheckedChange={() => toggleVehicleType(vertical, type)}
                                data-testid={`checkbox-type-${vertical}-${type.replace(/\s+/g, '-').toLowerCase()}`}
                              />
                              <Label 
                                htmlFor={`type-${vertical}-${type}`} 
                                className="text-xs font-normal cursor-pointer"
                              >
                                {type}
                              </Label>
                            </div>
                          ))}
                        </div>
                        {selectedTypes.length === 0 && (
                          <p className="text-xs text-muted-foreground pl-2 italic">
                            No types selected = shows on all {verticalLabel} vehicles
                          </p>
                        )}
                        {selectedTypes.length > 0 && (
                          <p className="text-xs text-muted-foreground pl-2">
                            Selected: {selectedTypes.join(", ")}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Accessory Category Selector */}
            {formData.verticals.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="accessoryCategory">Accessory Category</Label>
                <p className="text-xs text-muted-foreground">
                  Select the product category based on the selected verticals
                </p>
                <Select
                  value={formData.accessoryCategory}
                  onValueChange={(value) => setFormData({ ...formData, accessoryCategory: value })}
                >
                  <SelectTrigger data-testid="select-accessory-category">
                    <SelectValue placeholder="Select accessory category" />
                  </SelectTrigger>
                  <SelectContent>
                    {formData.verticals.map((vertical) => {
                      const config = accessoriesConfig[vertical];
                      if (!config) return null;
                      return (
                        <div key={vertical}>
                          <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground bg-muted/50">
                            {config.verticalName}: {config.tagline}
                          </div>
                          {config.subCategories.map((sub) => (
                            <SelectItem key={sub.id} value={sub.id}>
                              {sub.name}
                            </SelectItem>
                          ))}
                        </div>
                      );
                    })}
                  </SelectContent>
                </Select>
                {formData.accessoryCategory && (
                  <p className="text-xs text-muted-foreground">
                    Selected: {getAllAccessoryCategories().find(c => c.id === formData.accessoryCategory)?.name}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-2">
              <Label>Product Images</Label>
              <div className="flex gap-2">
                <Input
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  placeholder="Paste ImageKit or image URL"
                  className="flex-1"
                />
                <Button type="button" onClick={addImage} variant="secondary">
                  Add
                </Button>
                <Button 
                  type="button" 
                  variant="outline"
                  disabled={isUploadingImages}
                  data-testid="button-upload-product-images"
                  onClick={() => {
                    const input = document.createElement('input');
                    input.type = 'file';
                    input.accept = 'image/*';
                    input.multiple = true;
                    input.onchange = async (e) => {
                      const files = (e.target as HTMLInputElement).files;
                      if (!files || files.length === 0) return;
                      
                      setIsUploadingImages(true);
                      try {
                        const formDataUpload = new FormData();
                        for (let i = 0; i < files.length; i++) {
                          formDataUpload.append('files', files[i]);
                        }
                        
                        const res = await fetch('/api/admin/products/upload-image', {
                          method: 'POST',
                          credentials: 'include',
                          body: formDataUpload,
                        });
                        
                        if (!res.ok) {
                          const err = await res.json().catch(() => ({}));
                          throw new Error(err.error || 'Upload failed');
                        }
                        
                        const data = await res.json();
                        if (data.urls && data.urls.length > 0) {
                          setFormData(prev => ({
                            ...prev,
                            images: [...prev.images, ...data.urls]
                          }));
                          toast({ title: `Uploaded ${data.urls.length} image(s)` });
                        }
                        if (data.errors) {
                          toast({ 
                            title: 'Some uploads failed', 
                            description: data.errors.join(', '), 
                            variant: 'destructive' 
                          });
                        }
                      } catch (err: any) {
                        console.error('Upload error:', err);
                        toast({ title: 'Upload failed', description: err.message, variant: 'destructive' });
                      } finally {
                        setIsUploadingImages(false);
                      }
                    };
                    input.click();
                  }}
                >
                  {isUploadingImages ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  <span className="ml-1">Upload</span>
                </Button>
              </div>
              {formData.images.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {formData.images.map((url, idx) => (
                    <div key={idx} className="relative group">
                      <img
                        src={url}
                        alt={`Product ${idx + 1}`}
                        className="w-16 h-16 object-cover rounded"
                      />
                      <button
                        type="button"
                        onClick={() => removeImage(url)}
                        className="absolute -top-1 -right-1 bg-destructive text-white rounded-full w-5 h-5 text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                        data-testid={`button-remove-image-${idx}`}
                      >
                        x
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-4 border-t">
              <div className="flex items-center space-x-2">
                <Switch
                  id="isFeatured"
                  checked={formData.isFeatured}
                  onCheckedChange={(checked) => setFormData({ ...formData, isFeatured: checked })}
                />
                <Label htmlFor="isFeatured" className="flex items-center gap-1">
                  <Star className="h-4 w-4" />
                  Featured
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  id="isActive"
                  checked={formData.isActive}
                  onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                />
                <Label htmlFor="isActive">Active</Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsCreating(false);
                setEditingProduct(null);
                resetForm();
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={
                !formData.name ||
                !formData.price ||
                !formData.externalUrl ||
                formData.verticals.length === 0 ||
                createMutation.isPending ||
                updateMutation.isPending
              }
              data-testid="button-save-product"
            >
              {(createMutation.isPending || updateMutation.isPending) && (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              )}
              {editingProduct ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteConfirm} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Product</DialogTitle>
          </DialogHeader>
          <p>Are you sure you want to delete this product? This action cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteConfirm && deleteMutation.mutate(deleteConfirm)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAmazonImport} onOpenChange={setShowAmazonImport}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5" />
              Import from Amazon
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="space-y-2">
              <Label htmlFor="amazonUrl" className="flex items-center gap-2">
                <Link2 className="h-4 w-4" />
                Amazon Product URL *
              </Label>
              <div className="flex gap-2">
                <Input
                  id="amazonUrl"
                  value={amazonUrl}
                  onChange={(e) => handleAmazonUrlChange(e.target.value)}
                  placeholder="https://www.amazon.com/dp/B08XYZ1234 or product page URL"
                  className="flex-1"
                  data-testid="input-amazon-url"
                />
                {amazonUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => window.open(amazonUrl, '_blank')}
                    title="Open product page"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                )}
              </div>
              {amazonUrl && isValidAmazonUrl(amazonUrl) && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm">
                    {extractedAsin ? (
                      <>
                        <Badge variant="secondary" className="font-mono">ASIN: {extractedAsin}</Badge>
                        <span className="text-green-600">Valid Amazon product</span>
                      </>
                    ) : (
                      <span className="text-blue-600">Amazon link detected - click Auto-Fetch to load product</span>
                    )}
                  </div>
                  <Button
                    type="button"
                    onClick={() => amazonFetchMutation.mutate(amazonUrl)}
                    disabled={amazonFetchMutation.isPending}
                    className="bg-gradient-to-r from-amber-500 to-orange-500 hover:opacity-90 text-white"
                    data-testid="button-auto-fetch-amazon"
                  >
                    {amazonFetchMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Fetching...
                      </>
                    ) : (
                      <>
                        <Search className="h-4 w-4 mr-2" />
                        Auto-Fetch Data
                      </>
                    )}
                  </Button>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Paste an Amazon product URL (must contain /dp/ like amazon.com/dp/B08XYZ1234).
              </p>
            </div>

            <div className="border-t pt-4">
              <h3 className="font-medium mb-3 flex items-center gap-2">
                <Package className="h-4 w-4" />
                Product Details
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                {amazonFetchMutation.isSuccess ? "Review and edit the auto-filled details:" : "Product details will be auto-filled, or enter manually:"}
              </p>
              
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="import-name">Product Name *</Label>
                    <Input
                      id="import-name"
                      value={amazonImportData.name}
                      onChange={(e) => setAmazonImportData({...amazonImportData, name: e.target.value})}
                      placeholder="Copy from Amazon title"
                      data-testid="input-import-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="import-brand">Brand</Label>
                    <Input
                      id="import-brand"
                      value={amazonImportData.brand}
                      onChange={(e) => setAmazonImportData({...amazonImportData, brand: e.target.value})}
                      placeholder="Brand name"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="import-description">Description</Label>
                  <Textarea
                    id="import-description"
                    value={amazonImportData.description}
                    onChange={(e) => setAmazonImportData({...amazonImportData, description: e.target.value})}
                    placeholder="Copy key features/bullet points"
                    rows={3}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="import-price">Price *</Label>
                    <Input
                      id="import-price"
                      type="number"
                      step="0.01"
                      value={amazonImportData.price}
                      onChange={(e) => setAmazonImportData({...amazonImportData, price: e.target.value})}
                      placeholder="99.99"
                      data-testid="input-import-price"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="import-sale-price">Sale Price (if on sale)</Label>
                    <Input
                      id="import-sale-price"
                      type="number"
                      step="0.01"
                      value={amazonImportData.salePrice}
                      onChange={(e) => setAmazonImportData({...amazonImportData, salePrice: e.target.value})}
                      placeholder="79.99"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="import-image">Main Image URL</Label>
                  <Input
                    id="import-image"
                    value={amazonImportData.imageUrl}
                    onChange={(e) => setAmazonImportData({...amazonImportData, imageUrl: e.target.value})}
                    placeholder="Right-click image > Copy image address"
                  />
                  <p className="text-xs text-muted-foreground">
                    Right-click on the product image and select "Copy image address"
                  </p>
                  {amazonImportData.imageUrl && (
                    <div className="mt-2">
                      <img 
                        src={amazonImportData.imageUrl} 
                        alt="Preview" 
                        className="w-24 h-24 object-contain rounded border"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* AI Recommendations Section */}
            {(isLoadingRecommendations || aiRecommendations) && (
              <div className="border-t pt-4">
                <h3 className="font-medium mb-3 flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-purple-500" />
                  AI Recommendations
                </h3>
                {isLoadingRecommendations ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing product for category, vertical, type, and accessory suggestions...
                  </div>
                ) : aiRecommendations && (
                  <div className="space-y-3 bg-purple-50 dark:bg-purple-950/30 rounded-lg p-3">
                    {aiRecommendations.shortName && (
                      <div className="flex flex-wrap gap-2 items-center">
                        <span className="text-sm font-medium">Shortened Name:</span>
                        <Badge variant="secondary" className="text-xs">
                          {aiRecommendations.shortName}
                        </Badge>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 items-center">
                      <span className="text-sm font-medium">Verticals:</span>
                      {aiRecommendations.verticals.map((v) => (
                        <Badge key={v} variant="secondary" className="capitalize">
                          {v}
                        </Badge>
                      ))}
                    </div>
                    {Object.keys(aiRecommendations.vehicleTypesByVertical || {}).length > 0 && (
                      <div className="flex flex-wrap gap-2 items-start">
                        <span className="text-sm font-medium">Vehicle Types:</span>
                        <div className="flex flex-wrap gap-1">
                          {Object.entries(aiRecommendations.vehicleTypesByVertical).map(([v, types]) => (
                            types.length > 0 ? (
                              <span key={v} className="text-xs">
                                <span className="font-medium capitalize">{v}:</span> {types.join(", ")}
                              </span>
                            ) : null
                          ))}
                        </div>
                      </div>
                    )}
                    {aiRecommendations.accessoryCategories?.length > 0 && (
                      <div className="flex flex-wrap gap-2 items-center">
                        <span className="text-sm font-medium">Accessory Categories:</span>
                        {aiRecommendations.accessoryCategories.map((catId) => {
                          const allCats = getAllAccessoryCategories();
                          const catInfo = allCats.find(c => c.id === catId);
                          return (
                            <Badge key={catId} variant="outline" className="text-xs">
                              {catInfo ? `${catInfo.name} (${catInfo.verticalName})` : catId}
                            </Badge>
                          );
                        })}
                      </div>
                    )}
                    {aiRecommendations.categoryName && (
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">Legacy Category:</span>
                        <Badge variant="outline">{aiRecommendations.categoryName}</Badge>
                        {aiRecommendations.categoryId ? (
                          <span className="text-xs text-green-600">Auto-selected</span>
                        ) : (
                          <span className="text-xs text-amber-600">No exact match</span>
                        )}
                      </div>
                    )}
                    <div className="text-xs text-muted-foreground">
                      <span className="font-medium">Confidence:</span> {aiRecommendations.confidence} 
                      {aiRecommendations.reasoning && ` • ${aiRecommendations.reasoning}`}
                    </div>
                    <p className="text-xs text-muted-foreground italic">
                      All suggestions will be pre-selected in the form. You can uncheck any you don&apos;t want.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowAmazonImport(false);
                setAmazonUrl("");
                setExtractedAsin(null);
                setAmazonImportData({
                  name: "",
                  brand: "",
                  description: "",
                  price: "",
                  salePrice: "",
                  imageUrl: "",
                  additionalImages: [],
                });
                setAiRecommendations(null);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={transferToProductForm}
              disabled={!amazonImportData.name || !amazonImportData.price || (!extractedAsin && !amazonUrl) || isLoadingRecommendations}
              data-testid="button-transfer-import"
            >
              Continue to Product Form
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showExtractProduct} onOpenChange={setShowExtractProduct}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5" />
              Extract Product from URL
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <p className="text-sm text-muted-foreground">
              Paste a product page URL and AI will automatically extract the product details for you.
            </p>
            <div className="space-y-2">
              <Label htmlFor="extractUrl">Product URL</Label>
              <div className="flex gap-2">
                <Input
                  id="extractUrl"
                  value={extractUrl}
                  onChange={(e) => setExtractUrl(e.target.value)}
                  placeholder="https://example.com/product-page"
                  className="flex-1"
                  data-testid="input-extract-url"
                />
                {extractUrl && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => window.open(extractUrl, '_blank')}
                    title="Open product page"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Works with most e-commerce product pages. For Amazon products, use the Import from Amazon feature instead.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowExtractProduct(false);
                setExtractUrl("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!extractUrl.trim()) {
                  toast({ variant: "destructive", title: "Error", description: "Please enter a URL" });
                  return;
                }
                setIsExtracting(true);
                try {
                  const res = await fetch("/api/admin/products/extract", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ url: extractUrl.trim() }),
                  });
                  const data = await res.json();
                  if (!res.ok) {
                    throw new Error(data.error || "Failed to extract product");
                  }
                  
                  const productName = data.data.name || "";
                  const productDescription = data.data.description || "";
                  const brand = data.data.brand || "";
                  
                  let aiVerticals: string[] = [];
                  let aiVehicleTypes: Record<string, string[]> = {};
                  let aiCategoryId = "";
                  let aiAccessoryCategory = "";
                  
                  let aiShortName = "";
                  try {
                    const recRes = await fetch("/api/admin/products/recommend-category", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ productName, productDescription, brand }),
                    });
                    const recData = await recRes.json();
                    if (recData.success && recData.recommendations) {
                      aiVerticals = recData.recommendations.verticals || [];
                      aiVehicleTypes = recData.recommendations.vehicleTypesByVertical || {};
                      aiCategoryId = recData.recommendations.categoryId || "";
                      aiAccessoryCategory = recData.recommendations.accessoryCategories?.[0] || "";
                      aiShortName = recData.recommendations.shortName || "";
                      toast({
                        title: "AI Auto-Categorized",
                        description: `Suggested: ${aiVerticals.join(", ")}${aiAccessoryCategory ? ` • ${aiAccessoryCategory}` : ""}`,
                      });
                    }
                  } catch {
                    console.error("Failed to get AI recommendations for extracted product");
                  }
                  
                  setFormData({
                    name: aiShortName || productName,
                    description: productDescription,
                    brand: brand,
                    sku: "",
                    price: data.data.price?.toString() || "",
                    salePrice: data.data.salePrice?.toString() || "",
                    externalUrl: data.data.sourceUrl || extractUrl,
                    images: data.data.images || [],
                    categoryId: aiCategoryId,
                    accessoryCategory: aiAccessoryCategory,
                    isFeatured: false,
                    isActive: true,
                    verticals: aiVerticals,
                    vehicleTypesByVertical: aiVehicleTypes,
                  });
                  setShowExtractProduct(false);
                  setExtractUrl("");
                  setIsCreating(true);
                  toast({ title: "Success", description: "Product data extracted with AI categories! Review and save." });
                } catch (error: any) {
                  toast({ variant: "destructive", title: "Extraction Failed", description: error.message });
                } finally {
                  setIsExtracting(false);
                }
              }}
              disabled={isExtracting || !extractUrl.trim()}
              data-testid="button-extract-submit"
            >
              {isExtracting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Extracting...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  Extract Product
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
        </div>
      </div>
    </AdminPageWrapper>
  );
}
