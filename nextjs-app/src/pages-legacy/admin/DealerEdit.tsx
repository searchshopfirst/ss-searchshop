import { useEffect, useState, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Save, Loader2, Upload, X, Sparkles, ExternalLink, CheckCircle2, TrendingUp, Star } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Dealer } from "@/lib/db/schema";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";

const SHOP_TYPES = ["ATV", "Auto", "Boat", "Cycle", "PWC", "RV", "Snowmobile"];

export default function DealerEdit() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("information");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const reviewAbortControllerRef = useRef<AbortController | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  
  // Review discovery state
  const [showDiscoveryDialog, setShowDiscoveryDialog] = useState(false);
  const [discoveredReviews, setDiscoveredReviews] = useState<any>(null);
  
  // Review aggregation state
  const [showAggregationResults, setShowAggregationResults] = useState(false);
  const [aggregationData, setAggregationData] = useState<any>(null);

  // Fetch dealer data
  const { data: dealerData, isLoading } = useQuery<{ dealer: Dealer }>({
    queryKey: ["/api/dealers", id],
  });

  // Form state
  const [formData, setFormData] = useState<Partial<Dealer>>({});

  // Initialize form data when dealer data loads
  useEffect(() => {
    if (dealerData?.dealer) {
      setFormData(dealerData.dealer);
    }
  }, [dealerData]);

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: (data: Partial<Dealer>) => 
      apiRequest("PUT", `/api/dealers/${id}`, data),
    onSuccess: () => {
      // Only invalidate the specific dealer and the active dealers list
      queryClient.invalidateQueries({ queryKey: ["/api/dealers", id] });
      queryClient.invalidateQueries({ queryKey: ["/api/dealers", "active-only"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dealers", "all"] });
      toast({
        title: "Success",
        description: "Dealer information updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update dealer",
        variant: "destructive",
      });
    },
  });

  // Logo upload mutation
  const uploadLogoMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("logo", file);

      // Create new abort controller for this upload
      abortControllerRef.current = new AbortController();

      const response = await fetch(`/api/dealers/${id}/upload-logo`, {
        method: "POST",
        body: formData,
        credentials: "include",
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Failed to upload logo" }));
        throw new Error(errorData.error || "Failed to upload logo");
      }

      return response.json();
    },
    onSuccess: (data) => {
      // Only invalidate the specific dealer and the active dealers list
      queryClient.invalidateQueries({ queryKey: ["/api/dealers", id] });
      queryClient.invalidateQueries({ queryKey: ["/api/dealers", "active-only"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dealers", "all"] });
      setFormData(prev => ({ ...prev, logoUrl: data.logoUrl }));
      setSelectedFile(null);
      setPreviewUrl(null);
      setUploadProgress(0);
      abortControllerRef.current = null;
      toast({
        title: "Success",
        description: "Logo uploaded successfully",
      });
    },
    onError: (error: any) => {
      setUploadProgress(0);
      abortControllerRef.current = null;
      
      // Don't show error toast if upload was cancelled
      if (error.name === "AbortError") {
        toast({
          title: "Cancelled",
          description: "Upload cancelled",
        });
        return;
      }
      
      toast({
        title: "Error",
        description: error.message || "Failed to upload logo",
        variant: "destructive",
      });
    },
  });

  // Cleanup abort controllers on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (reviewAbortControllerRef.current) {
        reviewAbortControllerRef.current.abort();
      }
    };
  }, []);

  // Review discovery mutation
  const discoverReviewsMutation = useMutation({
    mutationFn: async () => {
      reviewAbortControllerRef.current = new AbortController();
      const response = await fetch(`/api/dealers/${id}/discover-reviews`, {
        method: "POST",
        credentials: "include",
        signal: reviewAbortControllerRef.current.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Failed to discover reviews" }));
        throw new Error(errorData.error || "Failed to discover reviews");
      }

      return response.json();
    },
    onSuccess: (data) => {
      setDiscoveredReviews(data.reviews);
      setShowDiscoveryDialog(true);
      toast({
        title: "Reviews Discovered",
        description: "AI has found potential review sites for this dealer",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Discovery Failed",
        description: error.message || "Failed to discover review sites",
        variant: "destructive",
      });
    },
  });

  // Apply discovered reviews to form
  const handleApplyDiscoveredReviews = () => {
    if (!discoveredReviews) return;

    const updates: Partial<Dealer> = {};
    
    if (discoveredReviews.google?.url) {
      updates.reviewUrlGoogle = discoveredReviews.google.url;
    }
    if (discoveredReviews.yelp?.url) {
      updates.reviewUrlYelp = discoveredReviews.yelp.url;
    }
    if (discoveredReviews.facebook?.url) {
      updates.reviewUrlFacebook = discoveredReviews.facebook.url;
    }
    if (discoveredReviews.bbb?.url) {
      updates.reviewUrlBbb = discoveredReviews.bbb.url;
    }
    if (discoveredReviews.dealerrater?.url) {
      updates.reviewUrlDealerrater = discoveredReviews.dealerrater.url;
    }
    if (discoveredReviews.trustpilot?.url) {
      updates.reviewUrlTrustpilot = discoveredReviews.trustpilot.url;
    }
    if (discoveredReviews.consumerAffairs?.url) {
      updates.reviewUrlConsumerAffairs = discoveredReviews.consumerAffairs.url;
    }
    if (discoveredReviews.carsDotCom?.url) {
      updates.reviewUrlCarsDotCom = discoveredReviews.carsDotCom.url;
    }
    if (discoveredReviews.edmunds?.url) {
      updates.reviewUrlEdmunds = discoveredReviews.edmunds.url;
    }

    setFormData(prev => ({ ...prev, ...updates }));
    setShowDiscoveryDialog(false);
    
    toast({
      title: "URLs Applied",
      description: "Review URLs have been populated. Remember to save changes.",
    });
  };

  // Review aggregation mutation
  const aggregateReviewsMutation = useMutation({
    mutationFn: async () => {
      reviewAbortControllerRef.current = new AbortController();
      const response = await fetch(`/api/dealers/${id}/aggregate-reviews`, {
        method: "POST",
        credentials: "include",
        signal: reviewAbortControllerRef.current.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Failed to aggregate reviews" }));
        throw new Error(errorData.error || "Failed to aggregate reviews");
      }

      return response.json();
    },
    onSuccess: (data) => {
      setAggregationData(data.data);
      setShowAggregationResults(true);
      // Refresh dealer data to show updated scores
      queryClient.invalidateQueries({ queryKey: ["/api/dealers", id] });
      toast({
        title: "Reviews Aggregated",
        description: `Aggregate score: ${data.data.aggregateScore.toFixed(2)} from ${data.data.totalReviews} reviews`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Aggregation Failed",
        description: error.message || "Failed to aggregate reviews",
        variant: "destructive",
      });
    },
  });

  const handleInputChange = (field: keyof Dealer, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleShopTypeToggle = (shopType: string) => {
    const currentShopTypes = formData.shopTypes || [];
    const newShopTypes = currentShopTypes.includes(shopType)
      ? currentShopTypes.filter(t => t !== shopType)
      : [...currentShopTypes, shopType];
    handleInputChange("shopTypes", newShopTypes);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Client-side validation
    const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
    const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/svg+xml", "image/webp"];

    if (!ALLOWED_TYPES.includes(file.type)) {
      toast({
        title: "Invalid file type",
        description: "Only image files (JPEG, PNG, GIF, SVG, WebP) are allowed",
        variant: "destructive",
      });
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      toast({
        title: "File too large",
        description: "File size must be less than 5MB",
        variant: "destructive",
      });
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    setSelectedFile(file);
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreviewUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleUploadLogo = () => {
    if (selectedFile) {
      setUploadProgress(0);
      uploadLogoMutation.mutate(selectedFile);
    }
  };

  const handleCancelUpload = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setUploadProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Strip read-only fields before sending update
    const { id, createdAt, ...updateData } = formData;
    updateMutation.mutate(updateData);
  };

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!dealerData?.dealer) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white dark:bg-background">
        <div className="text-center">
          <h2 className="text-2xl font-semibold mb-2">Dealer Not Found</h2>
          <p className="text-muted-foreground mb-4">The dealer you're looking for doesn't exist.</p>
          <Button onClick={() => setLocation("/admin?tab=dealers")} data-testid="button-back-admin">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Admin
          </Button>
        </div>
      </div>
    );
  }

  const dealer = dealerData.dealer;

  return (
    <div className="min-h-screen bg-white dark:bg-background">
      {/* Header */}
      <header className="border-b bg-card">
        <div className="max-w-screen-2xl mx-auto px-2 md:px-8 py-3 md:py-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 md:gap-4 min-w-0 flex-1 overflow-hidden">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setLocation("/admin?tab=dealers")}
                data-testid="button-back-admin"
                className="hidden sm:inline-flex flex-shrink-0"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Admin
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setLocation("/admin?tab=dealers")}
                data-testid="button-back-admin-mobile"
                className="sm:hidden h-8 w-8 flex-shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <div className="min-w-0 flex-1 overflow-hidden">
                <h1 className="text-sm sm:text-lg md:text-2xl font-bold truncate">Edit Dealer</h1>
                <p className="text-xs md:text-sm text-muted-foreground truncate">{dealer.name}</p>
              </div>
            </div>
            <Button
              onClick={handleSubmit}
              disabled={updateMutation.isPending}
              data-testid="button-save-dealer"
              size="sm"
              className="flex-shrink-0"
            >
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  <span className="hidden md:inline">Saving...</span>
                  <span className="md:hidden">Save</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  <span className="hidden md:inline">Save Changes</span>
                  <span className="md:hidden">Save</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-screen-2xl mx-auto px-4 md:px-8 py-8">
        <form onSubmit={handleSubmit}>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <ScrollArea className="w-full mb-8">
              <TabsList className="inline-flex w-auto md:grid md:w-full md:grid-cols-5">
                <TabsTrigger value="information" data-testid="tab-information" className="whitespace-nowrap flex-shrink-0">Information</TabsTrigger>
                <TabsTrigger value="contact" data-testid="tab-contact" className="whitespace-nowrap flex-shrink-0">Contact</TabsTrigger>
                <TabsTrigger value="location" data-testid="tab-location" className="whitespace-nowrap flex-shrink-0">Location</TabsTrigger>
                <TabsTrigger value="notifications" data-testid="tab-notifications" className="whitespace-nowrap flex-shrink-0">Notifications</TabsTrigger>
                <TabsTrigger value="reviews" data-testid="tab-reviews" className="whitespace-nowrap flex-shrink-0">Reviews</TabsTrigger>
              </TabsList>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>

            {/* Information Tab */}
            <TabsContent value="information" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Basic Information</CardTitle>
                  <CardDescription>Manage dealer's basic information and branding</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="name">Dealer Name *</Label>
                    <Input
                      id="name"
                      value={formData.name || ""}
                      onChange={(e) => handleInputChange("name", e.target.value)}
                      data-testid="input-name"
                      required
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 border rounded-md">
                    <div className="space-y-0.5">
                      <Label htmlFor="status-toggle">Dealer Status</Label>
                      <p className="text-sm text-muted-foreground">
                        {formData.status === "active" 
                          ? "This dealer profile is active and visible to users" 
                          : "This dealer profile is inactive and hidden from users"}
                      </p>
                    </div>
                    <Switch
                      id="status-toggle"
                      checked={formData.status === "active"}
                      onCheckedChange={(checked) => handleInputChange("status", checked ? "active" : "inactive")}
                      data-testid="switch-status"
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 border rounded-md">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Label htmlFor="featured-toggle">Featured Dealer</Label>
                        <Badge variant="secondary" className="text-xs">Premium</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {formData.featured 
                          ? "This dealer is featured and gets priority placement" 
                          : "Enable to feature this dealer on home pages"}
                      </p>
                    </div>
                    <Switch
                      id="featured-toggle"
                      checked={formData.featured || false}
                      onCheckedChange={(checked) => handleInputChange("featured", checked)}
                      data-testid="switch-featured"
                    />
                  </div>

                  <div className="flex items-center justify-between p-4 border rounded-md bg-green-50 dark:bg-green-950/20">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Label htmlFor="verified-toggle">Verified Dealer</Label>
                        <Badge className="bg-green-600 text-white text-xs">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          Trust Badge
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {formData.isVerified 
                          ? "This dealer has verified inventory and displays a trust badge" 
                          : "Enable to show verified badge on all dealer listings"}
                      </p>
                    </div>
                    <Switch
                      id="verified-toggle"
                      checked={formData.isVerified || false}
                      onCheckedChange={(checked) => handleInputChange("isVerified", checked)}
                      data-testid="switch-verified"
                    />
                  </div>

                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={formData.description || ""}
                      onChange={(e) => handleInputChange("description", e.target.value)}
                      data-testid="textarea-description"
                      rows={4}
                    />
                  </div>

                  <div>
                    <Label htmlFor="website">Website</Label>
                    <Input
                      id="website"
                      type="url"
                      value={formData.website || ""}
                      onChange={(e) => handleInputChange("website", e.target.value)}
                      data-testid="input-website"
                      placeholder="https://example.com"
                    />
                  </div>

                  <div>
                    <Label>Shop Types (Verticals)</Label>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-2">
                      {SHOP_TYPES.map((shopType) => (
                        <div key={shopType} className="flex items-center space-x-2">
                          <Checkbox
                            id={`shop-type-${shopType.toLowerCase()}`}
                            checked={formData.shopTypes?.includes(shopType) || false}
                            onCheckedChange={() => handleShopTypeToggle(shopType)}
                            data-testid={`checkbox-shop-type-${shopType.toLowerCase()}`}
                          />
                          <Label htmlFor={`shop-type-${shopType.toLowerCase()}`} className="cursor-pointer">
                            {shopType}
                          </Label>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="operatingHours">Operating Hours (JSON)</Label>
                    <Textarea
                      id="operatingHours"
                      value={formData.operatingHours || ""}
                      onChange={(e) => handleInputChange("operatingHours", e.target.value)}
                      data-testid="textarea-operating-hours"
                      rows={6}
                      placeholder='{"Monday": "9:00 AM - 6:00 PM", "Tuesday": "9:00 AM - 6:00 PM"}'
                    />
                  </div>

                  <div>
                    <Label>Dealer Logo</Label>
                    <div className="space-y-4 mt-2">
                      {/* Current Logo Preview */}
                      {formData.logoUrl && !previewUrl && (
                        <div className="flex items-center gap-4">
                          <div className="w-32 h-32 border rounded-md overflow-hidden bg-muted flex items-center justify-center">
                            <img 
                              src={formData.logoUrl} 
                              alt="Current logo" 
                              className="max-w-full max-h-full object-contain"
                            />
                          </div>
                          <div className="text-sm text-muted-foreground">
                            Current logo
                          </div>
                        </div>
                      )}

                      {/* Preview of Selected File */}
                      {previewUrl && (
                        <div className="flex items-center gap-4">
                          <div className="w-32 h-32 border rounded-md overflow-hidden bg-muted flex items-center justify-center">
                            <img 
                              src={previewUrl} 
                              alt="Logo preview" 
                              className="max-w-full max-h-full object-contain"
                            />
                          </div>
                          <div className="flex-1 space-y-2">
                            <p className="text-sm font-medium">{selectedFile?.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {selectedFile && (selectedFile.size / 1024).toFixed(2)} KB
                            </p>
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                size="sm"
                                onClick={handleUploadLogo}
                                disabled={uploadLogoMutation.isPending}
                                data-testid="button-upload-logo"
                              >
                                {uploadLogoMutation.isPending ? (
                                  <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Uploading...
                                  </>
                                ) : (
                                  <>
                                    <Upload className="w-4 h-4 mr-2" />
                                    Upload
                                  </>
                                )}
                              </Button>
                              {uploadLogoMutation.isPending ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={handleCancelUpload}
                                  data-testid="button-cancel-upload"
                                >
                                  <X className="w-4 h-4 mr-2" />
                                  Cancel Upload
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={handleClearFile}
                                  data-testid="button-clear-logo"
                                >
                                  <X className="w-4 h-4 mr-2" />
                                  Clear
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* File Input */}
                      <div className="flex items-center gap-4">
                        <Input
                          ref={fileInputRef}
                          id="logoFile"
                          type="file"
                          accept="image/*"
                          onChange={handleFileSelect}
                          data-testid="input-logo-file"
                          className="max-w-md"
                        />
                      </div>

                      {/* Alternative: URL Input */}
                      <div className="pt-4 border-t">
                        <Label htmlFor="logoUrl" className="text-sm text-muted-foreground">
                          Or enter a logo URL
                        </Label>
                        <Input
                          id="logoUrl"
                          type="url"
                          value={formData.logoUrl || ""}
                          onChange={(e) => handleInputChange("logoUrl", e.target.value)}
                          data-testid="input-logo-url"
                          placeholder="https://example.com/logo.png"
                          className="mt-2"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="dealerVideoUrl">Dealer Video URL</Label>
                    <Input
                      id="dealerVideoUrl"
                      type="url"
                      value={formData.dealerVideoUrl || ""}
                      onChange={(e) => handleInputChange("dealerVideoUrl", e.target.value)}
                      data-testid="input-dealer-video-url"
                      placeholder="https://youtube.com/watch?v=..."
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Contact Tab */}
            <TabsContent value="contact" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Contact Information</CardTitle>
                  <CardDescription>Manage dealer's contact details</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="mainEmail">Main Email</Label>
                      <Input
                        id="mainEmail"
                        type="email"
                        value={formData.mainEmail || formData.email || ""}
                        onChange={(e) => handleInputChange("mainEmail", e.target.value)}
                        data-testid="input-main-email"
                      />
                    </div>
                    <div>
                      <Label htmlFor="mainPhone">Main Phone</Label>
                      <Input
                        id="mainPhone"
                        type="tel"
                        value={formData.mainPhone || formData.phone || ""}
                        onChange={(e) => handleInputChange("mainPhone", e.target.value)}
                        data-testid="input-main-phone"
                      />
                    </div>
                  </div>

                  {/* Visibility Settings */}
                  <div className="mt-6 p-4 bg-muted rounded-lg space-y-4">
                    <h3 className="font-semibold text-sm">Contact Visibility Settings</h3>
                    <p className="text-sm text-muted-foreground">Control which contact information is visible to customers. By default, all contacts are masked. Enable visibility for paid dealers.</p>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex items-center justify-between space-x-2">
                        <div className="space-y-0.5">
                          <Label htmlFor="maskMainEmail">Mask Main Email</Label>
                          <p className="text-xs text-muted-foreground">Hide email from public view</p>
                        </div>
                        <Switch
                          id="maskMainEmail"
                          checked={formData.maskMainEmail !== false}
                          onCheckedChange={(checked) => handleInputChange("maskMainEmail", checked)}
                          data-testid="switch-mask-main-email"
                        />
                      </div>
                      <div className="flex items-center justify-between space-x-2">
                        <div className="space-y-0.5">
                          <Label htmlFor="maskMainPhone">Mask Main Phone</Label>
                          <p className="text-xs text-muted-foreground">Hide phone from public view</p>
                        </div>
                        <Switch
                          id="maskMainPhone"
                          checked={formData.maskMainPhone !== false}
                          onCheckedChange={(checked) => handleInputChange("maskMainPhone", checked)}
                          data-testid="switch-mask-main-phone"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="partsEmail">Parts Email</Label>
                      <Input
                        id="partsEmail"
                        type="email"
                        value={formData.partsEmail || ""}
                        onChange={(e) => handleInputChange("partsEmail", e.target.value)}
                        data-testid="input-parts-email"
                      />
                    </div>
                    <div>
                      <Label htmlFor="partsPhone">Parts Phone</Label>
                      <Input
                        id="partsPhone"
                        type="tel"
                        value={formData.partsPhone || ""}
                        onChange={(e) => handleInputChange("partsPhone", e.target.value)}
                        data-testid="input-parts-phone"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="serviceEmail">Service Email</Label>
                      <Input
                        id="serviceEmail"
                        type="email"
                        value={formData.serviceEmail || ""}
                        onChange={(e) => handleInputChange("serviceEmail", e.target.value)}
                        data-testid="input-service-email"
                      />
                    </div>
                    <div>
                      <Label htmlFor="servicePhone">Service Phone</Label>
                      <Input
                        id="servicePhone"
                        type="tel"
                        value={formData.servicePhone || ""}
                        onChange={(e) => handleInputChange("servicePhone", e.target.value)}
                        data-testid="input-service-phone"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="salesEmail">Sales Email</Label>
                      <Input
                        id="salesEmail"
                        type="email"
                        value={formData.salesEmail || ""}
                        onChange={(e) => handleInputChange("salesEmail", e.target.value)}
                        data-testid="input-sales-email"
                      />
                    </div>
                    <div>
                      <Label htmlFor="salesPhone">Sales Phone</Label>
                      <Input
                        id="salesPhone"
                        type="tel"
                        value={formData.salesPhone || ""}
                        onChange={(e) => handleInputChange("salesPhone", e.target.value)}
                        data-testid="input-sales-phone"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="customerServiceEmail">Customer Service Email</Label>
                      <Input
                        id="customerServiceEmail"
                        type="email"
                        value={formData.customerServiceEmail || ""}
                        onChange={(e) => handleInputChange("customerServiceEmail", e.target.value)}
                        data-testid="input-customer-service-email"
                      />
                    </div>
                    <div>
                      <Label htmlFor="customerServicePhone">Customer Service Phone</Label>
                      <Input
                        id="customerServicePhone"
                        type="tel"
                        value={formData.customerServicePhone || ""}
                        onChange={(e) => handleInputChange("customerServicePhone", e.target.value)}
                        data-testid="input-customer-service-phone"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Lead Routing</CardTitle>
                  <CardDescription>Configure where leads should be sent</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="leadRoutingContactDealer">Contact Dealer</Label>
                    <Input
                      id="leadRoutingContactDealer"
                      value={formData.leadRoutingContactDealer || ""}
                      onChange={(e) => handleInputChange("leadRoutingContactDealer", e.target.value)}
                      data-testid="input-lead-routing-contact-dealer"
                      placeholder="email@example.com or https://api.example.com/leads"
                    />
                  </div>

                  <div>
                    <Label htmlFor="leadRoutingRequestInfo">Request Info</Label>
                    <Input
                      id="leadRoutingRequestInfo"
                      value={formData.leadRoutingRequestInfo || ""}
                      onChange={(e) => handleInputChange("leadRoutingRequestInfo", e.target.value)}
                      data-testid="input-lead-routing-request-info"
                      placeholder="email@example.com or https://api.example.com/leads"
                    />
                  </div>

                  <div>
                    <Label htmlFor="leadRoutingBuildMyDeal">Build My Deal</Label>
                    <Input
                      id="leadRoutingBuildMyDeal"
                      value={formData.leadRoutingBuildMyDeal || ""}
                      onChange={(e) => handleInputChange("leadRoutingBuildMyDeal", e.target.value)}
                      data-testid="input-lead-routing-build-my-deal"
                      placeholder="email@example.com or https://api.example.com/leads"
                    />
                  </div>

                  <div>
                    <Label htmlFor="leadRoutingPreQualify">Pre Qualify</Label>
                    <Input
                      id="leadRoutingPreQualify"
                      value={formData.leadRoutingPreQualify || ""}
                      onChange={(e) => handleInputChange("leadRoutingPreQualify", e.target.value)}
                      data-testid="input-lead-routing-pre-qualify"
                      placeholder="email@example.com or https://api.example.com/leads"
                    />
                  </div>

                  <div>
                    <Label htmlFor="leadRoutingGetMyOffer">Get My Offer</Label>
                    <Input
                      id="leadRoutingGetMyOffer"
                      value={formData.leadRoutingGetMyOffer || ""}
                      onChange={(e) => handleInputChange("leadRoutingGetMyOffer", e.target.value)}
                      data-testid="input-lead-routing-get-my-offer"
                      placeholder="email@example.com or https://api.example.com/leads"
                    />
                  </div>

                  <div>
                    <Label htmlFor="leadRoutingAdfxml">ADF/XML</Label>
                    <Input
                      id="leadRoutingAdfxml"
                      value={formData.leadRoutingAdfxml || ""}
                      onChange={(e) => handleInputChange("leadRoutingAdfxml", e.target.value)}
                      data-testid="input-lead-routing-adfxml"
                      placeholder="email@example.com or https://api.example.com/leads"
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Location Tab */}
            <TabsContent value="location" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Location Details</CardTitle>
                  <CardDescription>Manage dealer's physical location</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="address">Street Address *</Label>
                    <Input
                      id="address"
                      value={formData.address || ""}
                      onChange={(e) => handleInputChange("address", e.target.value)}
                      data-testid="input-address"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <Label htmlFor="city">City *</Label>
                      <Input
                        id="city"
                        value={formData.city || ""}
                        onChange={(e) => handleInputChange("city", e.target.value)}
                        data-testid="input-city"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="state">State *</Label>
                      <Input
                        id="state"
                        value={formData.state || ""}
                        onChange={(e) => handleInputChange("state", e.target.value)}
                        data-testid="input-state"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="zipcode">ZIP Code *</Label>
                      <Input
                        id="zipcode"
                        value={formData.zipcode || ""}
                        onChange={(e) => handleInputChange("zipcode", e.target.value)}
                        data-testid="input-zipcode"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="latitude">Latitude</Label>
                      <Input
                        id="latitude"
                        type="number"
                        step="0.0000001"
                        value={formData.latitude || ""}
                        onChange={(e) => handleInputChange("latitude", e.target.value)}
                        data-testid="input-latitude"
                        placeholder="27.950575"
                      />
                    </div>
                    <div>
                      <Label htmlFor="longitude">Longitude</Label>
                      <Input
                        id="longitude"
                        type="number"
                        step="0.0000001"
                        value={formData.longitude || ""}
                        onChange={(e) => handleInputChange("longitude", e.target.value)}
                        data-testid="input-longitude"
                        placeholder="-82.457176"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Notifications Tab */}
            <TabsContent value="notifications" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Lead Notification Routing</CardTitle>
                  <CardDescription>
                    Configure email addresses for different types of form submissions. If left blank, notifications will be sent to the main dealer email.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <Alert>
                    <AlertDescription>
                      Set specific email addresses for each form type, or leave blank to use the main dealer email ({formData.email || "not set"}).
                    </AlertDescription>
                  </Alert>

                  <div className="grid gap-6">
                    <div className="border rounded-lg p-4 space-y-3">
                      <div>
                        <Label htmlFor="leadRoutingContactDealer" className="text-base font-medium">Contact Dealer Form</Label>
                        <p className="text-sm text-muted-foreground mb-2">General inquiries from customers wanting to contact the dealer</p>
                        <Input
                          id="leadRoutingContactDealer"
                          type="email"
                          value={formData.leadRoutingContactDealer || ""}
                          onChange={(e) => handleInputChange("leadRoutingContactDealer", e.target.value)}
                          data-testid="input-lead-routing-contact-dealer"
                          placeholder={formData.email || "dealer@example.com"}
                        />
                      </div>
                    </div>

                    <div className="border rounded-lg p-4 space-y-3">
                      <div>
                        <Label htmlFor="leadRoutingRequestInfo" className="text-base font-medium">Request Info Form</Label>
                        <p className="text-sm text-muted-foreground mb-2">Requests for more information about a vehicle</p>
                        <Input
                          id="leadRoutingRequestInfo"
                          type="email"
                          value={formData.leadRoutingRequestInfo || ""}
                          onChange={(e) => handleInputChange("leadRoutingRequestInfo", e.target.value)}
                          data-testid="input-lead-routing-request-info"
                          placeholder={formData.email || "dealer@example.com"}
                        />
                      </div>
                    </div>

                    <div className="border rounded-lg p-4 space-y-3">
                      <div>
                        <Label htmlFor="leadRoutingRequestPrice" className="text-base font-medium">Request Price Form</Label>
                        <p className="text-sm text-muted-foreground mb-2">Price quote and best offer requests</p>
                        <Input
                          id="leadRoutingRequestPrice"
                          type="email"
                          value={formData.leadRoutingRequestPrice || ""}
                          onChange={(e) => handleInputChange("leadRoutingRequestPrice", e.target.value)}
                          data-testid="input-lead-routing-request-price"
                          placeholder={formData.email || "dealer@example.com"}
                        />
                      </div>
                    </div>

                    <div className="border rounded-lg p-4 space-y-3">
                      <div>
                        <Label htmlFor="leadRoutingTestDrive" className="text-base font-medium">Schedule Test Drive Form</Label>
                        <p className="text-sm text-muted-foreground mb-2">Test drive and appointment scheduling requests</p>
                        <Input
                          id="leadRoutingTestDrive"
                          type="email"
                          value={formData.leadRoutingTestDrive || ""}
                          onChange={(e) => handleInputChange("leadRoutingTestDrive", e.target.value)}
                          data-testid="input-lead-routing-test-drive"
                          placeholder={formData.email || "dealer@example.com"}
                        />
                      </div>
                    </div>

                    <div className="border rounded-lg p-4 space-y-3">
                      <div>
                        <Label htmlFor="leadRoutingBuildMyDeal" className="text-base font-medium">Build My Deal Form</Label>
                        <p className="text-sm text-muted-foreground mb-2">Custom deal and financing requests</p>
                        <Input
                          id="leadRoutingBuildMyDeal"
                          type="email"
                          value={formData.leadRoutingBuildMyDeal || ""}
                          onChange={(e) => handleInputChange("leadRoutingBuildMyDeal", e.target.value)}
                          data-testid="input-lead-routing-build-my-deal"
                          placeholder={formData.email || "dealer@example.com"}
                        />
                      </div>
                    </div>

                    <div className="border rounded-lg p-4 space-y-3">
                      <div>
                        <Label htmlFor="leadRoutingPreQualify" className="text-base font-medium">Pre-Qualify Form</Label>
                        <p className="text-sm text-muted-foreground mb-2">Financing pre-qualification submissions</p>
                        <Input
                          id="leadRoutingPreQualify"
                          type="email"
                          value={formData.leadRoutingPreQualify || ""}
                          onChange={(e) => handleInputChange("leadRoutingPreQualify", e.target.value)}
                          data-testid="input-lead-routing-pre-qualify"
                          placeholder={formData.email || "dealer@example.com"}
                        />
                      </div>
                    </div>

                    <div className="border rounded-lg p-4 space-y-3">
                      <div>
                        <Label htmlFor="leadRoutingGetMyOffer" className="text-base font-medium">Get My Offer Form</Label>
                        <p className="text-sm text-muted-foreground mb-2">Trade-in and offer requests</p>
                        <Input
                          id="leadRoutingGetMyOffer"
                          type="email"
                          value={formData.leadRoutingGetMyOffer || ""}
                          onChange={(e) => handleInputChange("leadRoutingGetMyOffer", e.target.value)}
                          data-testid="input-lead-routing-get-my-offer"
                          placeholder={formData.email || "dealer@example.com"}
                        />
                      </div>
                    </div>

                    <div className="border rounded-lg p-4 space-y-3 bg-muted/30">
                      <div>
                        <Label htmlFor="leadRoutingAdfxml" className="text-base font-medium">ADF/XML Endpoint</Label>
                        <p className="text-sm text-muted-foreground mb-2">URL endpoint for ADF/XML lead delivery (for CRM integrations)</p>
                        <Input
                          id="leadRoutingAdfxml"
                          type="url"
                          value={formData.leadRoutingAdfxml || ""}
                          onChange={(e) => handleInputChange("leadRoutingAdfxml", e.target.value)}
                          data-testid="input-lead-routing-adfxml"
                          placeholder="https://crm.example.com/api/leads"
                        />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Reviews Tab */}
            <TabsContent value="reviews" className="space-y-6">
              {/* Aggregate Score Card */}
              {dealerData?.dealer && (dealerData.dealer.aggregateScore || dealerData.dealer.lastAggregatedAt) && (
                <Card>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Star className="w-5 h-5 text-yellow-500" />
                          Aggregate Review Score
                        </CardTitle>
                        <CardDescription>
                          Last updated: {dealerData.dealer.lastAggregatedAt 
                            ? new Date(dealerData.dealer.lastAggregatedAt).toLocaleDateString()
                            : 'Never'}
                        </CardDescription>
                      </div>
                      <Button
                        type="button"
                        onClick={() => aggregateReviewsMutation.mutate()}
                        disabled={aggregateReviewsMutation.isPending}
                        data-testid="button-aggregate-reviews"
                      >
                        {aggregateReviewsMutation.isPending ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Aggregating...
                          </>
                        ) : (
                          <>
                            <TrendingUp className="w-4 h-4 mr-2" />
                            Update Scores
                          </>
                        )}
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Overall Score */}
                      <div className="border rounded-lg p-4 text-center bg-primary/5">
                        <div className="text-4xl font-bold text-primary">
                          {dealerData.dealer.aggregateScore ? Number(dealerData.dealer.aggregateScore).toFixed(2) : 'N/A'}
                        </div>
                        <div className="text-sm text-muted-foreground mt-1">Overall Score</div>
                        <div className="text-xs text-muted-foreground mt-1">
                          {dealerData.dealer.aggregateReviewCount || 0} reviews (30 days)
                        </div>
                      </div>

                      {/* Platform Scores */}
                      <div className="col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {/* Google */}
                        <div className="border rounded-lg p-3 text-center">
                          <div className="text-2xl font-semibold">
                            {dealerData.dealer.googleScore ? Number(dealerData.dealer.googleScore).toFixed(1) : '-'}
                          </div>
                          <div className="text-xs text-muted-foreground">Google</div>
                          <div className="text-xs text-muted-foreground">
                            {dealerData.dealer.googleReviewCount || 0} reviews
                          </div>
                        </div>

                        {/* Yelp */}
                        <div className="border rounded-lg p-3 text-center">
                          <div className="text-2xl font-semibold">
                            {dealerData.dealer.yelpScore ? Number(dealerData.dealer.yelpScore).toFixed(1) : '-'}
                          </div>
                          <div className="text-xs text-muted-foreground">Yelp</div>
                          <div className="text-xs text-muted-foreground">
                            {dealerData.dealer.yelpReviewCount || 0} reviews
                          </div>
                        </div>

                        {/* Facebook */}
                        <div className="border rounded-lg p-3 text-center">
                          <div className="text-2xl font-semibold">
                            {dealerData.dealer.facebookScore ? Number(dealerData.dealer.facebookScore).toFixed(1) : '-'}
                          </div>
                          <div className="text-xs text-muted-foreground">Facebook</div>
                          <div className="text-xs text-muted-foreground">
                            {dealerData.dealer.facebookReviewCount || 0} reviews
                          </div>
                        </div>

                        {/* BBB */}
                        <div className="border rounded-lg p-3 text-center">
                          <div className="text-2xl font-semibold">
                            {dealerData.dealer.bbbScore || '-'}
                          </div>
                          <div className="text-xs text-muted-foreground">BBB</div>
                          <div className="text-xs text-muted-foreground">
                            {dealerData.dealer.bbbReviewCount || 0} reviews
                          </div>
                        </div>

                        {/* DealerRater */}
                        <div className="border rounded-lg p-3 text-center">
                          <div className="text-2xl font-semibold">
                            {dealerData.dealer.dealerraterScore ? Number(dealerData.dealer.dealerraterScore).toFixed(1) : '-'}
                          </div>
                          <div className="text-xs text-muted-foreground">DealerRater</div>
                          <div className="text-xs text-muted-foreground">
                            {dealerData.dealer.dealerraterReviewCount || 0} reviews
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <CardTitle>Review Site URLs</CardTitle>
                      <CardDescription>Configure links to review sites for aggregation</CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => discoverReviewsMutation.mutate()}
                        disabled={discoverReviewsMutation.isPending}
                        data-testid="button-discover-reviews"
                      >
                        {discoverReviewsMutation.isPending ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Discovering...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4 mr-2" />
                            Discover URLs
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        onClick={() => aggregateReviewsMutation.mutate()}
                        disabled={aggregateReviewsMutation.isPending || !dealerData?.dealer?.reviewUrlGoogle && !dealerData?.dealer?.reviewUrlYelp && !dealerData?.dealer?.reviewUrlFacebook && !dealerData?.dealer?.reviewUrlBbb && !dealerData?.dealer?.reviewUrlDealerrater}
                        data-testid="button-aggregate-reviews-header"
                      >
                        {aggregateReviewsMutation.isPending ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Aggregating...
                          </>
                        ) : (
                          <>
                            <TrendingUp className="w-4 h-4 mr-2" />
                            Aggregate Reviews
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Alert>
                    <TrendingUp className="h-4 w-4" />
                    <AlertDescription>
                      First <strong>Discover URLs</strong> to find review sites, then click <strong>Aggregate Reviews</strong> to fetch scores from the last 30 days and calculate an aggregate rating.
                    </AlertDescription>
                  </Alert>

                  <div>
                    <Label htmlFor="reviewUrlGoogle">Google Reviews</Label>
                    <Input
                      id="reviewUrlGoogle"
                      type="url"
                      value={formData.reviewUrlGoogle || ""}
                      onChange={(e) => handleInputChange("reviewUrlGoogle", e.target.value)}
                      data-testid="input-review-url-google"
                      placeholder="https://www.google.com/maps/place/..."
                    />
                  </div>

                  <div>
                    <Label htmlFor="reviewUrlYelp">Yelp Reviews</Label>
                    <Input
                      id="reviewUrlYelp"
                      type="url"
                      value={formData.reviewUrlYelp || ""}
                      onChange={(e) => handleInputChange("reviewUrlYelp", e.target.value)}
                      data-testid="input-review-url-yelp"
                      placeholder="https://www.yelp.com/biz/..."
                    />
                  </div>

                  <div>
                    <Label htmlFor="reviewUrlFacebook">Facebook Reviews</Label>
                    <Input
                      id="reviewUrlFacebook"
                      type="url"
                      value={formData.reviewUrlFacebook || ""}
                      onChange={(e) => handleInputChange("reviewUrlFacebook", e.target.value)}
                      data-testid="input-review-url-facebook"
                      placeholder="https://www.facebook.com/..."
                    />
                  </div>

                  <div>
                    <Label htmlFor="reviewUrlBbb">Better Business Bureau</Label>
                    <Input
                      id="reviewUrlBbb"
                      type="url"
                      value={formData.reviewUrlBbb || ""}
                      onChange={(e) => handleInputChange("reviewUrlBbb", e.target.value)}
                      data-testid="input-review-url-bbb"
                      placeholder="https://www.bbb.org/us/..."
                    />
                  </div>

                  <div>
                    <Label htmlFor="reviewUrlDealerrater">DealerRater</Label>
                    <Input
                      id="reviewUrlDealerrater"
                      type="url"
                      value={formData.reviewUrlDealerrater || ""}
                      onChange={(e) => handleInputChange("reviewUrlDealerrater", e.target.value)}
                      data-testid="input-review-url-dealerrater"
                      placeholder="https://www.dealerrater.com/dealer/..."
                    />
                  </div>

                  <div>
                    <Label htmlFor="reviewUrlTrustpilot">Trustpilot</Label>
                    <Input
                      id="reviewUrlTrustpilot"
                      type="url"
                      value={formData.reviewUrlTrustpilot || ""}
                      onChange={(e) => handleInputChange("reviewUrlTrustpilot", e.target.value)}
                      data-testid="input-review-url-trustpilot"
                      placeholder="https://www.trustpilot.com/review/..."
                    />
                  </div>

                  <div>
                    <Label htmlFor="reviewUrlConsumerAffairs">Consumer Affairs</Label>
                    <Input
                      id="reviewUrlConsumerAffairs"
                      type="url"
                      value={formData.reviewUrlConsumerAffairs || ""}
                      onChange={(e) => handleInputChange("reviewUrlConsumerAffairs", e.target.value)}
                      data-testid="input-review-url-consumer-affairs"
                      placeholder="https://www.consumeraffairs.com/automotive/..."
                    />
                  </div>

                  <div>
                    <Label htmlFor="reviewUrlCarsDotCom">Cars.com</Label>
                    <Input
                      id="reviewUrlCarsDotCom"
                      type="url"
                      value={formData.reviewUrlCarsDotCom || ""}
                      onChange={(e) => handleInputChange("reviewUrlCarsDotCom", e.target.value)}
                      data-testid="input-review-url-cars-dot-com"
                      placeholder="https://www.cars.com/dealers/..."
                    />
                  </div>

                  <div>
                    <Label htmlFor="reviewUrlEdmunds">Edmunds</Label>
                    <Input
                      id="reviewUrlEdmunds"
                      type="url"
                      value={formData.reviewUrlEdmunds || ""}
                      onChange={(e) => handleInputChange("reviewUrlEdmunds", e.target.value)}
                      data-testid="input-review-url-edmunds"
                      placeholder="https://www.edmunds.com/dealership/..."
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Bottom Save Button */}
          <div className="mt-8 flex justify-end">
            <Button
              type="submit"
              disabled={updateMutation.isPending}
              size="lg"
              data-testid="button-save-dealer-bottom"
            >
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  Save Changes
                </>
              )}
            </Button>
          </div>
        </form>

        {/* Review Discovery Results Dialog */}
        <Dialog open={showDiscoveryDialog} onOpenChange={setShowDiscoveryDialog}>
          <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-primary" />
                AI-Discovered Review Sites
              </DialogTitle>
              <DialogDescription>
                Review the discovered URLs and apply them to your dealer profile
              </DialogDescription>
            </DialogHeader>

            {discoveredReviews && (
              <div className="space-y-4">
                {/* Google Reviews */}
                <div className="border rounded-lg p-4 space-y-2">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium">Google Reviews</h4>
                        <Badge variant={
                          discoveredReviews.google?.confidence === 'high' ? 'default' :
                          discoveredReviews.google?.confidence === 'medium' ? 'secondary' : 'outline'
                        }>
                          {discoveredReviews.google?.confidence || 'low'} confidence
                        </Badge>
                      </div>
                      {discoveredReviews.google?.url ? (
                        <a 
                          href={discoveredReviews.google.url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-sm text-primary hover:underline flex items-center gap-1"
                        >
                          {discoveredReviews.google.url}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <p className="text-sm text-muted-foreground">No URL found</p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">{discoveredReviews.google?.reasoning}</p>
                    </div>
                  </div>
                </div>

                {/* Yelp Reviews */}
                <div className="border rounded-lg p-4 space-y-2">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium">Yelp Reviews</h4>
                        <Badge variant={
                          discoveredReviews.yelp?.confidence === 'high' ? 'default' :
                          discoveredReviews.yelp?.confidence === 'medium' ? 'secondary' : 'outline'
                        }>
                          {discoveredReviews.yelp?.confidence || 'low'} confidence
                        </Badge>
                      </div>
                      {discoveredReviews.yelp?.url ? (
                        <a 
                          href={discoveredReviews.yelp.url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-sm text-primary hover:underline flex items-center gap-1"
                        >
                          {discoveredReviews.yelp.url}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <p className="text-sm text-muted-foreground">No URL found</p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">{discoveredReviews.yelp?.reasoning}</p>
                    </div>
                  </div>
                </div>

                {/* Facebook Reviews */}
                <div className="border rounded-lg p-4 space-y-2">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium">Facebook Reviews</h4>
                        <Badge variant={
                          discoveredReviews.facebook?.confidence === 'high' ? 'default' :
                          discoveredReviews.facebook?.confidence === 'medium' ? 'secondary' : 'outline'
                        }>
                          {discoveredReviews.facebook?.confidence || 'low'} confidence
                        </Badge>
                      </div>
                      {discoveredReviews.facebook?.url ? (
                        <a 
                          href={discoveredReviews.facebook.url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-sm text-primary hover:underline flex items-center gap-1"
                        >
                          {discoveredReviews.facebook.url}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <p className="text-sm text-muted-foreground">No URL found</p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">{discoveredReviews.facebook?.reasoning}</p>
                    </div>
                  </div>
                </div>

                {/* BBB Reviews */}
                <div className="border rounded-lg p-4 space-y-2">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium">Better Business Bureau</h4>
                        <Badge variant={
                          discoveredReviews.bbb?.confidence === 'high' ? 'default' :
                          discoveredReviews.bbb?.confidence === 'medium' ? 'secondary' : 'outline'
                        }>
                          {discoveredReviews.bbb?.confidence || 'low'} confidence
                        </Badge>
                      </div>
                      {discoveredReviews.bbb?.url ? (
                        <a 
                          href={discoveredReviews.bbb.url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-sm text-primary hover:underline flex items-center gap-1"
                        >
                          {discoveredReviews.bbb.url}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <p className="text-sm text-muted-foreground">No URL found</p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">{discoveredReviews.bbb?.reasoning}</p>
                    </div>
                  </div>
                </div>

                {/* DealerRater Reviews */}
                <div className="border rounded-lg p-4 space-y-2">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium">DealerRater</h4>
                        <Badge variant={
                          discoveredReviews.dealerrater?.confidence === 'high' ? 'default' :
                          discoveredReviews.dealerrater?.confidence === 'medium' ? 'secondary' : 'outline'
                        }>
                          {discoveredReviews.dealerrater?.confidence || 'low'} confidence
                        </Badge>
                      </div>
                      {discoveredReviews.dealerrater?.url ? (
                        <a 
                          href={discoveredReviews.dealerrater.url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-sm text-primary hover:underline flex items-center gap-1"
                        >
                          {discoveredReviews.dealerrater.url}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <p className="text-sm text-muted-foreground">No URL found</p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">{discoveredReviews.dealerrater?.reasoning}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowDiscoveryDialog(false)}
                data-testid="button-cancel-discovery"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleApplyDiscoveredReviews}
                data-testid="button-apply-discovered-reviews"
              >
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Apply URLs to Form
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
