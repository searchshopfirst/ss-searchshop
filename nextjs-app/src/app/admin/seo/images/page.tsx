"use client";

import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Image as ImageIcon,
  Trash2,
  Edit,
  RefreshCw,
  Upload,
  Search,
  AlertTriangle,
  Download,
  CheckCircle,
  XCircle,
  Loader2,
  ArrowLeft,
  Car,
  Building2,
  LayoutTemplate,
  Camera,
  Globe,
  Database,
  Sparkles,
  ChevronRight,
  X,
  Save,
} from "lucide-react";
import Link from "next/link";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

interface SiteImage {
  id: string;
  fileId: string;
  fileName: string;
  filePath: string;
  fileUrl: string;
  altText: string | null;
  title: string | null;
  fileSize: number | null;
  width: number | null;
  height: number | null;
  mimeType: string | null;
  category: string;
  vertical: string | null;
  referenceCount: number;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ImagesResponse {
  images: SiteImage[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats: {
    total: number;
    unused: number;
    byCategory: Record<string, number>;
  };
}

interface ImageSource {
  source: string;
  count: number;
  sampleUrls: string[];
  samplePaths?: string[];
  description: string;
}

interface FolderInfo {
  path: string;
  count: number;
  totalSize: number;
}

interface DiscoveryResponse {
  sources: ImageSource[];
  totalImages: number;
  imagekitFolders: { path: string; count: number }[];
  imagekitTotal: number;
  localFolders: {
    nextjsPublic: FolderInfo[];
    rootPublic: FolderInfo[];
    attachedAssets: FolderInfo[];
  };
  urlPatterns: { patterns: { domain: string; count: number }[] };
  summary: {
    databaseImages: number;
    imagekitImages: number;
    sourceCount: number;
  };
}

interface SourceImageDetail {
  id: string;
  url: string;
  fileName: string;
  filePath: string;
  altText: string | null;
  source: string;
  sourceId: string | number;
  context?: string;
  referenceCount: number;
}

interface SourceImagesResponse {
  images: SourceImageDetail[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  source: string;
}

function formatBytes(bytes: number | null): string {
  if (!bytes) return "Unknown";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

const SOURCE_ICONS: Record<string, any> = {
  vehicle_images: Car,
  dealer_logos: Building2,
  banner_templates: LayoutTemplate,
  listing_photos: Camera,
  static_website_images: ImageIcon,
  static_nextjs_public: Globe,
  static_root_public: Database,
  attached_assets: Sparkles,
};

const SOURCE_COLORS: Record<string, string> = {
  vehicle_images: "text-blue-500",
  dealer_logos: "text-purple-500",
  banner_templates: "text-orange-500",
  listing_photos: "text-green-500",
  static_website_images: "text-cyan-500",
  static_nextjs_public: "text-cyan-500",
  static_root_public: "text-indigo-500",
  attached_assets: "text-pink-500",
};

export default function ImageManagementPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [activeTab, setActiveTab] = useState("discovery");
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [unusedOnly, setUnusedOnly] = useState(false);
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [editingImage, setEditingImage] = useState<SiteImage | null>(null);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);
  
  const [selectedSource, setSelectedSource] = useState<string | null>(null);
  const [sourceDetailPage, setSourceDetailPage] = useState(1);
  const [sourceSearch, setSourceSearch] = useState("");
  const [editingSourceImage, setEditingSourceImage] = useState<SourceImageDetail | null>(null);
  const [editFileName, setEditFileName] = useState("");
  const [editAltText, setEditAltText] = useState("");
  const [deletingSourceImage, setDeletingSourceImage] = useState<SourceImageDetail | null>(null);
  const [purgeFromStorage, setPurgeFromStorage] = useState(false);
  const [selectedSourceImages, setSelectedSourceImages] = useState<SourceImageDetail[]>([]);
  const [bulkDeleteSourceOpen, setBulkDeleteSourceOpen] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const { data: discoveryData, isLoading: discoveryLoading, refetch: refetchDiscovery } = useQuery<DiscoveryResponse>({
    queryKey: ["/api/admin/site-images/discover"],
    queryFn: async () => {
      const res = await fetch("/api/admin/site-images/discover", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to discover images");
      return res.json();
    },
  });

  const { data: sourceImagesData, isLoading: sourceImagesLoading, refetch: refetchSourceImages } = useQuery<SourceImagesResponse>({
    queryKey: ["/api/admin/site-images/by-source", selectedSource, sourceDetailPage, sourceSearch],
    queryFn: async () => {
      const params = new URLSearchParams({
        source: selectedSource!,
        page: String(sourceDetailPage),
        limit: "50",
      });
      if (sourceSearch) params.set("search", sourceSearch);
      const res = await fetch(`/api/admin/site-images/by-source?${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch source images");
      return res.json();
    },
    enabled: !!selectedSource,
  });

  const updateReferenceMutation = useMutation({
    mutationFn: async (params: {
      source: string;
      sourceId: string | number;
      oldUrl: string;
      newFileName?: string;
      altText?: string;
    }) => {
      const res = await fetch("/api/admin/site-images/update-reference", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
        credentials: "include",
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Update failed");
      }
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Image Updated",
        description: data.message,
      });
      setEditingSourceImage(null);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/site-images/by-source"] });
    },
    onError: (error: Error) => {
      toast({ title: "Update Failed", description: error.message, variant: "destructive" });
    },
  });

  const deleteSourceImageMutation = useMutation({
    mutationFn: async (params: {
      source: string;
      sourceId: string | number;
      url: string;
      purgeFromStorage: boolean;
    }) => {
      const res = await fetch("/api/admin/site-images/delete-source-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
        credentials: "include",
      });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Delete failed");
      }
      return res.json();
    },
    onSuccess: (data, variables) => {
      toast({
        title: "Image Deleted",
        description: data.message,
      });
      setDeletingSourceImage(null);
      setPurgeFromStorage(false);
      // Nuclear: directly update the cache to remove the deleted image
      queryClient.setQueryData<SourceImagesResponse>(
        ["/api/admin/site-images/by-source", selectedSource, sourceDetailPage, sourceSearch],
        (old) => {
          if (!old) return old;
          const newImages = old.images.filter(img => img.url !== variables.url);
          const newTotal = old.pagination.total - 1;
          const newTotalPages = Math.ceil(newTotal / 50) || 1;
          // If current page is now empty and not page 1, go back a page
          if (newImages.length === 0 && sourceDetailPage > 1) {
            setSourceDetailPage(sourceDetailPage - 1);
          }
          return { ...old, images: newImages, pagination: { ...old.pagination, total: newTotal, totalPages: newTotalPages } };
        }
      );
      refetchDiscovery();
    },
    onError: (error: Error) => {
      toast({ title: "Delete Failed", description: error.message, variant: "destructive" });
    },
  });

  const handleEditSourceImage = (image: SourceImageDetail) => {
    setEditingSourceImage(image);
    setEditFileName(image.fileName);
    setEditAltText(image.altText || "");
  };

  const handleSaveSourceImage = () => {
    if (!editingSourceImage) return;
    
    const fileNameChanged = editFileName !== editingSourceImage.fileName;
    
    updateReferenceMutation.mutate({
      source: editingSourceImage.source,
      sourceId: editingSourceImage.sourceId,
      oldUrl: editingSourceImage.url,
      newFileName: fileNameChanged ? editFileName : undefined,
      altText: editAltText,
    });
  };

  const handleBulkDeleteSourceImages = async () => {
    if (selectedSourceImages.length === 0) return;
    
    setBulkDeleting(true);
    let successCount = 0;
    let failCount = 0;
    
    for (const image of selectedSourceImages) {
      try {
        const res = await fetch("/api/admin/site-images/delete-source-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            source: image.source,
            sourceId: image.sourceId,
            url: image.url,
            purgeFromStorage: false,
          }),
          credentials: "include",
        });
        if (res.ok) {
          successCount++;
        } else {
          failCount++;
        }
      } catch {
        failCount++;
      }
    }
    
    setBulkDeleting(false);
    setBulkDeleteSourceOpen(false);
    setSelectedSourceImages([]);
    
    // Nuclear: directly update the cache to remove all deleted images
    const deletedUrls = new Set(selectedSourceImages.map(img => img.url));
    queryClient.setQueryData<SourceImagesResponse>(
      ["/api/admin/site-images/by-source", selectedSource, sourceDetailPage, sourceSearch],
      (old) => {
        if (!old) return old;
        const newImages = old.images.filter(img => !deletedUrls.has(img.url));
        const newTotal = old.pagination.total - successCount;
        const newTotalPages = Math.ceil(newTotal / 50) || 1;
        // If current page is now empty and not page 1, go back a page
        if (newImages.length === 0 && sourceDetailPage > 1) {
          setSourceDetailPage(Math.min(sourceDetailPage - 1, newTotalPages));
        }
        return { ...old, images: newImages, pagination: { ...old.pagination, total: newTotal, totalPages: newTotalPages } };
      }
    );
    
    toast({
      title: "Bulk Delete Complete",
      description: `Deleted ${successCount} image(s)${failCount > 0 ? `, ${failCount} failed` : ""}`,
    });
    
    refetchDiscovery();
  };

  const toggleSourceImageSelection = (image: SourceImageDetail) => {
    setSelectedSourceImages(prev => {
      const isSelected = prev.some(i => i.id === image.id);
      if (isSelected) {
        return prev.filter(i => i.id !== image.id);
      } else {
        return [...prev, image];
      }
    });
  };

  const toggleAllSourceImages = () => {
    if (!sourceImagesData?.images) return;
    if (selectedSourceImages.length === sourceImagesData.images.length) {
      setSelectedSourceImages([]);
    } else {
      setSelectedSourceImages([...sourceImagesData.images]);
    }
  };

  const { data, isLoading, refetch } = useQuery<ImagesResponse>({
    queryKey: ["/api/admin/site-images", page, category, search, unusedOnly],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        limit: "50",
      });
      if (category !== "all") params.set("category", category);
      if (search) params.set("search", search);
      if (unusedOnly) params.set("unusedOnly", "true");
      
      const res = await fetch(`/api/admin/site-images?${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch images");
      return res.json();
    },
  });

  const scanMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/site-images/scan", { method: "POST", credentials: "include" });
      if (!res.ok) throw new Error("Scan failed");
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Scan Complete",
        description: `Scanned ${data.scanned} images, updated ${data.updated} references.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/site-images"] });
    },
    onError: () => {
      toast({ title: "Scan Failed", variant: "destructive" });
    },
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/site-images/sync-imagekit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder: "/site" }),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Sync failed");
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Sync Complete",
        description: `Found ${data.found} files, added ${data.added} new images.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/site-images"] });
    },
    onError: () => {
      toast({ title: "Sync Failed", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (updates: { id: string; altText?: string; title?: string; fileName?: string }) => {
      const res = await fetch(`/api/admin/site-images/${updates.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Update failed");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Image Updated" });
      setEditingImage(null);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/site-images"] });
    },
    onError: () => {
      toast({ title: "Update Failed", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/site-images/${id}`, { method: "DELETE", credentials: "include" });
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Delete failed");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Image Deleted" });
      setDeleteConfirmOpen(false);
      setEditingImage(null);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/site-images"] });
    },
    onError: (error: Error) => {
      toast({ title: "Delete Failed", description: error.message, variant: "destructive" });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (params: { ids?: string[]; unusedOnly?: boolean }) => {
      const res = await fetch("/api/admin/site-images/bulk-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Bulk delete failed");
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Bulk Delete Complete",
        description: `Deleted ${data.deleted} images${data.failed > 0 ? `, ${data.failed} failed` : ""}.`,
      });
      setSelectedImages([]);
      setBulkDeleteConfirmOpen(false);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/site-images"] });
    },
    onError: () => {
      toast({ title: "Bulk Delete Failed", variant: "destructive" });
    },
  });

  const handleSelectAll = useCallback(() => {
    if (!data?.images) return;
    if (selectedImages.length === data.images.length) {
      setSelectedImages([]);
    } else {
      setSelectedImages(data.images.map((img) => img.id));
    }
  }, [data?.images, selectedImages.length]);

  const handleSelectImage = useCallback((id: string) => {
    setSelectedImages((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  }, []);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/admin/seo">
            <Button variant="ghost" size="icon" data-testid="button-back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Image Management</h1>
            <p className="text-muted-foreground">
              Discover and manage all images across your website
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => refetchDiscovery()}
          disabled={discoveryLoading}
          data-testid="button-refresh-discovery"
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${discoveryLoading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="discovery" data-testid="tab-discovery">
            <Sparkles className="h-4 w-4 mr-2" />
            Discovery
          </TabsTrigger>
          <TabsTrigger value="managed" data-testid="tab-managed">
            <ImageIcon className="h-4 w-4 mr-2" />
            Managed Images
          </TabsTrigger>
        </TabsList>

        <TabsContent value="discovery" className="space-y-6">
          {discoveryLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-32 w-full" />
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-48" />
                ))}
              </div>
            </div>
          ) : discoveryData ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-center gap-2">
                      <Database className="h-5 w-5 text-blue-500" />
                      <div>
                        <p className="text-2xl font-bold">{discoveryData.summary.databaseImages.toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">Database Images</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-center gap-2">
                      <Globe className="h-5 w-5 text-purple-500" />
                      <div>
                        <p className="text-2xl font-bold">{discoveryData.imagekitTotal.toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">ImageKit Files</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-5 w-5 text-green-500" />
                      <div>
                        <p className="text-2xl font-bold">{discoveryData.summary.sourceCount}</p>
                        <p className="text-xs text-muted-foreground">Active Sources</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-center gap-2">
                      <Globe className="h-5 w-5 text-orange-500" />
                      <div>
                        <p className="text-2xl font-bold">{discoveryData.urlPatterns.patterns.length}</p>
                        <p className="text-xs text-muted-foreground">External Domains</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Image Sources</CardTitle>
                    <CardDescription>All image types detected in your database</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {discoveryData.sources.map((source) => {
                      const Icon = SOURCE_ICONS[source.source] || ImageIcon;
                      const colorClass = SOURCE_COLORS[source.source] || "text-muted-foreground";
                      return (
                        <div
                          key={source.source}
                          className="border rounded-lg p-4 cursor-pointer hover-elevate transition-colors"
                          onClick={() => {
                            setSelectedSource(source.source);
                            setSourceDetailPage(1);
                            setSourceSearch("");
                          }}
                          data-testid={`source-card-${source.source}`}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <Icon className={`h-5 w-5 ${colorClass}`} />
                              <div>
                                <p className="font-medium capitalize">
                                  {source.source.replace(/_/g, " ")}
                                </p>
                                <p className="text-xs text-muted-foreground">{source.description}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="secondary">{source.count.toLocaleString()}</Badge>
                              <ChevronRight className="h-4 w-4 text-muted-foreground" />
                            </div>
                          </div>
                          {(source.sampleUrls.length > 0 || (source.samplePaths && source.samplePaths.length > 0)) && (
                            <div className="flex gap-2 mt-3 overflow-x-auto">
                              {source.sampleUrls.length > 0 ? (
                                source.sampleUrls.slice(0, 4).map((url, idx) => (
                                  <div key={idx} className="w-12 h-12 rounded overflow-hidden bg-muted flex-shrink-0">
                                    <img
                                      src={url.includes("ik.imagekit.io") ? `${url}?tr=w-100,h-100,c-at_least` : url}
                                      alt={`Sample ${idx + 1}`}
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                        (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48'%3E%3Crect fill='%23f0f0f0' width='48' height='48'/%3E%3C/svg%3E";
                                      }}
                                    />
                                  </div>
                                ))
                              ) : source.samplePaths && source.samplePaths.length > 0 ? (
                                source.samplePaths.slice(0, 4).map((filePath, idx) => (
                                  <div key={idx} className="w-12 h-12 rounded overflow-hidden bg-muted flex-shrink-0">
                                    <img
                                      src={filePath}
                                      alt={`Sample ${idx + 1}`}
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                        (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='48' height='48'%3E%3Crect fill='%23f0f0f0' width='48' height='48'/%3E%3C/svg%3E";
                                      }}
                                    />
                                  </div>
                                ))
                              ) : null}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>

                <div className="space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Image Hosting Domains</CardTitle>
                      <CardDescription>Where your images are hosted</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {discoveryData.urlPatterns.patterns.length > 0 ? (
                        <div className="space-y-2">
                          {discoveryData.urlPatterns.patterns.map((pattern) => (
                            <div key={pattern.domain} className="flex items-center justify-between py-2 border-b last:border-0">
                              <div className="flex items-center gap-2">
                                <Globe className="h-4 w-4 text-muted-foreground" />
                                <span className="text-sm font-mono">{pattern.domain}</span>
                              </div>
                              <Badge variant="outline">{pattern.count.toLocaleString()}</Badge>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">No external domains detected</p>
                      )}
                    </CardContent>
                  </Card>

                  {discoveryData.imagekitFolders.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">ImageKit Folders</CardTitle>
                        <CardDescription>Files stored in your ImageKit account</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          {discoveryData.imagekitFolders.map((folder) => (
                            <div key={folder.path} className="flex items-center justify-between py-2 border-b last:border-0">
                              <span className="text-sm font-mono">{folder.path}</span>
                              <Badge variant="outline">{folder.count.toLocaleString()}</Badge>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {discoveryData.localFolders && (
                    <>
                      {discoveryData.localFolders.nextjsPublic.length > 0 && (
                        <Card>
                          <CardHeader>
                            <CardTitle className="text-lg flex items-center gap-2">
                              <Globe className="h-5 w-5 text-cyan-500" />
                              Next.js Public Folders
                            </CardTitle>
                            <CardDescription>Folders in nextjs-app/public</CardDescription>
                          </CardHeader>
                          <CardContent>
                            <div className="space-y-2 max-h-60 overflow-y-auto">
                              {discoveryData.localFolders.nextjsPublic.map((folder) => (
                                <div key={folder.path} className="flex items-center justify-between py-2 border-b last:border-0">
                                  <span className="text-sm font-mono truncate flex-1">{folder.path}</span>
                                  <div className="flex items-center gap-2">
                                    <Badge variant="outline">{folder.count} files</Badge>
                                    <span className="text-xs text-muted-foreground">{formatBytes(folder.totalSize)}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </CardContent>
                        </Card>
                      )}

                      {discoveryData.localFolders.rootPublic.length > 0 && (
                        <Card>
                          <CardHeader>
                            <CardTitle className="text-lg flex items-center gap-2">
                              <Database className="h-5 w-5 text-indigo-500" />
                              Root Public Folders
                            </CardTitle>
                            <CardDescription>Folders in /public (legacy)</CardDescription>
                          </CardHeader>
                          <CardContent>
                            <div className="space-y-2 max-h-60 overflow-y-auto">
                              {discoveryData.localFolders.rootPublic.map((folder) => (
                                <div key={folder.path} className="flex items-center justify-between py-2 border-b last:border-0">
                                  <span className="text-sm font-mono truncate flex-1">{folder.path}</span>
                                  <div className="flex items-center gap-2">
                                    <Badge variant="outline">{folder.count} files</Badge>
                                    <span className="text-xs text-muted-foreground">{formatBytes(folder.totalSize)}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </CardContent>
                        </Card>
                      )}

                      {discoveryData.localFolders.attachedAssets.length > 0 && (
                        <Card>
                          <CardHeader>
                            <CardTitle className="text-lg flex items-center gap-2">
                              <Sparkles className="h-5 w-5 text-pink-500" />
                              Attached Assets Folders
                            </CardTitle>
                            <CardDescription>Uploaded assets and generated images</CardDescription>
                          </CardHeader>
                          <CardContent>
                            <div className="space-y-2 max-h-60 overflow-y-auto">
                              {discoveryData.localFolders.attachedAssets.map((folder) => (
                                <div key={folder.path} className="flex items-center justify-between py-2 border-b last:border-0">
                                  <span className="text-sm font-mono truncate flex-1">{folder.path}</span>
                                  <div className="flex items-center gap-2">
                                    <Badge variant="outline">{folder.count} files</Badge>
                                    <span className="text-xs text-muted-foreground">{formatBytes(folder.totalSize)}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </CardContent>
                        </Card>
                      )}
                    </>
                  )}
                </div>
              </div>
            </>
          ) : (
            <Card>
              <CardContent className="py-12 text-center">
                <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-orange-500" />
                <p>Failed to discover images. Please try again.</p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="managed" className="space-y-6">
          {data?.stats && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="text-2xl font-bold">{data.stats.total}</p>
                      <p className="text-xs text-muted-foreground">Total Images</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-orange-500" />
                    <div>
                      <p className="text-2xl font-bold">{data.stats.unused}</p>
                      <p className="text-xs text-muted-foreground">Unused Images</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-5 w-5 text-green-500" />
                    <div>
                      <p className="text-2xl font-bold">{data.stats.total - data.stats.unused}</p>
                      <p className="text-xs text-muted-foreground">In Use</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center gap-2">
                    <Download className="h-5 w-5 text-blue-500" />
                    <div>
                      <p className="text-2xl font-bold">{Object.keys(data.stats.byCategory).length}</p>
                      <p className="text-xs text-muted-foreground">Categories</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          <Card className="mb-6">
        <CardContent className="pt-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 flex-1 min-w-[200px]">
              <Search className="h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search images..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="flex-1"
                data-testid="input-search"
              />
            </div>

            <Select value={category} onValueChange={(v) => { setCategory(v); setPage(1); }}>
              <SelectTrigger className="w-[150px]" data-testid="select-category">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                <SelectItem value="general">General</SelectItem>
                <SelectItem value="banner">Banner</SelectItem>
                <SelectItem value="logo">Logo</SelectItem>
                <SelectItem value="hero">Hero</SelectItem>
                <SelectItem value="content">Content</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex items-center gap-2">
              <Checkbox
                id="unused"
                checked={unusedOnly}
                onCheckedChange={(v) => { setUnusedOnly(v === true); setPage(1); }}
                data-testid="checkbox-unused"
              />
              <Label htmlFor="unused" className="text-sm cursor-pointer">
                Unused only
              </Label>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => scanMutation.mutate()}
                disabled={scanMutation.isPending}
                data-testid="button-scan"
              >
                {scanMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-1" />
                )}
                Scan References
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => syncMutation.mutate()}
                disabled={syncMutation.isPending}
                data-testid="button-sync"
              >
                {syncMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : (
                  <Download className="h-4 w-4 mr-1" />
                )}
                Sync from ImageKit
              </Button>

              {data?.stats?.unused && data.stats.unused > 0 && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setBulkDeleteConfirmOpen(true)}
                  data-testid="button-purge-unused"
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Purge Unused ({data.stats.unused})
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-4">
              {Array(5).fill(0).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : !data?.images?.length ? (
            <div className="p-12 text-center text-muted-foreground">
              <ImageIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No images found</p>
              <p className="text-sm mt-2">
                Use "Sync from ImageKit" to import existing images
              </p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={selectedImages.length === data.images.length && data.images.length > 0}
                        onCheckedChange={handleSelectAll}
                        data-testid="checkbox-select-all"
                      />
                    </TableHead>
                    <TableHead className="w-16">Preview</TableHead>
                    <TableHead>File Name</TableHead>
                    <TableHead>Alt Text</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Refs</TableHead>
                    <TableHead>Uploaded</TableHead>
                    <TableHead className="w-20">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.images.map((image) => (
                    <TableRow key={image.id} data-testid={`row-image-${image.id}`}>
                      <TableCell>
                        <Checkbox
                          checked={selectedImages.includes(image.id)}
                          onCheckedChange={() => handleSelectImage(image.id)}
                          data-testid={`checkbox-image-${image.id}`}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="w-12 h-12 rounded overflow-hidden bg-muted">
                          <img
                            src={image.fileUrl + "?tr=w-100,h-100,c-at_least"}
                            alt={image.altText || image.fileName}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </TableCell>
                      <TableCell className="font-medium max-w-[200px] truncate">
                        {image.fileName}
                      </TableCell>
                      <TableCell className="max-w-[150px]">
                        {image.altText ? (
                          <span className="truncate block">{image.altText}</span>
                        ) : (
                          <span className="text-orange-500 text-sm flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            Missing
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{image.category}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatBytes(image.fileSize)}
                      </TableCell>
                      <TableCell>
                        {image.referenceCount > 0 ? (
                          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                            {image.referenceCount}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
                            0
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(image.createdAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setEditingImage(image)}
                            data-testid={`button-edit-${image.id}`}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {data.pagination.totalPages > 1 && (
                <div className="flex items-center justify-between p-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    Showing {(page - 1) * data.pagination.limit + 1} -{" "}
                    {Math.min(page * data.pagination.limit, data.pagination.total)} of{" "}
                    {data.pagination.total}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage(page - 1)}
                      data-testid="button-prev-page"
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= data.pagination.totalPages}
                      onClick={() => setPage(page + 1)}
                      data-testid="button-next-page"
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
        </TabsContent>
      </Tabs>

      <Dialog open={!!editingImage} onOpenChange={(open) => !open && setEditingImage(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Image</DialogTitle>
            <DialogDescription>
              Update image metadata for better SEO
            </DialogDescription>
          </DialogHeader>

          {editingImage && (
            <div className="grid gap-6">
              <div className="flex gap-6">
                <div className="w-48 h-48 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                  <img
                    src={editingImage.fileUrl + "?tr=w-400,h-400,c-at_least"}
                    alt={editingImage.altText || editingImage.fileName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 space-y-4">
                  <div>
                    <Label htmlFor="fileName">File Name (SEO-friendly)</Label>
                    <Input
                      id="fileName"
                      defaultValue={editingImage.fileName}
                      placeholder="descriptive-file-name.jpg"
                      data-testid="input-filename"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Use lowercase, hyphens, and descriptive terms
                    </p>
                  </div>
                  <div>
                    <Label htmlFor="altText">Alt Text</Label>
                    <Input
                      id="altText"
                      defaultValue={editingImage.altText || ""}
                      placeholder="Describe the image for accessibility"
                      data-testid="input-alt-text"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Describe what's in the image for screen readers and SEO
                    </p>
                  </div>
                  <div>
                    <Label htmlFor="title">Title</Label>
                    <Input
                      id="title"
                      defaultValue={editingImage.title || ""}
                      placeholder="Image title (optional)"
                      data-testid="input-title"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm text-muted-foreground border-t pt-4">
                <div>
                  {editingImage.width && editingImage.height && (
                    <span>{editingImage.width} x {editingImage.height}px</span>
                  )}
                  {editingImage.fileSize && (
                    <span className="ml-4">{formatBytes(editingImage.fileSize)}</span>
                  )}
                </div>
                <Badge variant={editingImage.referenceCount > 0 ? "default" : "destructive"}>
                  {editingImage.referenceCount} references
                </Badge>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            {editingImage?.referenceCount === 0 && (
              <Button
                variant="destructive"
                onClick={() => setDeleteConfirmOpen(true)}
                data-testid="button-delete-image"
              >
                <Trash2 className="h-4 w-4 mr-1" />
                Delete
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => setEditingImage(null)}
              data-testid="button-cancel-edit"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!editingImage) return;
                const fileName = (document.getElementById("fileName") as HTMLInputElement)?.value;
                const altText = (document.getElementById("altText") as HTMLInputElement)?.value;
                const title = (document.getElementById("title") as HTMLInputElement)?.value;
                updateMutation.mutate({
                  id: editingImage.id,
                  fileName,
                  altText,
                  title,
                });
              }}
              disabled={updateMutation.isPending}
              data-testid="button-save-image"
            >
              {updateMutation.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Image</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete "{editingImage?.fileName}"? This will remove it from ImageKit permanently.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => editingImage && deleteMutation.mutate(editingImage.id)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkDeleteConfirmOpen} onOpenChange={setBulkDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Purge Unused Images</DialogTitle>
            <DialogDescription>
              This will permanently delete all {data?.stats?.unused || 0} unused images from ImageKit.
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkDeleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => bulkDeleteMutation.mutate({ unusedOnly: true })}
              disabled={bulkDeleteMutation.isPending}
            >
              {bulkDeleteMutation.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              Purge All Unused
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sheet open={!!selectedSource} onOpenChange={(open) => { if (!open) { setSelectedSource(null); setSelectedSourceImages([]); } }}>
        <SheetContent className="w-full sm:max-w-2xl overflow-hidden flex flex-col">
          <SheetHeader>
            <SheetTitle className="capitalize flex items-center gap-2">
              {selectedSource && SOURCE_ICONS[selectedSource] && (
                (() => {
                  const Icon = SOURCE_ICONS[selectedSource];
                  return <Icon className={`h-5 w-5 ${SOURCE_COLORS[selectedSource] || ""}`} />;
                })()
              )}
              {selectedSource?.replace(/_/g, " ")} Images
            </SheetTitle>
            <SheetDescription>
              Browse and edit images from this source
            </SheetDescription>
          </SheetHeader>

          <div className="flex items-center gap-2 py-4">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search images..."
              value={sourceSearch}
              onChange={(e) => {
                setSourceSearch(e.target.value);
                setSourceDetailPage(1);
              }}
              className="flex-1"
              data-testid="input-source-search"
            />
          </div>

          {sourceImagesData && sourceImagesData.images.length > 0 && (
            <div className="flex items-center justify-between py-2 border-b">
              <div className="flex items-center gap-2">
                <Checkbox
                  checked={selectedSourceImages.length === sourceImagesData.images.length && sourceImagesData.images.length > 0}
                  onCheckedChange={toggleAllSourceImages}
                  data-testid="checkbox-select-all-source-images"
                />
                <span className="text-sm text-muted-foreground">
                  {selectedSourceImages.length > 0 
                    ? `${selectedSourceImages.length} selected` 
                    : "Select all"}
                </span>
              </div>
              {selectedSourceImages.length > 0 && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setBulkDeleteSourceOpen(true)}
                  data-testid="button-bulk-delete-source"
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  Delete {selectedSourceImages.length}
                </Button>
              )}
            </div>
          )}

          <ScrollArea className="flex-1">
            {sourceImagesLoading ? (
              <div className="space-y-4 p-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-20 w-full" />
                ))}
              </div>
            ) : sourceImagesData?.images.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <ImageIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No images found</p>
              </div>
            ) : (
              <div className="space-y-2 pr-4">
                {sourceImagesData?.images.map((image) => (
                  <div
                    key={image.id}
                    className={`flex gap-4 p-3 border rounded-lg hover-elevate ${selectedSourceImages.some(i => i.id === image.id) ? 'border-primary bg-primary/5' : ''}`}
                    data-testid={`source-image-${image.id}`}
                  >
                    <div className="flex items-center">
                      <Checkbox
                        checked={selectedSourceImages.some(i => i.id === image.id)}
                        onCheckedChange={() => toggleSourceImageSelection(image)}
                        data-testid={`checkbox-source-image-${image.id}`}
                      />
                    </div>
                    <div className="w-16 h-16 rounded overflow-hidden bg-muted flex-shrink-0">
                      <img
                        src={image.url.includes("ik.imagekit.io") ? `${image.url}?tr=w-100,h-100,c-at_least` : image.url}
                        alt={image.altText || image.fileName}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64'%3E%3Crect fill='%23f0f0f0' width='64' height='64'/%3E%3C/svg%3E";
                        }}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{image.fileName}</p>
                      <p className="text-xs text-muted-foreground truncate">{image.filePath}</p>
                      {image.altText ? (
                        <p className="text-xs text-green-600 mt-1 truncate">Alt: {image.altText}</p>
                      ) : (
                        <p className="text-xs text-orange-500 mt-1 flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" /> No alt text
                        </p>
                      )}
                      {image.context && (
                        <p className="text-xs text-muted-foreground mt-1">{image.context}</p>
                      )}
                      <div className="flex items-center gap-2 mt-1">
                        {image.referenceCount === 0 ? (
                          <Badge variant="outline" className="text-green-600 border-green-300 text-xs">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Safe to delete
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-orange-600 border-orange-300 text-xs">
                            <AlertTriangle className="h-3 w-3 mr-1" />
                            {image.referenceCount} reference{image.referenceCount !== 1 ? 's' : ''}
                          </Badge>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEditSourceImage(image)}
                        data-testid={`edit-source-image-${image.id}`}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setDeletingSourceImage(image);
                          setPurgeFromStorage(false);
                        }}
                        data-testid={`delete-source-image-${image.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>

          {sourceImagesData && sourceImagesData.pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t">
              <p className="text-sm text-muted-foreground">
                Page {sourceDetailPage} of {sourceImagesData.pagination.totalPages}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={sourceDetailPage <= 1}
                  onClick={() => setSourceDetailPage(sourceDetailPage - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={sourceDetailPage >= sourceImagesData.pagination.totalPages}
                  onClick={() => setSourceDetailPage(sourceDetailPage + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <Dialog open={!!editingSourceImage} onOpenChange={(open) => !open && setEditingSourceImage(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Image Details</DialogTitle>
            <DialogDescription>
              Update the file name and alt text for SEO optimization
            </DialogDescription>
          </DialogHeader>

          {editingSourceImage && (
            <div className="space-y-4">
              <div className="flex gap-4">
                <div className="w-24 h-24 rounded overflow-hidden bg-muted flex-shrink-0">
                  <img
                    src={editingSourceImage.url.includes("ik.imagekit.io") ? `${editingSourceImage.url}?tr=w-200,h-200,c-at_least` : editingSourceImage.url}
                    alt={editingSourceImage.altText || editingSourceImage.fileName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-muted-foreground truncate">{editingSourceImage.filePath}</p>
                  {editingSourceImage.context && (
                    <p className="text-sm mt-1">{editingSourceImage.context}</p>
                  )}
                </div>
              </div>

              <div>
                <Label htmlFor="edit-filename">File Name</Label>
                <Input
                  id="edit-filename"
                  value={editFileName}
                  onChange={(e) => setEditFileName(e.target.value)}
                  placeholder="seo-friendly-filename.jpg"
                  data-testid="input-edit-filename"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Use lowercase, hyphens, descriptive terms
                </p>
                {selectedSource === "static_website_images" && (
                  <p className="text-xs text-orange-500 mt-1">
                    Static files cannot be renamed automatically - update in codebase
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="edit-alt">Alt Text</Label>
                <Input
                  id="edit-alt"
                  value={editAltText}
                  onChange={(e) => setEditAltText(e.target.value)}
                  placeholder="Descriptive alt text for accessibility"
                  data-testid="input-edit-alt"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Describe the image content for SEO and accessibility
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingSourceImage(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveSourceImage}
              disabled={updateReferenceMutation.isPending || selectedSource === "static_website_images"}
              data-testid="button-save-source-image"
            >
              {updateReferenceMutation.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              <Save className="h-4 w-4 mr-1" />
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deletingSourceImage} onOpenChange={(open) => !open && setDeletingSourceImage(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Delete Image
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to remove this image reference?
            </DialogDescription>
          </DialogHeader>

          {deletingSourceImage && (
            <div className="space-y-4">
              <div className="flex gap-4 p-3 border rounded-lg bg-muted/50">
                <div className="w-16 h-16 rounded overflow-hidden bg-muted flex-shrink-0">
                  <img
                    src={deletingSourceImage.url.includes("ik.imagekit.io") ? `${deletingSourceImage.url}?tr=w-100,h-100,c-at_least` : deletingSourceImage.url}
                    alt={deletingSourceImage.altText || deletingSourceImage.fileName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{deletingSourceImage.fileName}</p>
                  {deletingSourceImage.context && (
                    <p className="text-xs text-muted-foreground">{deletingSourceImage.context}</p>
                  )}
                </div>
              </div>

              {deletingSourceImage.referenceCount > 1 && (
                <div className="flex items-start gap-2 p-3 bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800 rounded-lg">
                  <AlertTriangle className="h-5 w-5 text-orange-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-orange-800 dark:text-orange-200 text-sm">
                      This image is used in {deletingSourceImage.referenceCount} places
                    </p>
                    <p className="text-xs text-orange-700 dark:text-orange-300 mt-1">
                      Deleting will only remove this specific reference. The image will still be used elsewhere.
                    </p>
                  </div>
                </div>
              )}

              {deletingSourceImage.referenceCount <= 1 && deletingSourceImage.url.includes("ik.imagekit.io") && (
                <div className="flex items-center gap-3 p-3 border rounded-lg">
                  <Checkbox
                    id="purge-storage"
                    checked={purgeFromStorage}
                    onCheckedChange={(checked) => setPurgeFromStorage(checked === true)}
                  />
                  <div className="flex-1">
                    <Label htmlFor="purge-storage" className="font-medium text-sm cursor-pointer">
                      Permanently delete from storage
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Also remove the image file from ImageKit. This cannot be undone.
                    </p>
                  </div>
                </div>
              )}

              {deletingSourceImage.referenceCount === 0 && (
                <div className="flex items-start gap-2 p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg">
                  <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-green-800 dark:text-green-200 text-sm">
                      Safe to delete
                    </p>
                    <p className="text-xs text-green-700 dark:text-green-300 mt-1">
                      This image has no other references and can be safely removed.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingSourceImage(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deletingSourceImage) {
                  deleteSourceImageMutation.mutate({
                    source: deletingSourceImage.source,
                    sourceId: deletingSourceImage.sourceId,
                    url: deletingSourceImage.url,
                    purgeFromStorage,
                  });
                }
              }}
              disabled={deleteSourceImageMutation.isPending}
              data-testid="button-confirm-delete-source-image"
            >
              {deleteSourceImageMutation.isPending && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              <Trash2 className="h-4 w-4 mr-1" />
              Delete Image
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkDeleteSourceOpen} onOpenChange={(open) => !open && setBulkDeleteSourceOpen(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Delete {selectedSourceImages.length} Images
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete {selectedSourceImages.length} selected image{selectedSourceImages.length !== 1 ? 's' : ''}? 
              This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
              {selectedSourceImages.slice(0, 10).map((image) => (
                <div key={image.id} className="w-12 h-12 rounded overflow-hidden bg-muted">
                  <img
                    src={image.url.includes("ik.imagekit.io") ? `${image.url}?tr=w-48,h-48,c-at_least` : image.url}
                    alt={image.fileName}
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
              {selectedSourceImages.length > 10 && (
                <div className="w-12 h-12 rounded bg-muted flex items-center justify-center text-xs text-muted-foreground">
                  +{selectedSourceImages.length - 10}
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkDeleteSourceOpen(false)} disabled={bulkDeleting}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleBulkDeleteSourceImages}
              disabled={bulkDeleting}
              data-testid="button-confirm-bulk-delete-source"
            >
              {bulkDeleting && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
              <Trash2 className="h-4 w-4 mr-1" />
              Delete All
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
