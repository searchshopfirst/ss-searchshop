import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { ArrowLeft, ExternalLink, Calendar, User, CheckCircle, Clock, Sparkles, Images, Save, Trophy, Lightbulb } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import type { Manufacturer } from "@/lib/db/schema";

export default function ManufacturerDetail() {
  const { id } = useParams();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [modelYear, setModelYear] = useState<string>(new Date().getFullYear().toString());

  const { data: manufacturer, isLoading } = useQuery<Manufacturer>({
    queryKey: [`/api/manufacturers/${id}`],
    enabled: !!id,
  });

  // Mutation to generate base information
  const generateBaseInfo = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/manufacturers/${id}/generate-content`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({}),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to generate content");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/manufacturers/${id}`] });
      toast({
        title: "Base Information Generated",
        description: "AI-generated content is ready for review.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to generate base information",
        variant: "destructive",
      });
    },
  });

  // Mutation to generate model lineup
  const generateModelLineup = useMutation({
    mutationFn: async () => {
      const year = parseInt(modelYear);
      if (!year || year < 1900 || year > new Date().getFullYear() + 2) {
        throw new Error("Please enter a valid model year");
      }
      
      const response = await fetch(`/api/manufacturers/${id}/generate-model-lineup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ modelYear: year }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to generate model lineup");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/manufacturers/${id}`] });
      toast({
        title: "Model Lineup Generated",
        description: "AI-selected model lineup is ready.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to generate model lineup",
        variant: "destructive",
      });
    },
  });

  // Mutation to regenerate ALL model images
  const regenerateAllImages = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/manufacturers/${id}/regenerate-all-images`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to regenerate all images");
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [`/api/manufacturers/${id}`] });
      toast({
        title: "All Images Regenerated",
        description: `Successfully regenerated ${data.summary.succeeded}/${data.summary.total} model images`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Batch Regeneration Failed",
        description: error.message || "Failed to regenerate images",
        variant: "destructive",
      });
    },
  });

  // Image scale state - maps modelId to scale value (0.5 to 2.0, default 1.0)
  const [imageScales, setImageScales] = useState<Record<string, number>>({});
  const [savingScaleModelId, setSavingScaleModelId] = useState<string | null>(null);

  // Mutation to regenerate a single model image
  const [regeneratingModelId, setRegeneratingModelId] = useState<string | null>(null);
  const regenerateModelImage = useMutation({
    mutationFn: async ({ modelId, year }: { modelId: string; year: number }) => {
      if (!year || year < 1900 || year > new Date().getFullYear() + 2) {
        throw new Error("Invalid model year");
      }

      setRegeneratingModelId(modelId);
      const response = await fetch(`/api/manufacturers/${id}/regenerate-model-image`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ modelId, modelYear: year }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to regenerate model image");
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [`/api/manufacturers/${id}`] });
      toast({
        title: "Image Regenerated",
        description: `New image selected with score ${data.model.imageScore}/100`,
      });
      setRegeneratingModelId(null);
    },
    onError: (error: any) => {
      toast({
        title: "Regeneration Failed",
        description: error.message || "Failed to regenerate model image",
        variant: "destructive",
      });
      setRegeneratingModelId(null);
    },
  });

  // Mutation to update image scale
  const updateImageScale = useMutation({
    mutationFn: async ({ modelId, imageScale }: { modelId: string; imageScale: number }) => {
      setSavingScaleModelId(modelId);
      const response = await fetch(`/api/manufacturers/${id}/update-model-scale`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ modelId, imageScale }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update image scale");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/manufacturers/${id}`] });
      toast({
        title: "Image Scale Saved",
        description: "Image scale has been updated successfully",
      });
      setSavingScaleModelId(null);
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update image scale",
        variant: "destructive",
      });
      setSavingScaleModelId(null);
    },
  });

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white dark:bg-background p-8">
        <div className="max-w-5xl mx-auto">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded w-1/4"></div>
            <div className="h-64 bg-muted rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!manufacturer) {
    return (
      <div className="min-h-screen bg-white dark:bg-background p-8">
        <div className="max-w-5xl mx-auto">
          <Button 
            variant="ghost" 
            onClick={() => setLocation("/admin?tab=manufacturers")}
            className="mb-4"
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Manufacturers
          </Button>
          <Card>
            <CardContent className="p-8 text-center">
              <p className="text-muted-foreground">Manufacturer not found</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const formatDate = (date: Date | string | null) => {
    if (!date) return "N/A";
    return new Date(date).toLocaleString();
  };

  return (
    <div className="min-h-screen bg-white dark:bg-background p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Button 
            variant="ghost" 
            onClick={() => setLocation("/admin?tab=manufacturers")}
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Manufacturers
          </Button>
          
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => window.open(`/manufacturers/${manufacturer.slug}`, '_blank')}
              data-testid="button-view-public"
            >
              <ExternalLink className="h-4 w-4 mr-2" />
              View Public Page
            </Button>
            <Button
              onClick={() => setLocation(`/admin?tab=manufacturers&edit=${manufacturer.id}`)}
              data-testid="button-edit"
            >
              Edit
            </Button>
          </div>
        </div>

        {/* Main Info Card */}
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <CardTitle className="text-3xl mb-2" data-testid="text-manufacturer-name">
                  {manufacturer.name}
                </CardTitle>
                <CardDescription className="text-base">
                  <span className="font-mono text-sm bg-muted px-2 py-1 rounded" data-testid="text-manufacturer-slug">
                    {manufacturer.slug}
                  </span>
                </CardDescription>
              </div>
              <div className="flex gap-2">
                {manufacturer.featured && (
                  <Badge variant="default" data-testid="badge-featured">Featured</Badge>
                )}
                <Badge variant={manufacturer.active ? "default" : "secondary"} data-testid="badge-active">
                  {manufacturer.active ? "Active" : "Inactive"}
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Basic Info */}
            <div className="grid grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-1">Headquarters</h3>
                <p className="text-base" data-testid="text-headquarters">{manufacturer.headquarters || "Not specified"}</p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-1">Website</h3>
                {manufacturer.websiteUrl ? (
                  <a 
                    href={manufacturer.websiteUrl} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="text-base text-primary hover:underline flex items-center gap-1"
                    data-testid="link-website"
                  >
                    {manufacturer.websiteUrl}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                ) : (
                  <p className="text-base text-muted-foreground">Not specified</p>
                )}
              </div>
            </div>

            {/* Description */}
            {manufacturer.description && (
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">Description</h3>
                <p className="text-base leading-relaxed" data-testid="text-description">{manufacturer.description}</p>
              </div>
            )}

            {/* Logo */}
            {manufacturer.logoUrl && (
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-2">Logo</h3>
                <div className="inline-block bg-muted p-4 rounded-md">
                  <img 
                    src={manufacturer.logoUrl} 
                    alt={`${manufacturer.name} logo`}
                    className="max-h-16 max-w-xs object-contain"
                    data-testid="img-logo"
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* AI-Generated Content - Tabbed Interface */}
        <Card>
          <CardHeader>
            <CardTitle>AI-Generated Content</CardTitle>
            <CardDescription>
              Content generated by AI for the public manufacturer page
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="base-info" className="w-full">
              <TabsList className="grid w-full grid-cols-4 lg:grid-cols-7">
                <TabsTrigger value="base-info" data-testid="tab-base-info">
                  Overview
                </TabsTrigger>
                <TabsTrigger value="products" data-testid="tab-products">
                  Products
                </TabsTrigger>
                <TabsTrigger value="customer-support" data-testid="tab-customer-support">
                  Support
                </TabsTrigger>
                <TabsTrigger value="competitive" data-testid="tab-competitive">
                  Competitive
                </TabsTrigger>
                <TabsTrigger value="business" data-testid="tab-business">
                  Business
                </TabsTrigger>
                <TabsTrigger value="buyer-guide" data-testid="tab-buyer-guide">
                  Buyer Guide
                </TabsTrigger>
                <TabsTrigger value="model-lineup" data-testid="tab-model-lineup">
                  Models
                </TabsTrigger>
              </TabsList>

              {/* Tab 1: Base Information */}
              <TabsContent value="base-info" className="space-y-4">
                {/* Generate Button */}
                <div className="flex justify-end">
                  <Button
                    onClick={() => generateBaseInfo.mutate()}
                    disabled={generateBaseInfo.isPending}
                    data-testid="button-generate-base-info"
                  >
                    <Sparkles className="h-4 w-4 mr-2" />
                    {generateBaseInfo.isPending ? "Generating..." : "Generate Base Information"}
                  </Button>
                </div>

                {/* Status */}
                <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-medium">Status</h3>
                      {manufacturer.aiContentApproved ? (
                        <Badge variant="default" className="gap-1" data-testid="badge-ai-approved">
                          <CheckCircle className="h-3 w-3" />
                          Approved
                        </Badge>
                      ) : manufacturer.aiGeneratedOverview ? (
                        <Badge variant="secondary" className="gap-1" data-testid="badge-ai-pending">
                          <Clock className="h-3 w-3" />
                          Pending Review
                        </Badge>
                      ) : (
                        <Badge variant="outline" data-testid="badge-ai-not-generated">Not Generated</Badge>
                      )}
                    </div>
                    {manufacturer.aiContentGeneratedAt && (
                      <p className="text-sm text-muted-foreground flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        Generated: {formatDate(manufacturer.aiContentGeneratedAt)}
                      </p>
                    )}
                    {manufacturer.aiContentApprovedAt && (
                      <p className="text-sm text-muted-foreground flex items-center gap-1">
                        <User className="h-3 w-3" />
                        Approved: {formatDate(manufacturer.aiContentApprovedAt)}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {manufacturer.useAiContent ? (
                      <Badge variant="default" data-testid="badge-ai-visible">Visible on Public Page</Badge>
                    ) : (
                      <Badge variant="outline" data-testid="badge-ai-hidden">Hidden from Public</Badge>
                    )}
                  </div>
                </div>

                {/* Content Display */}
                {manufacturer.aiGeneratedOverview ? (
                  <div className="space-y-6 p-4 border rounded-lg">
                    {/* Company Overview */}
                    <div>
                      <h3 className="text-lg font-semibold mb-3">Company Overview</h3>
                      <div className="bg-muted/20 p-4 rounded-lg">
                        <p className="text-base leading-relaxed whitespace-pre-wrap" data-testid="text-ai-overview">
                          {manufacturer.aiGeneratedOverview}
                        </p>
                      </div>
                    </div>

                    <Separator />

                    {/* Brand History */}
                    {manufacturer.aiGeneratedHistory && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Brand History</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <p className="text-base leading-relaxed whitespace-pre-wrap" data-testid="text-ai-history">
                              {manufacturer.aiGeneratedHistory}
                            </p>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Key Features */}
                    {manufacturer.aiGeneratedKeyFeatures && manufacturer.aiGeneratedKeyFeatures.length > 0 && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Key Features & Innovations</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <ul className="space-y-2" data-testid="list-ai-features">
                              {manufacturer.aiGeneratedKeyFeatures.map((feature, idx) => (
                                <li key={idx} className="flex gap-3">
                                  <span className="text-primary mt-1">•</span>
                                  <span className="text-base leading-relaxed flex-1">{feature}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Target Customer */}
                    {manufacturer.aiGeneratedTargetCustomer && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Target Customer</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <p className="text-base leading-relaxed whitespace-pre-wrap" data-testid="text-ai-target">
                              {manufacturer.aiGeneratedTargetCustomer}
                            </p>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Price Positioning */}
                    {(manufacturer as any).aiGeneratedPricePositioning && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Price Positioning</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <p className="text-base leading-relaxed" data-testid="text-ai-price-positioning">
                              {(manufacturer as any).aiGeneratedPricePositioning}
                            </p>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Manufacturing Quality */}
                    {(manufacturer as any).aiGeneratedManufacturingQuality && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Manufacturing Quality</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <p className="text-base leading-relaxed whitespace-pre-wrap" data-testid="text-ai-quality">
                              {(manufacturer as any).aiGeneratedManufacturingQuality}
                            </p>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Warranty Info */}
                    {(manufacturer as any).aiGeneratedWarrantyInfo && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Warranty Information</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <p className="text-base leading-relaxed" data-testid="text-ai-warranty">
                              {(manufacturer as any).aiGeneratedWarrantyInfo}
                            </p>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Product Lines */}
                    {(manufacturer as any).aiGeneratedProductLines && (manufacturer as any).aiGeneratedProductLines.length > 0 && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Product Lines</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <div className="flex flex-wrap gap-2" data-testid="list-ai-product-lines">
                              {(manufacturer as any).aiGeneratedProductLines.map((line: string, idx: number) => (
                                <Badge key={idx} variant="secondary">{line}</Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Popular Models */}
                    {(manufacturer as any).aiGeneratedPopularModels && (manufacturer as any).aiGeneratedPopularModels.length > 0 && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Popular Models</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <ul className="space-y-2" data-testid="list-ai-popular-models">
                              {(manufacturer as any).aiGeneratedPopularModels.map((model: string, idx: number) => (
                                <li key={idx} className="flex gap-3">
                                  <span className="text-primary mt-1">•</span>
                                  <span className="text-base leading-relaxed flex-1">{model}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Awards & Recognition */}
                    {(manufacturer as any).aiGeneratedAwards && (manufacturer as any).aiGeneratedAwards.length > 0 && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Awards & Recognition</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <ul className="space-y-2" data-testid="list-ai-awards">
                              {(manufacturer as any).aiGeneratedAwards.map((award: string, idx: number) => (
                                <li key={idx} className="flex gap-3">
                                  <Trophy className="h-4 w-4 text-primary mt-1 flex-shrink-0" />
                                  <span className="text-base leading-relaxed flex-1">{award}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Innovations */}
                    {(manufacturer as any).aiGeneratedInnovations && (manufacturer as any).aiGeneratedInnovations.length > 0 && (
                      <div>
                        <h3 className="text-lg font-semibold mb-3">Innovations & Patents</h3>
                        <div className="bg-muted/20 p-4 rounded-lg">
                          <ul className="space-y-2" data-testid="list-ai-innovations">
                            {(manufacturer as any).aiGeneratedInnovations.map((innovation: string, idx: number) => (
                              <li key={idx} className="flex gap-3">
                                <Lightbulb className="h-4 w-4 text-primary mt-1 flex-shrink-0" />
                                <span className="text-base leading-relaxed flex-1">{innovation}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center p-8 text-muted-foreground">
                    No base information generated yet. Click "Generate Base Information" to create content.
                  </div>
                )}
              </TabsContent>

              {/* Tab 2: Products */}
              <TabsContent value="products" className="space-y-4">
                {(manufacturer as any).aiGeneratedProductLines || (manufacturer as any).aiGeneratedPopularModels ? (
                  <div className="space-y-6 p-4 border rounded-lg">
                    {/* Product Lines */}
                    {(manufacturer as any).aiGeneratedProductLines && (manufacturer as any).aiGeneratedProductLines.length > 0 && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Product Lines</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <div className="flex flex-wrap gap-2">
                              {(manufacturer as any).aiGeneratedProductLines.map((line: string, idx: number) => (
                                <Badge key={idx} variant="secondary">{line}</Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Popular Models */}
                    {(manufacturer as any).aiGeneratedPopularModels && (manufacturer as any).aiGeneratedPopularModels.length > 0 && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Popular Models</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <ul className="space-y-2">
                              {(manufacturer as any).aiGeneratedPopularModels.map((model: string, idx: number) => (
                                <li key={idx} className="flex gap-3">
                                  <span className="text-primary mt-1">•</span>
                                  <span className="text-base leading-relaxed flex-1">{model}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Innovations */}
                    {(manufacturer as any).aiGeneratedInnovations && (manufacturer as any).aiGeneratedInnovations.length > 0 && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Innovations & Patents</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <ul className="space-y-2">
                              {(manufacturer as any).aiGeneratedInnovations.map((innovation: string, idx: number) => (
                                <li key={idx} className="flex gap-3">
                                  <Lightbulb className="h-4 w-4 text-primary mt-1 flex-shrink-0" />
                                  <span className="text-base leading-relaxed flex-1">{innovation}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Manufacturing Quality */}
                    {(manufacturer as any).aiGeneratedManufacturingQuality && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Manufacturing Quality</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <p className="text-base leading-relaxed whitespace-pre-wrap">
                              {(manufacturer as any).aiGeneratedManufacturingQuality}
                            </p>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Warranty Info */}
                    {(manufacturer as any).aiGeneratedWarrantyInfo && (
                      <div>
                        <h3 className="text-lg font-semibold mb-3">Warranty Information</h3>
                        <div className="bg-muted/20 p-4 rounded-lg">
                          <p className="text-base leading-relaxed">
                            {(manufacturer as any).aiGeneratedWarrantyInfo}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center p-8 text-muted-foreground">
                    No product information generated yet. Click "Generate Base Information" on the Overview tab.
                  </div>
                )}
              </TabsContent>

              {/* Tab 3: Customer & Support */}
              <TabsContent value="customer-support" className="space-y-4">
                {(manufacturer as any).aiGeneratedCustomerService || (manufacturer as any).aiGeneratedDealerNetwork ? (
                  <div className="space-y-6 p-4 border rounded-lg">
                    {/* Customer Service */}
                    {(manufacturer as any).aiGeneratedCustomerService && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Customer Service</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <p className="text-base leading-relaxed whitespace-pre-wrap">
                              {(manufacturer as any).aiGeneratedCustomerService}
                            </p>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Dealer Network */}
                    {(manufacturer as any).aiGeneratedDealerNetwork && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Dealer Network</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <p className="text-base leading-relaxed whitespace-pre-wrap">
                              {(manufacturer as any).aiGeneratedDealerNetwork}
                            </p>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Parts Availability */}
                    {(manufacturer as any).aiGeneratedPartsAvailability && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Parts & Aftermarket Support</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <p className="text-base leading-relaxed whitespace-pre-wrap">
                              {(manufacturer as any).aiGeneratedPartsAvailability}
                            </p>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Owner Communities */}
                    {(manufacturer as any).aiGeneratedOwnerCommunities && (manufacturer as any).aiGeneratedOwnerCommunities.length > 0 && (
                      <div>
                        <h3 className="text-lg font-semibold mb-3">Owner Communities</h3>
                        <div className="bg-muted/20 p-4 rounded-lg">
                          <ul className="space-y-2">
                            {(manufacturer as any).aiGeneratedOwnerCommunities.map((community: string, idx: number) => (
                              <li key={idx} className="flex gap-3">
                                <span className="text-primary mt-1">•</span>
                                <span className="text-base leading-relaxed flex-1">{community}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center p-8 text-muted-foreground">
                    No customer support information generated yet. Click "Generate Base Information" on the Overview tab.
                  </div>
                )}
              </TabsContent>

              {/* Tab 4: Competitive Analysis */}
              <TabsContent value="competitive" className="space-y-4">
                {(manufacturer as any).aiGeneratedCompetitors || (manufacturer as any).aiGeneratedMarketShare ? (
                  <div className="space-y-6 p-4 border rounded-lg">
                    {/* Market Share */}
                    {(manufacturer as any).aiGeneratedMarketShare && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Market Position</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <p className="text-base leading-relaxed whitespace-pre-wrap">
                              {(manufacturer as any).aiGeneratedMarketShare}
                            </p>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Competitors */}
                    {(manufacturer as any).aiGeneratedCompetitors && (manufacturer as any).aiGeneratedCompetitors.length > 0 && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Key Competitors</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <div className="flex flex-wrap gap-2">
                              {(manufacturer as any).aiGeneratedCompetitors.map((competitor: string, idx: number) => (
                                <Badge key={idx} variant="outline">{competitor}</Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Strengths */}
                    {(manufacturer as any).aiGeneratedStrengths && (manufacturer as any).aiGeneratedStrengths.length > 0 && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Competitive Strengths</h3>
                          <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
                            <ul className="space-y-2">
                              {(manufacturer as any).aiGeneratedStrengths.map((strength: string, idx: number) => (
                                <li key={idx} className="flex gap-3">
                                  <CheckCircle className="h-4 w-4 text-green-600 mt-1 flex-shrink-0" />
                                  <span className="text-base leading-relaxed flex-1">{strength}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Weaknesses */}
                    {(manufacturer as any).aiGeneratedWeaknesses && (manufacturer as any).aiGeneratedWeaknesses.length > 0 && (
                      <div>
                        <h3 className="text-lg font-semibold mb-3">Areas for Improvement</h3>
                        <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-lg">
                          <ul className="space-y-2">
                            {(manufacturer as any).aiGeneratedWeaknesses.map((weakness: string, idx: number) => (
                              <li key={idx} className="flex gap-3">
                                <span className="text-amber-600 mt-1">•</span>
                                <span className="text-base leading-relaxed flex-1">{weakness}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center p-8 text-muted-foreground">
                    No competitive analysis generated yet. Click "Generate Base Information" on the Overview tab.
                  </div>
                )}
              </TabsContent>

              {/* Tab 5: Business Details */}
              <TabsContent value="business" className="space-y-4">
                {(manufacturer as any).aiGeneratedManufacturingLocations || (manufacturer as any).aiGeneratedLeadership ? (
                  <div className="space-y-6 p-4 border rounded-lg">
                    {/* Manufacturing Locations */}
                    {(manufacturer as any).aiGeneratedManufacturingLocations && (manufacturer as any).aiGeneratedManufacturingLocations.length > 0 && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Manufacturing Locations</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <div className="flex flex-wrap gap-2">
                              {(manufacturer as any).aiGeneratedManufacturingLocations.map((location: string, idx: number) => (
                                <Badge key={idx} variant="secondary">{location}</Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Employee Count & Production */}
                    {((manufacturer as any).aiGeneratedEmployeeCount || (manufacturer as any).aiGeneratedAnnualProduction) && (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {(manufacturer as any).aiGeneratedEmployeeCount && (
                            <div>
                              <h3 className="text-lg font-semibold mb-3">Workforce</h3>
                              <div className="bg-muted/20 p-4 rounded-lg">
                                <p className="text-base">{(manufacturer as any).aiGeneratedEmployeeCount}</p>
                              </div>
                            </div>
                          )}
                          {(manufacturer as any).aiGeneratedAnnualProduction && (
                            <div>
                              <h3 className="text-lg font-semibold mb-3">Annual Production</h3>
                              <div className="bg-muted/20 p-4 rounded-lg">
                                <p className="text-base">{(manufacturer as any).aiGeneratedAnnualProduction}</p>
                              </div>
                            </div>
                          )}
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Leadership */}
                    {(manufacturer as any).aiGeneratedLeadership && (manufacturer as any).aiGeneratedLeadership.length > 0 && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Key Leadership</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <ul className="space-y-2">
                              {(manufacturer as any).aiGeneratedLeadership.map((leader: string, idx: number) => (
                                <li key={idx} className="flex gap-3">
                                  <User className="h-4 w-4 text-primary mt-1 flex-shrink-0" />
                                  <span className="text-base leading-relaxed flex-1">{leader}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Recent News */}
                    {(manufacturer as any).aiGeneratedRecentNews && (manufacturer as any).aiGeneratedRecentNews.length > 0 && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Recent News & Announcements</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <ul className="space-y-2">
                              {(manufacturer as any).aiGeneratedRecentNews.map((news: string, idx: number) => (
                                <li key={idx} className="flex gap-3">
                                  <span className="text-primary mt-1">•</span>
                                  <span className="text-base leading-relaxed flex-1">{news}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Sustainability */}
                    {(manufacturer as any).aiGeneratedSustainability && (
                      <div>
                        <h3 className="text-lg font-semibold mb-3">Sustainability & Environmental</h3>
                        <div className="bg-muted/20 p-4 rounded-lg">
                          <p className="text-base leading-relaxed whitespace-pre-wrap">
                            {(manufacturer as any).aiGeneratedSustainability}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center p-8 text-muted-foreground">
                    No business details generated yet. Click "Generate Base Information" on the Overview tab.
                  </div>
                )}
              </TabsContent>

              {/* Tab 6: Buyer Guide */}
              <TabsContent value="buyer-guide" className="space-y-4">
                {(manufacturer as any).aiGeneratedBestUseCases || (manufacturer as any).aiGeneratedProsCons ? (
                  <div className="space-y-6 p-4 border rounded-lg">
                    {/* Best Use Cases */}
                    {(manufacturer as any).aiGeneratedBestUseCases && (manufacturer as any).aiGeneratedBestUseCases.length > 0 && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Best Use Cases</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <div className="flex flex-wrap gap-2">
                              {(manufacturer as any).aiGeneratedBestUseCases.map((useCase: string, idx: number) => (
                                <Badge key={idx} variant="secondary">{useCase}</Badge>
                              ))}
                            </div>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Pros & Cons */}
                    {(manufacturer as any).aiGeneratedProsCons && (() => {
                      try {
                        const prosCons = JSON.parse((manufacturer as any).aiGeneratedProsCons);
                        return (
                          <>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <h3 className="text-lg font-semibold mb-3">Pros</h3>
                                <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
                                  <ul className="space-y-2">
                                    {prosCons.pros?.map((pro: string, idx: number) => (
                                      <li key={idx} className="flex gap-3">
                                        <CheckCircle className="h-4 w-4 text-green-600 mt-1 flex-shrink-0" />
                                        <span className="text-base leading-relaxed flex-1">{pro}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              </div>
                              <div>
                                <h3 className="text-lg font-semibold mb-3">Cons</h3>
                                <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-lg">
                                  <ul className="space-y-2">
                                    {prosCons.cons?.map((con: string, idx: number) => (
                                      <li key={idx} className="flex gap-3">
                                        <span className="text-red-600 mt-1">•</span>
                                        <span className="text-base leading-relaxed flex-1">{con}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              </div>
                            </div>
                            <Separator />
                          </>
                        );
                      } catch { return null; }
                    })()}

                    {/* Buyer Tips */}
                    {(manufacturer as any).aiGeneratedBuyerTips && (manufacturer as any).aiGeneratedBuyerTips.length > 0 && (
                      <>
                        <div>
                          <h3 className="text-lg font-semibold mb-3">Buyer Tips</h3>
                          <div className="bg-muted/20 p-4 rounded-lg">
                            <ul className="space-y-2">
                              {(manufacturer as any).aiGeneratedBuyerTips.map((tip: string, idx: number) => (
                                <li key={idx} className="flex gap-3">
                                  <Lightbulb className="h-4 w-4 text-primary mt-1 flex-shrink-0" />
                                  <span className="text-base leading-relaxed flex-1">{tip}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                        <Separator />
                      </>
                    )}

                    {/* Models by Budget */}
                    {(manufacturer as any).aiGeneratedModelsByBudget && (() => {
                      try {
                        const budgetModels = JSON.parse((manufacturer as any).aiGeneratedModelsByBudget);
                        return (
                          <>
                            <div>
                              <h3 className="text-lg font-semibold mb-3">Recommendations by Budget</h3>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {budgetModels.budget && (
                                  <div className="bg-muted/20 p-4 rounded-lg">
                                    <Badge variant="secondary" className="mb-2">Budget-Friendly</Badge>
                                    <p className="text-sm">{budgetModels.budget}</p>
                                  </div>
                                )}
                                {budgetModels.midRange && (
                                  <div className="bg-muted/20 p-4 rounded-lg">
                                    <Badge variant="secondary" className="mb-2">Mid-Range</Badge>
                                    <p className="text-sm">{budgetModels.midRange}</p>
                                  </div>
                                )}
                                {budgetModels.premium && (
                                  <div className="bg-muted/20 p-4 rounded-lg">
                                    <Badge variant="secondary" className="mb-2">Premium</Badge>
                                    <p className="text-sm">{budgetModels.premium}</p>
                                  </div>
                                )}
                                {budgetModels.luxury && (
                                  <div className="bg-muted/20 p-4 rounded-lg">
                                    <Badge variant="secondary" className="mb-2">Luxury</Badge>
                                    <p className="text-sm">{budgetModels.luxury}</p>
                                  </div>
                                )}
                              </div>
                            </div>
                            <Separator />
                          </>
                        );
                      } catch { return null; }
                    })()}

                    {/* FAQs */}
                    {(manufacturer as any).aiGeneratedFaqs && (() => {
                      try {
                        const faqs = JSON.parse((manufacturer as any).aiGeneratedFaqs);
                        if (Array.isArray(faqs) && faqs.length > 0) {
                          return (
                            <div>
                              <h3 className="text-lg font-semibold mb-3">Frequently Asked Questions</h3>
                              <div className="space-y-4">
                                {faqs.map((faq: { question: string; answer: string }, idx: number) => (
                                  <div key={idx} className="bg-muted/20 p-4 rounded-lg">
                                    <p className="font-medium mb-2">{faq.question}</p>
                                    <p className="text-sm text-muted-foreground">{faq.answer}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        }
                        return null;
                      } catch { return null; }
                    })()}
                  </div>
                ) : (
                  <div className="text-center p-8 text-muted-foreground">
                    No buyer guide generated yet. Click "Generate Base Information" on the Overview tab.
                  </div>
                )}
              </TabsContent>

              {/* Tab 7: Model Lineup */}
              <TabsContent value="model-lineup" className="space-y-4">
                {/* Model Year Input and Generate Button */}
                <div className="flex items-end gap-4">
                  <div className="flex-1 max-w-xs space-y-2">
                    <Label htmlFor="model-year">Model Year</Label>
                    <Input
                      id="model-year"
                      type="number"
                      value={modelYear}
                      onChange={(e) => setModelYear(e.target.value)}
                      placeholder="e.g., 2025"
                      min="2000"
                      max={new Date().getFullYear() + 2}
                      data-testid="input-model-year"
                    />
                    <p className="text-xs text-muted-foreground">
                      Only inventory matching this year will be used
                    </p>
                  </div>
                  <Button
                    onClick={() => generateModelLineup.mutate()}
                    disabled={generateModelLineup.isPending}
                    data-testid="button-generate-model-lineup"
                  >
                    <Images className="h-4 w-4 mr-2" />
                    {generateModelLineup.isPending ? "Generating..." : "Generate Model Lineup"}
                  </Button>
                  {manufacturer?.aiGeneratedModelLineup && (
                    <Button
                      variant="outline"
                      onClick={() => regenerateAllImages.mutate()}
                      disabled={regenerateAllImages.isPending}
                      data-testid="button-regenerate-all-images"
                    >
                      <Sparkles className="h-4 w-4 mr-2" />
                      {regenerateAllImages.isPending ? "Regenerating All..." : "Regenerate All Images"}
                    </Button>
                  )}
                </div>

                {manufacturer.aiGeneratedModelLineup ? (() => {
                  try {
                    const lineup = JSON.parse(manufacturer.aiGeneratedModelLineup);
                    if (Array.isArray(lineup) && lineup.length > 0) {
                      return (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                            <p className="text-sm font-medium">
                              {lineup.length} models with AI-selected images meeting quality standards
                            </p>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {lineup.map((model: any, idx: number) => {
                              const uniqueKey = `${model.modelId}-${idx}`;
                              return (
                              <Card key={idx} className="overflow-hidden group" data-testid={`card-model-${idx}`}>
                                <div className="aspect-[16/9] bg-[#E5E5E5] dark:bg-gray-800 relative overflow-hidden">
                                  <img
                                    src={model.processedImageUrl || model.imageUrl}
                                    alt={model.modelName}
                                    className="w-full h-full object-contain object-center transition-transform duration-200"
                                    style={{
                                      transform: `scale(${imageScales[uniqueKey] ?? model.imageScale ?? 1.0})`
                                    }}
                                    data-testid={`img-model-${idx}`}
                                    key={model.processedImageUrl || model.imageUrl}
                                    onError={(e) => {
                                      const target = e.target as HTMLImageElement;
                                      if (target.src !== model.imageUrl) {
                                        target.src = model.imageUrl;
                                      }
                                    }}
                                  />
                                  <div className="absolute top-2 right-2 flex gap-2">
                                    {model.processedImageUrl && (
                                      <Badge variant="default" className="text-xs">
                                        BG Removed
                                      </Badge>
                                    )}
                                    <Badge variant="secondary" className="text-xs">
                                      Score: {model.imageScore}
                                    </Badge>
                                  </div>
                                  {/* Image Scale Slider - Only visible on hover */}
                                  <div className="absolute bottom-2 left-2 right-2 bg-background/90 backdrop-blur-sm p-2 rounded-md space-y-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                    <div className="flex items-center justify-between gap-2">
                                      <Label className="text-xs text-muted-foreground flex-shrink-0">
                                        Size: {Math.round((imageScales[uniqueKey] ?? model.imageScale ?? 1.0) * 100)}%
                                      </Label>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 px-2"
                                        onClick={() => {
                                          const currentScale = imageScales[uniqueKey] ?? model.imageScale ?? 1.0;
                                          updateImageScale.mutate({ 
                                            modelId: model.modelId, 
                                            imageScale: currentScale 
                                          });
                                        }}
                                        disabled={updateImageScale.isPending && savingScaleModelId === model.modelId}
                                        data-testid={`button-save-scale-${idx}`}
                                      >
                                        <Save className="h-3 w-3 mr-1" />
                                        {updateImageScale.isPending && savingScaleModelId === model.modelId ? "Saving..." : "Save"}
                                      </Button>
                                    </div>
                                    <Slider
                                      value={[imageScales[uniqueKey] ?? model.imageScale ?? 1.0]}
                                      onValueChange={(value) => {
                                        setImageScales(prev => ({
                                          ...prev,
                                          [uniqueKey]: value[0]
                                        }));
                                      }}
                                      min={0.5}
                                      max={2.0}
                                      step={0.05}
                                      className="w-full"
                                      data-testid={`slider-scale-${idx}`}
                                    />
                                  </div>
                                </div>
                                <CardContent className="p-4 space-y-3">
                                  <h4 className="font-semibold text-base" data-testid={`text-model-name-${idx}`}>
                                    {model.year && `${model.year} `}{model.modelName}
                                  </h4>
                                  <div className="text-sm text-muted-foreground space-y-1">
                                    <p>Type: {model.rvType}</p>
                                    <p>
                                      Inventory: <a 
                                        href={`/search?model=${encodeURIComponent(model.modelName)}&year=${model.year || ''}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="hover:text-primary underline decoration-dotted underline-offset-2"
                                        data-testid={`link-model-count-${idx}`}
                                      >
                                        {model.vehicleCount} vehicles
                                      </a>
                                    </p>
                                    {model.priceRange.min > 0 && model.priceRange.max > 0 && (
                                      <p>
                                        Price: ${model.priceRange.min.toLocaleString()} - ${model.priceRange.max.toLocaleString()}
                                      </p>
                                    )}
                                  </div>
                                  {model.modelId && model.year && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="w-full"
                                      onClick={() => regenerateModelImage.mutate({ modelId: model.modelId, year: model.year })}
                                      disabled={regenerateModelImage.isPending && regeneratingModelId === model.modelId}
                                      data-testid={`button-regenerate-${idx}`}
                                    >
                                      <Sparkles className="h-3 w-3 mr-2" />
                                      {regenerateModelImage.isPending && regeneratingModelId === model.modelId
                                        ? "Regenerating..."
                                        : "Regenerate Image"}
                                    </Button>
                                  )}
                                </CardContent>
                              </Card>
                              );
                            })}
                          </div>
                        </div>
                      );
                    }
                  } catch (e) {
                    console.error("Error parsing model lineup:", e);
                  }
                  return null;
                })() : (
                  <div className="text-center p-8 text-muted-foreground">
                    No model lineup generated yet. Click "Generate Model Lineup" to create lineup.
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Manual Content (if any additional fields exist) */}
        <Card>
          <CardHeader>
            <CardTitle>Additional Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Founded Year:</span>
                <span className="ml-2" data-testid="text-founded-year">{manufacturer.foundedYear ?? "Not specified"}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Parent Company:</span>
                <span className="ml-2" data-testid="text-parent-company">{manufacturer.parentCompany ?? "None"}</span>
              </div>
              <div className="col-span-2">
                <span className="text-muted-foreground">ID:</span>
                <span className="ml-2 font-mono text-xs" data-testid="text-id">{manufacturer.id}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
