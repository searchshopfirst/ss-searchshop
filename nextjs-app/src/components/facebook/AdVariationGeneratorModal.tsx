import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { queryClient, apiRequest } from '@/lib/queryClient';
import {
  Sparkles,
  Check,
  X,
  Loader2,
  Trash2,
  Eye,
  Upload,
  Zap,
  Image as ImageIcon,
  Search,
  CheckCircle,
} from 'lucide-react';

interface AdVariationGeneratorProps {
  adId: string;
  adName: string;
  isOpen: boolean;
  onClose: () => void;
  imageUrl?: string;
}

interface AdVariation {
  id: number;
  variation_number: number;
  generated_title: string;
  generated_body: string;
  generated_description: string;
  generated_cta: string;
  generation_prompt: string;
  status: string;
  published_ad_id?: string;
  created_at: string;
  image_url?: string;
  generated_image_url?: string;
  image_prompt?: string;
  link_url?: string;
}

interface TargetingRecommendations {
  audience: {
    suggested: string;
    reasoning: string;
    confidence: 'high' | 'medium' | 'low';
    examples: string[];
    activeCount?: number;
    totalCount?: number;
  };
  objective: {
    suggested: string;
    reasoning: string;
    confidence: 'high' | 'medium' | 'low';
    topPerformers: Array<{
      adName: string;
      objective: string;
      score: number;
      conversions: number;
      status: string;
    }>;
    activeCount?: number;
    totalCount?: number;
  };
}

interface StockImage {
  id: number;
  url: string;
  photographer: string;
  photographer_url: string;
  alt: string;
  src: {
    original: string;
    large: string;
    medium: string;
    small: string;
  };
}

export default function AdVariationGenerator({
  adId,
  adName,
  isOpen,
  onClose,
  imageUrl,
}: AdVariationGeneratorProps) {
  const [step, setStep] = useState<'configure' | 'select-images' | 'review'>('configure');
  const [variationsCount, setVariationsCount] = useState(3);
  const [variationStyle, setVariationStyle] = useState<'conservative' | 'creative' | 'aggressive'>('creative');
  const [targetAudience, setTargetAudience] = useState('');
  const [campaignObjective, setCampaignObjective] = useState('');
  const [generateImages, setGenerateImages] = useState(false);
  const [useStockImages, setUseStockImages] = useState(false);
  const [useCustomImage, setUseCustomImage] = useState(false);
  const [imageStyle, setImageStyle] = useState<'photorealistic' | 'illustration' | 'minimal' | 'bold'>('photorealistic');
  const [productDescription, setProductDescription] = useState('');
  const [previewVariation, setPreviewVariation] = useState<AdVariation | null>(null);
  
  // Stock image search and selection state
  const [imageSearchQuery, setImageSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<StockImage[]>([]);
  const [selectedImages, setSelectedImages] = useState<StockImage[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  
  // Custom image upload state - now supports multiple images
  const [customImages, setCustomImages] = useState<Array<{url: string; filename: string}>>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  
  const { toast } = useToast();
  
  // Fetch creative assets if no imageUrl provided
  const { data: creativeAssets } = useQuery<{ image_url?: string; full_image_url?: string }>({
    queryKey: ['/api/facebook/ads', adId, 'creative'],
    enabled: isOpen && !imageUrl,
  });
  
  const originalImage = imageUrl || creativeAssets?.full_image_url || creativeAssets?.image_url;

  const { data: variations, isLoading: isLoadingVariations, refetch: refetchVariations } = useQuery<AdVariation[]>({
    queryKey: ['/api/facebook/ads', adId, 'test-variations'],
    queryFn: async () => {
      const res = await fetch(`/api/facebook/ads/${adId}/test-variations`, {
        credentials: 'include',
      });
      if (!res.ok) {
        throw new Error('Failed to fetch variations');
      }
      return res.json();
    },
    enabled: isOpen,
    staleTime: 0, // Always refetch when dialog opens
    refetchOnMount: 'always', // Force fresh data on mount
  });

  const { data: recommendations, isLoading: isLoadingRecommendations } = useQuery<TargetingRecommendations>({
    queryKey: ['/api/facebook/ads', adId, 'targeting-recommendations'],
    enabled: isOpen && step === 'configure',
  });

  // Image search function
  const handleSearchImages = async () => {
    if (!imageSearchQuery.trim()) {
      toast({
        title: 'Search query required',
        description: 'Please enter a search term to find images',
        variant: 'destructive',
      });
      return;
    }
    
    setIsSearching(true);
    try {
      const res = await fetch(`/api/facebook/stock-images/search?query=${encodeURIComponent(imageSearchQuery)}&perPage=30`, {
        credentials: 'include',
      });
      
      if (!res.ok) {
        throw new Error('Failed to search images');
      }
      
      const data = await res.json();
      setSearchResults(data.images || []);
      
      if (data.images?.length === 0) {
        toast({
          title: 'No images found',
          description: 'Try a different search term',
        });
      }
    } catch (error: any) {
      toast({
        title: 'Search failed',
        description: error.message || 'Failed to search for images',
        variant: 'destructive',
      });
    } finally {
      setIsSearching(false);
    }
  };
  
  // Toggle image selection
  const toggleImageSelection = (image: StockImage) => {
    setSelectedImages(prev => {
      const isSelected = prev.some(img => img.id === image.id);
      if (isSelected) {
        return prev.filter(img => img.id !== image.id);
      } else {
        return [...prev, image];
      }
    });
  };

  // Custom image upload handlers - supports multiple images
  const handleFileSelect = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast({
        title: 'Invalid file type',
        description: 'Please upload an image file (JPG, PNG, etc.)',
        variant: 'destructive',
      });
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      toast({
        title: 'File too large',
        description: 'Please upload an image smaller than 25MB',
        variant: 'destructive',
      });
      return;
    }

    setIsUploading(true);

    try {
      // Upload file to server
      const formData = new FormData();
      formData.append('image', file);
      
      const res = await fetch('/api/facebook/upload-image', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || 'Failed to upload image');
      }
      
      const data = await res.json();
      
      // Add to array of custom images
      setCustomImages(prev => [...prev, { url: data.url, filename: data.filename }]);
      setIsUploading(false);
      
      toast({
        title: 'Image uploaded',
        description: `${customImages.length + 1} image(s) ready to use`,
      });
    } catch (error: any) {
      toast({
        title: 'Upload failed',
        description: error.message || 'Failed to upload image',
        variant: 'destructive',
      });
      setIsUploading(false);
    }
  };

  // Handle multiple file uploads
  const handleMultipleFiles = async (files: FileList) => {
    const fileArray = Array.from(files);
    for (const file of fileArray) {
      await handleFileSelect(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      handleMultipleFiles(files);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleMultipleFiles(files);
    }
  };

  const removeCustomImage = (index: number) => {
    setCustomImages(prev => prev.filter((_, i) => i !== index));
  };

  const clearAllCustomImages = () => {
    setCustomImages([]);
  };

  const generateMutation = useMutation({
    mutationFn: async () => {
      // If AI image generation is enabled (not stock or custom), source URL is required
      if (generateImages && !useStockImages && !useCustomImage && !originalImage) {
        throw new Error('Source image URL is required for AI image generation');
      }
      
      // If using custom images, validate at least one is uploaded
      if (useCustomImage && customImages.length === 0) {
        throw new Error('Please upload at least one image');
      }
      
      let formattedSelectedImages: any[] = [];
      
      // If using custom images, format them for the API
      if (useCustomImage && customImages.length > 0) {
        formattedSelectedImages = customImages.map((img, index) => ({
          url: img.url,
          photographer: `Custom Upload ${index + 1}`,
          photographer_url: '',
          is_custom: true,
        }));
      }
      
      // If using stock images, first get download URLs
      if (useStockImages && selectedImages.length > 0) {
        try {
          const licenseRes = await fetch('/api/facebook/stock-images/license', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              imageIds: selectedImages.map(img => img.id),
              size: 'huge',
            }),
          });
          
          if (!licenseRes.ok) {
            const errorData = await licenseRes.json();
            throw new Error(errorData.error || 'Failed to get image URLs');
          }
          
          const licenseData = await licenseRes.json();
          
          // Map URLs to selected images
          const licensedUrlMap = new Map(
            licenseData.licensed_images.map((li: any) => [li.image_id, li.download_url])
          );
          
          formattedSelectedImages = selectedImages.map(img => ({
            url: licensedUrlMap.get(img.id) || img.src.large,
            photographer: img.photographer,
            photographer_url: img.photographer_url,
            unsplash_url: img.url,
          }));
        } catch (error: any) {
          console.error('Failed to get image URLs:', error);
          throw new Error(`Failed to get stock image URLs: ${error.message}`);
        }
      }
      
      const response = await apiRequest(
        `/api/facebook/ads/${adId}/generate-variations`,
        'POST',
        {
          variations_count: variationsCount,
          variation_style: variationStyle,
          target_audience: targetAudience,
          campaign_objective: campaignObjective,
          generate_images: generateImages || useStockImages || useCustomImage,
          use_stock_images: useStockImages,
          use_custom_image: useCustomImage,
          image_style: imageStyle,
          product_description: productDescription,
          source_image_url: (generateImages && !useStockImages && !useCustomImage) ? originalImage : undefined,
          selected_images: (useStockImages || useCustomImage) ? formattedSelectedImages : [],
        }
      );
      return response.json();
    },
    onSuccess: async () => {
      let description = `${variationsCount} variations have been created successfully`;
      if (useCustomImage) {
        description = `${variationsCount} variations with your custom image have been created`;
      } else if (useStockImages) {
        description = `${variationsCount} variations with free stock images have been created`;
      } else if (generateImages) {
        description = `${variationsCount} variations with AI images have been created`;
      }
      
      toast({
        title: 'Variations generated',
        description,
      });
      // Force refetch to get fresh data (bypasses any cache)
      await queryClient.refetchQueries({ queryKey: ['/api/facebook/ads', adId, 'test-variations'] });
      setStep('review');
    },
    onError: (error: any) => {
      toast({
        title: 'Generation failed',
        description: error.message || 'Failed to generate variations',
        variant: 'destructive',
      });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ variationId, status, rejected_reason }: any) => {
      const response = await apiRequest(
        `/api/facebook/variations/${variationId}/status`,
        'PATCH',
        { status, rejected_reason }
      );
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/facebook/ads', adId, 'test-variations'] });
    },
  });

  const publishMutation = useMutation({
    mutationFn: async (variationId: number) => {
      const response = await apiRequest(
        `/api/facebook/variations/${variationId}/publish`,
        'POST',
        {} // Page ID is auto-detected on the backend
      );
      return response.json();
    },
    onSuccess: (_, variationId) => {
      toast({
        title: 'Published successfully',
        description: 'Variation has been published to Facebook Ads Manager as a paused ad',
      });
      queryClient.invalidateQueries({ queryKey: ['/api/facebook/ads', adId, 'test-variations'] });
    },
    onError: (error: any) => {
      toast({
        title: 'Publishing failed',
        description: error.message || 'Failed to publish variation',
        variant: 'destructive',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (variationId: number) => {
      const response = await apiRequest(
        `/api/facebook/variations/${variationId}`,
        'DELETE'
      );
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: 'Variation deleted',
        description: 'Variation has been removed',
      });
      queryClient.invalidateQueries({ queryKey: ['/api/facebook/ads', adId, 'test-variations'] });
    },
  });

  const handleGenerate = () => {
    // If stock images is selected, go to image selection step first
    if (useStockImages) {
      setStep('select-images');
      return;
    }
    generateMutation.mutate();
  };
  
  // Called from image selection step to proceed with generation
  const handleProceedWithSelectedImages = () => {
    if (selectedImages.length === 0) {
      toast({
        title: 'No images selected',
        description: 'Please select at least one image or go back to choose a different option',
        variant: 'destructive',
      });
      return;
    }
    generateMutation.mutate();
  };

  const handleApprove = (variationId: number) => {
    updateStatusMutation.mutate({ variationId, status: 'approved' });
  };

  const handleReject = (variationId: number) => {
    updateStatusMutation.mutate({ variationId, status: 'rejected' });
  };

  const handlePublish = (variationId: number) => {
    publishMutation.mutate(variationId);
  };

  const handleDelete = (variationId: number) => {
    deleteMutation.mutate(variationId);
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: any = {
      draft: { variant: 'outline', label: 'Draft' },
      approved: { variant: 'default', label: 'Approved' },
      rejected: { variant: 'destructive', label: 'Rejected' },
      published: { variant: 'default', label: 'Published' },
    };

    const config = statusConfig[status] || statusConfig.draft;
    return <Badge variant={config.variant as any} data-testid={`badge-status-${status}`}>{config.label}</Badge>;
  };

  const handleClose = () => {
    setStep('configure');
    setSelectedImages([]);
    setSearchResults([]);
    setImageSearchQuery('');
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-5xl max-h-[90vh] flex flex-col">
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            AI Ad Variation Generator
          </DialogTitle>
          <DialogDescription>
            Generate and test creative variations for: {adName}
          </DialogDescription>
        </DialogHeader>

        {step === 'configure' && (
          <div className="flex-1 overflow-y-auto min-h-0 pr-4">
            <div className="space-y-6 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="variations-count">Number of Variations</Label>
                <Select
                  value={variationsCount.toString()}
                  onValueChange={(value) => setVariationsCount(parseInt(value))}
                >
                  <SelectTrigger id="variations-count" data-testid="select-variations-count">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2">2 Variations</SelectItem>
                    <SelectItem value="3">3 Variations</SelectItem>
                    <SelectItem value="4">4 Variations</SelectItem>
                    <SelectItem value="5">5 Variations</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="variation-style">Variation Style</Label>
                <Select
                  value={variationStyle}
                  onValueChange={(value: any) => setVariationStyle(value)}
                >
                  <SelectTrigger id="variation-style" data-testid="select-variation-style">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="conservative">Conservative</SelectItem>
                    <SelectItem value="creative">Creative</SelectItem>
                    <SelectItem value="aggressive">Aggressive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Smart Recommendations Section */}
            {!isLoadingRecommendations && recommendations && (
              <Card className="border-primary/20 bg-primary/5">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-primary" />
                    <CardTitle className="text-sm">Smart Recommendations</CardTitle>
                  </div>
                  <CardDescription className="text-xs">
                    Based on your top-performing ads
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Check if we have any recommendations */}
                  {!recommendations.audience.suggested && !recommendations.objective.suggested ? (
                    <div className="text-center py-4">
                      <p className="text-sm text-muted-foreground mb-2">
                        No recommendations available yet
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Recommendations are based on ads with a score ≥70, conversions &gt;0, and spend &gt;$50 in the selected time window.
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Audience Recommendation */}
                      {recommendations.audience.suggested && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-semibold">Target Audience</Label>
                            <div className="flex items-center gap-2">
                              {recommendations.audience.activeCount !== undefined && recommendations.audience.totalCount !== undefined && (
                                <span className="text-xs text-muted-foreground">
                                  {recommendations.audience.activeCount} of {recommendations.audience.totalCount} active
                                </span>
                              )}
                              <Badge 
                                variant={
                                  recommendations.audience.confidence === 'high' ? 'default' :
                                  recommendations.audience.confidence === 'medium' ? 'secondary' : 'outline'
                                }
                                className="text-xs"
                              >
                                {recommendations.audience.confidence} confidence
                              </Badge>
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            className="w-full justify-start text-left h-auto py-2 px-3 hover-elevate"
                            onClick={() => setTargetAudience(recommendations.audience.suggested)}
                            data-testid="button-use-audience-recommendation"
                          >
                            <div className="space-y-1 flex-1">
                              <p className="font-medium text-sm">{recommendations.audience.suggested}</p>
                              <p className="text-xs text-muted-foreground">{recommendations.audience.reasoning}</p>
                              {recommendations.audience.examples && recommendations.audience.examples.length > 0 && (
                                <div className="pt-2 space-y-1">
                                  <p className="text-xs font-semibold">Top performers using this:</p>
                                  {recommendations.audience.examples.map((example: string, idx: number) => (
                                    <p key={idx} className="text-xs text-muted-foreground pl-2">• {example}</p>
                                  ))}
                                </div>
                              )}
                            </div>
                          </Button>
                        </div>
                      )}

                      {/* Objective Recommendation */}
                      {recommendations.objective.suggested && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label className="text-xs font-semibold">Campaign Objective</Label>
                            <div className="flex items-center gap-2">
                              {recommendations.objective.activeCount !== undefined && recommendations.objective.totalCount !== undefined && (
                                <span className="text-xs text-muted-foreground">
                                  {recommendations.objective.activeCount} of {recommendations.objective.totalCount} active
                                </span>
                              )}
                              <Badge 
                                variant={
                                  recommendations.objective.confidence === 'high' ? 'default' :
                                  recommendations.objective.confidence === 'medium' ? 'secondary' : 'outline'
                                }
                                className="text-xs"
                              >
                                {recommendations.objective.confidence} confidence
                              </Badge>
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            className="w-full justify-start text-left h-auto py-2 px-3 hover-elevate"
                            onClick={() => setCampaignObjective(recommendations.objective.suggested)}
                            data-testid="button-use-objective-recommendation"
                          >
                            <div className="space-y-1 flex-1">
                              <p className="font-medium text-sm">{recommendations.objective.suggested}</p>
                              <p className="text-xs text-muted-foreground">{recommendations.objective.reasoning}</p>
                              {recommendations.objective.topPerformers && recommendations.objective.topPerformers.length > 0 && (
                                <div className="pt-2 space-y-1">
                                  <p className="text-xs font-semibold">Top performers:</p>
                                  {recommendations.objective.topPerformers.map((performer: any, idx: number) => (
                                    <div key={idx} className="flex items-center justify-between pl-2">
                                      <p className="text-xs text-muted-foreground">
                                        • {performer.adName} ({performer.score}/100, {performer.conversions} conversions)
                                      </p>
                                      <Badge 
                                        variant={performer.status === 'Active' ? 'default' : 'outline'}
                                        className="text-xs ml-2"
                                      >
                                        {performer.status}
                                      </Badge>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            )}

            <div className="space-y-2">
              <Label htmlFor="target-audience">Target Audience (Optional)</Label>
              <Input
                id="target-audience"
                data-testid="input-target-audience"
                placeholder="e.g., Young professionals aged 25-35"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="campaign-objective">Campaign Objective (Optional)</Label>
              <Input
                id="campaign-objective"
                data-testid="input-campaign-objective"
                placeholder="e.g., Lead generation, Brand awareness, Conversions"
                value={campaignObjective}
                onChange={(e) => setCampaignObjective(e.target.value)}
              />
            </div>

            {/* Image Options Section */}
            <Card className="border-primary/20">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2">
                  <ImageIcon className="h-4 w-4 text-primary" />
                  <CardTitle className="text-sm">Image Options</CardTitle>
                </div>
                <CardDescription className="text-xs">
                  Choose how to handle images for your ad variations
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-3">
                  <div 
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      !generateImages && !useStockImages && !useCustomImage
                        ? 'border-primary bg-primary/5' 
                        : 'border-muted hover:border-muted-foreground/30'
                    }`}
                    onClick={() => { setGenerateImages(false); setUseStockImages(false); setUseCustomImage(false); }}
                    data-testid="option-keep-original"
                  >
                    <div className={`w-4 h-4 rounded-full border-2 mt-0.5 flex items-center justify-center ${
                      !generateImages && !useStockImages && !useCustomImage ? 'border-primary' : 'border-muted-foreground'
                    }`}>
                      {!generateImages && !useStockImages && !useCustomImage && <div className="w-2 h-2 rounded-full bg-primary" />}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-sm">Keep Original Image</p>
                      <p className="text-xs text-muted-foreground">Use the existing ad image for all variations</p>
                    </div>
                  </div>
                  
                  <div 
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      useCustomImage 
                        ? 'border-primary bg-primary/5' 
                        : 'border-muted hover:border-muted-foreground/30'
                    }`}
                    onClick={() => { setUseCustomImage(true); setUseStockImages(false); setGenerateImages(false); }}
                    data-testid="option-upload-image"
                  >
                    <div className={`w-4 h-4 rounded-full border-2 mt-0.5 flex items-center justify-center ${
                      useCustomImage ? 'border-primary' : 'border-muted-foreground'
                    }`}>
                      {useCustomImage && <div className="w-2 h-2 rounded-full bg-primary" />}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm">Upload Custom Image</p>
                        <Badge variant="secondary" className="text-xs">Free</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">Upload your own image to use for all variations</p>
                    </div>
                  </div>
                  
                  <div 
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      useStockImages 
                        ? 'border-primary bg-primary/5' 
                        : 'border-muted hover:border-muted-foreground/30'
                    }`}
                    onClick={() => { setUseStockImages(true); setGenerateImages(false); setUseCustomImage(false); }}
                    data-testid="option-stock-images"
                  >
                    <div className={`w-4 h-4 rounded-full border-2 mt-0.5 flex items-center justify-center ${
                      useStockImages ? 'border-primary' : 'border-muted-foreground'
                    }`}>
                      {useStockImages && <div className="w-2 h-2 rounded-full bg-primary" />}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm">Free Stock Images</p>
                        <Badge variant="secondary" className="text-xs">Free</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">High-quality photos from Unsplash based on your ad content</p>
                    </div>
                  </div>
                  
                  <div 
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      generateImages && !useStockImages && !useCustomImage
                        ? 'border-primary bg-primary/5' 
                        : !originalImage 
                          ? 'border-muted opacity-60 cursor-not-allowed' 
                          : 'border-muted hover:border-muted-foreground/30'
                    }`}
                    onClick={() => { 
                      if (originalImage) {
                        setGenerateImages(true); 
                        setUseStockImages(false);
                        setUseCustomImage(false);
                      }
                    }}
                    data-testid="option-ai-images"
                  >
                    <div className={`w-4 h-4 rounded-full border-2 mt-0.5 flex items-center justify-center ${
                      generateImages && !useStockImages && !useCustomImage ? 'border-primary' : 'border-muted-foreground'
                    }`}>
                      {generateImages && !useStockImages && !useCustomImage && <div className="w-2 h-2 rounded-full bg-primary" />}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm">AI Generated Images</p>
                        <Badge variant="outline" className="text-xs">~$0.04/image</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {originalImage 
                          ? "Custom images generated by DALL-E (10-20 sec each)"
                          : "Requires source image - not available for this ad"}
                      </p>
                    </div>
                  </div>
                </div>
                
                {/* Custom Image Upload Section - Multiple Images */}
                {useCustomImage && (
                  <div className="space-y-4 pt-2 border-t">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label>Upload Your Images</Label>
                        {customImages.length > 0 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={clearAllCustomImages}
                            className="text-xs text-muted-foreground"
                            data-testid="button-clear-all-images"
                          >
                            Clear all
                          </Button>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Upload {variationsCount} image{variationsCount !== 1 ? 's' : ''} for different variations, or fewer to cycle through
                      </p>
                      
                      {/* Grid of uploaded images */}
                      {customImages.length > 0 && (
                        <div className="grid grid-cols-3 gap-2 mb-3">
                          {customImages.map((img, index) => (
                            <div key={index} className="relative group aspect-square">
                              <img 
                                src={img.url} 
                                alt={`Upload ${index + 1}`}
                                className="w-full h-full object-cover rounded-lg border"
                              />
                              <Button
                                size="icon"
                                variant="destructive"
                                className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                onClick={() => removeCustomImage(index)}
                                data-testid={`button-remove-image-${index}`}
                              >
                                <X className="h-3 w-3" />
                              </Button>
                              <div className="absolute bottom-1 left-1 bg-black/70 text-white text-xs px-1.5 py-0.5 rounded">
                                {index + 1}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                      
                      {/* Upload dropzone */}
                      <div
                        className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
                          isDragging 
                            ? 'border-primary bg-primary/10' 
                            : 'border-muted-foreground/30 hover:border-primary/50'
                        }`}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        onClick={() => document.getElementById('custom-image-input')?.click()}
                        data-testid="dropzone-custom-image"
                      >
                        <input
                          id="custom-image-input"
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={handleFileInputChange}
                        />
                        {isUploading ? (
                          <div className="flex flex-col items-center gap-2">
                            <Loader2 className="h-6 w-6 animate-spin text-primary" />
                            <p className="text-sm text-muted-foreground">Uploading...</p>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-1">
                            <Upload className="h-6 w-6 text-muted-foreground" />
                            <p className="text-sm font-medium">
                              {isDragging ? 'Drop images here' : customImages.length > 0 ? 'Add more images' : 'Drag & drop or click to upload'}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              JPG, PNG, WebP (max 25MB each)
                            </p>
                          </div>
                        )}
                      </div>
                      
                      {/* Status message */}
                      {customImages.length > 0 && (
                        <div className="flex items-center gap-2 text-sm">
                          <CheckCircle className="h-4 w-4 text-green-500" />
                          <span className="text-muted-foreground">
                            {customImages.length} image{customImages.length !== 1 ? 's' : ''} uploaded
                            {customImages.length < variationsCount && (
                              <span> (images will cycle for {variationsCount} variations)</span>
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {generateImages && !useStockImages && !useCustomImage && (
                  <div className="space-y-4 pt-2 border-t">
                    <div className="space-y-2">
                      <Label htmlFor="image-style">Image Style</Label>
                      <Select
                        value={imageStyle}
                        onValueChange={(value: any) => setImageStyle(value)}
                      >
                        <SelectTrigger id="image-style" data-testid="select-image-style">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="photorealistic">Photorealistic</SelectItem>
                          <SelectItem value="illustration">Illustration</SelectItem>
                          <SelectItem value="minimal">Minimal</SelectItem>
                          <SelectItem value="bold">Bold & Vibrant</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="product-description">Product/Service Description</Label>
                      <Textarea
                        id="product-description"
                        data-testid="input-product-description"
                        placeholder="Describe your product or service to help AI generate relevant images..."
                        value={productDescription}
                        onChange={(e) => setProductDescription(e.target.value)}
                        rows={3}
                      />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="bg-muted p-4 rounded-lg space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Zap className="h-4 w-4 text-primary" />
                Style Guide
              </div>
              <div className="text-sm text-muted-foreground space-y-1">
                <p><strong>Conservative:</strong> Stay close to the original messaging with minor improvements</p>
                <p><strong>Creative:</strong> Test different angles and hooks while maintaining professionalism</p>
                <p><strong>Aggressive:</strong> Bold, attention-grabbing copy with strong urgency and CTAs</p>
              </div>
            </div>
            </div>
          </div>
        )}

        {step === 'select-images' && (
          <div className="flex-1 overflow-y-auto min-h-0 pr-4">
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Search for Stock Images</Label>
                <p className="text-sm text-muted-foreground">
                  Search for images that match your ad. Select the images you want to use for your variations.
                </p>
              </div>
              
              {/* Search Bar */}
              <div className="flex gap-2">
                <Input
                  placeholder="e.g., motorhome, RV camping, travel trailer..."
                  value={imageSearchQuery}
                  onChange={(e) => setImageSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearchImages()}
                  data-testid="input-image-search"
                  className="flex-1"
                />
                <Button 
                  onClick={handleSearchImages}
                  disabled={isSearching}
                  data-testid="button-search-images"
                >
                  {isSearching ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Search className="h-4 w-4" />
                  )}
                  <span className="ml-2">Search</span>
                </Button>
              </div>
              
              {/* Quick Search Suggestions */}
              <div className="flex flex-wrap gap-2">
                <span className="text-xs text-muted-foreground">Try:</span>
                {['motorhome', 'RV camping', 'travel trailer', 'family vacation', 'road trip', 'outdoor adventure'].map((suggestion) => (
                  <Badge 
                    key={suggestion}
                    variant="secondary" 
                    className="cursor-pointer text-xs"
                    onClick={() => {
                      setImageSearchQuery(suggestion);
                      // Trigger search after setting query
                      setTimeout(() => {
                        const searchBtn = document.querySelector('[data-testid="button-search-images"]') as HTMLButtonElement;
                        if (searchBtn) searchBtn.click();
                      }, 50);
                    }}
                    data-testid={`suggestion-${suggestion.replace(/\s+/g, '-')}`}
                  >
                    {suggestion}
                  </Badge>
                ))}
              </div>
              
              {/* Selected Images Summary */}
              {selectedImages.length > 0 && (
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-primary" />
                      <span className="text-sm font-medium">
                        {selectedImages.length} image{selectedImages.length !== 1 ? 's' : ''} selected
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedImages([])}
                      data-testid="button-clear-selection"
                    >
                      Clear all
                    </Button>
                  </div>
                  
                  {/* Selected thumbnails */}
                  <div className="flex gap-2 mt-2 flex-wrap">
                    {selectedImages.map((img) => (
                      <div 
                        key={img.id} 
                        className="relative w-16 h-16 rounded overflow-hidden border-2 border-primary"
                      >
                        <img 
                          src={img.src.small} 
                          alt={img.alt}
                          className="w-full h-full object-cover"
                        />
                        <button
                          className="absolute top-0 right-0 bg-destructive text-destructive-foreground rounded-bl p-0.5"
                          onClick={() => toggleImageSelection(img)}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Search Results Grid */}
              {searchResults.length > 0 && (
                <div className="space-y-2">
                  <Label>Search Results</Label>
                  <p className="text-xs text-muted-foreground">
                    Click to select images. Free photos from Unsplash.
                  </p>
                  <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
                    {searchResults.map((image) => {
                      const isSelected = selectedImages.some(img => img.id === image.id);
                      return (
                        <div 
                          key={image.id}
                          className={`relative aspect-square rounded-lg overflow-hidden cursor-pointer transition-all ${
                            isSelected 
                              ? 'ring-2 ring-primary ring-offset-2' 
                              : 'hover:ring-2 hover:ring-muted-foreground/30'
                          }`}
                          onClick={() => toggleImageSelection(image)}
                          data-testid={`image-result-${image.id}`}
                        >
                          <img 
                            src={image.src.medium} 
                            alt={image.alt}
                            className="w-full h-full object-cover"
                          />
                          {isSelected && (
                            <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                              <CheckCircle className="h-8 w-8 text-primary" />
                            </div>
                          )}
                          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-1">
                            <p className="text-xs text-white truncate">
                              by {image.photographer}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
              
              {/* Empty state */}
              {searchResults.length === 0 && !isSearching && (
                <div className="text-center py-12 text-muted-foreground">
                  <ImageIcon className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>Search for images to get started</p>
                  <p className="text-sm mt-1">Try "motorhome", "RV camping", or "travel trailer"</p>
                </div>
              )}
              
              {isSearching && (
                <div className="text-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
                  <p className="mt-2 text-muted-foreground">Searching images...</p>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 'review' && (
          <div className="flex-1 overflow-y-auto min-h-0 pr-4">
            {isLoadingVariations ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="space-y-4 py-4">
                {/* Info note about AI variations */}
                <div className="text-xs text-muted-foreground bg-muted/30 px-3 py-2 rounded-lg flex items-center gap-2">
                  <Sparkles className="h-3 w-3" />
                  AI generates text variations (Title, Body, Description, CTA){variations?.some(v => v.generated_image_url) ? ' and custom images' : ' while keeping your original image'}
                </div>

                {/* Variations List */}
                {variations && Array.isArray(variations) && variations.map((variation: AdVariation) => (
                  <Card key={variation.id} data-testid={`card-variation-${variation.id}`}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">
                          Variation #{variation.variation_number}
                        </CardTitle>
                        <div className="flex items-center gap-2">
                          {getStatusBadge(variation.status)}
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDelete(variation.id)}
                            disabled={variation.status === 'published'}
                            data-testid={`button-delete-${variation.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <CardDescription className="text-xs">
                        {variation.generation_prompt}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex gap-4">
                        {/* Images Column */}
                        <div className="shrink-0 flex gap-2">
                          {/* Show original image OR stock/AI generated image */}
                          {variation.generated_image_url ? (
                            <div>
                              <img 
                                src={variation.generated_image_url} 
                                alt={variation.image_prompt?.includes('Stock') ? "Stock photo" : "AI generated"} 
                                className="w-24 h-24 object-cover rounded-md border border-primary/50"
                              />
                              <p className="text-[10px] text-primary mt-1 text-center flex items-center justify-center gap-1">
                                {variation.image_prompt?.includes('Stock') ? (
                                  <>
                                    <ImageIcon className="h-2.5 w-2.5" />
                                    Stock Photo
                                  </>
                                ) : (
                                  <>
                                    <Sparkles className="h-2.5 w-2.5" />
                                    AI Generated
                                  </>
                                )}
                              </p>
                            </div>
                          ) : (originalImage || variation.image_url) ? (
                            <div>
                              <img 
                                src={originalImage || variation.image_url} 
                                alt="Original ad" 
                                className="w-24 h-24 object-cover rounded-md border"
                              />
                              <p className="text-[10px] text-muted-foreground mt-1 text-center">Original</p>
                            </div>
                          ) : null}
                        </div>
                        {/* Text Variations */}
                        <div className="flex-1 space-y-3">
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">Title</Label>
                            <p className="font-medium text-sm">{variation.generated_title}</p>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">Body</Label>
                            <p className="text-sm">{variation.generated_body}</p>
                          </div>
                          <div className="flex gap-4">
                            <div className="flex-1 space-y-1">
                              <Label className="text-xs text-muted-foreground">Description</Label>
                              <p className="text-sm">{variation.generated_description}</p>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs text-muted-foreground">CTA</Label>
                              <Badge variant="outline">{variation.generated_cta}</Badge>
                            </div>
                          </div>
                        </div>
                      </div>

                      <Separator />

                      <div className="flex items-center justify-end gap-2">
                        {variation.status === 'draft' && (
                          <>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleReject(variation.id)}
                              disabled={updateStatusMutation.isPending}
                              data-testid={`button-reject-${variation.id}`}
                            >
                              <X className="h-4 w-4 mr-2" />
                              Reject
                            </Button>
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => handleApprove(variation.id)}
                              disabled={updateStatusMutation.isPending}
                              data-testid={`button-approve-${variation.id}`}
                            >
                              <Check className="h-4 w-4 mr-2" />
                              Approve
                            </Button>
                          </>
                        )}

                        {variation.status === 'approved' && (
                          <Button
                            size="sm"
                            variant="default"
                            onClick={() => handlePublish(variation.id)}
                            disabled={publishMutation.isPending}
                            data-testid={`button-publish-${variation.id}`}
                          >
                            {publishMutation.isPending ? (
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            ) : (
                              <Upload className="h-4 w-4 mr-2" />
                            )}
                            Publish to Facebook
                          </Button>
                        )}

                        {variation.status === 'published' && (
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Check className="h-4 w-4 text-green-600" />
                            Published to Facebook (ID: {variation.published_ad_id})
                          </div>
                        )}
                        
                        {/* Preview Button - always visible */}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setPreviewVariation(variation)}
                          data-testid={`button-preview-${variation.id}`}
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          Preview
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}

                {(!variations || !Array.isArray(variations) || variations.length === 0) && (
                  <div className="text-center py-12 text-muted-foreground">
                    <Sparkles className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No variations yet. Generate some to get started!</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <DialogFooter className="flex items-center justify-between">
          <div className="flex-1">
            {step === 'review' && variations && Array.isArray(variations) && variations.length > 0 && (
              <Button
                variant="outline"
                onClick={() => setStep('configure')}
                data-testid="button-back-configure"
              >
                Generate More
              </Button>
            )}
            {step === 'select-images' && (
              <Button
                variant="outline"
                onClick={() => {
                  setStep('configure');
                  setSearchResults([]);
                  setSelectedImages([]);
                  setImageSearchQuery('');
                }}
                data-testid="button-back-from-images"
              >
                Back
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleClose} data-testid="button-close">
              Close
            </Button>
            {step === 'configure' && (
              <Button
                onClick={handleGenerate}
                disabled={generateMutation.isPending}
                data-testid="button-generate"
              >
                {generateMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    {useStockImages ? 'Select Images' : 'Generate Variations'}
                  </>
                )}
              </Button>
            )}
            {step === 'select-images' && (
              <Button
                onClick={handleProceedWithSelectedImages}
                disabled={generateMutation.isPending || selectedImages.length === 0}
                data-testid="button-generate-with-images"
              >
                {generateMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    Generate with {selectedImages.length} Image{selectedImages.length !== 1 ? 's' : ''}
                  </>
                )}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>

      {/* Facebook Ad Preview Dialog */}
      <Dialog open={!!previewVariation} onOpenChange={() => setPreviewVariation(null)}>
        <DialogContent className="max-w-md p-0 overflow-hidden" data-testid="dialog-preview">
          <div className="bg-white dark:bg-gray-900">
            {/* Facebook Post Header */}
            <div className="p-3 flex items-center gap-3 border-b">
              <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white font-bold">
                {adName.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1">
                <p className="font-semibold text-sm">{adName.split('/')[0] || 'Your Business'}</p>
                <p className="text-xs text-muted-foreground">Sponsored</p>
              </div>
            </div>
            
            {/* Post Body Text */}
            <div className="px-3 py-2">
              <p className="text-sm">{previewVariation?.generated_body}</p>
            </div>
            
            {/* Ad Image */}
            <div className="relative aspect-square w-full bg-gray-100 dark:bg-gray-800">
              <img 
                src={previewVariation?.generated_image_url || originalImage || previewVariation?.image_url}
                alt="Ad preview"
                className="w-full h-full object-cover"
              />
            </div>
            
            {/* Link Preview Box */}
            <div className="border-t border-b bg-gray-50 dark:bg-gray-800/50 p-3">
              <p className="text-xs text-muted-foreground uppercase mb-1">
                {previewVariation?.link_url ? new URL(previewVariation.link_url).hostname : 'yourwebsite.com'}
              </p>
              <p className="font-semibold text-sm mb-1">{previewVariation?.generated_title}</p>
              <p className="text-xs text-muted-foreground line-clamp-2">{previewVariation?.generated_description}</p>
            </div>
            
            {/* CTA Button */}
            <div className="p-3">
              <Button className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                {previewVariation?.generated_cta || 'Learn More'}
              </Button>
            </div>
            
            {/* Facebook Reactions Bar */}
            <div className="px-3 pb-3 flex items-center justify-between text-xs text-muted-foreground border-t pt-2">
              <div className="flex items-center gap-1">
                <span className="flex -space-x-1">
                  <span className="w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center text-white text-[8px]">👍</span>
                  <span className="w-4 h-4 rounded-full bg-red-500 flex items-center justify-center text-white text-[8px]">❤️</span>
                </span>
                <span>Preview</span>
              </div>
              <div className="flex gap-4">
                <span>Comment</span>
                <span>Share</span>
              </div>
            </div>
          </div>
          
          <div className="p-3 border-t bg-muted/30">
            <p className="text-xs text-muted-foreground text-center">
              This is an approximate preview. Actual appearance may vary on Facebook.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}
