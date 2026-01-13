import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { useVertical } from "@/hooks/useVertical";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, ExternalLink, MapPin, Calendar, Building2, Tag, Wand2 } from "lucide-react";
import type { Manufacturer } from "@/lib/db/schema";
import { ManufacturerStructuredData } from "@/components/VehicleStructuredData";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { sanitizeHtml } from "@/lib/sanitize";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import mountainBackground1 from "@assets/stock_images/mountain_landscape_s_2eed4ee5.jpg";
import desertBackground1 from "@assets/stock_images/desert_road_landscap_bddab9a6.jpg";
import desertBackground2 from "@assets/stock_images/desert_road_landscap_864dc2d8.jpg";
import forestBackground1 from "@assets/stock_images/forest_trees_nature__cef605e5.jpg";
import forestBackground2 from "@assets/stock_images/forest_trees_nature__e0447d50.jpg";
import coastalBackground1 from "@assets/stock_images/coastal_ocean_beach__069b1c89.jpg";

const SCENIC_BACKGROUNDS = [
  mountainBackground1,
  desertBackground1,
  forestBackground1,
  coastalBackground1,
  desertBackground2,
  forestBackground2,
];

interface ModelInfo {
  name: string;
  type: string;
  description: string;
  imageUrl: string;
  learnMoreUrl: string;
}

const GRAND_DESIGN_2026_MODELS: ModelInfo[] = [
  {
    name: "Solitude",
    type: "Luxury Fifth Wheel",
    description: "The pinnacle of luxury fifth wheel living with residential features and spacious designs.",
    imageUrl: "https://assets-cdn.interactcp.com/campersinn/unit_photo/imgh_800x600-m0821202519510960/unit_photo_202508210751096020984832.jpg",
    learnMoreUrl: "https://www.granddesignrv.com/showroom/2026/solitude"
  },
  {
    name: "Reflection",
    type: "Fifth Wheel",
    description: "Premium fifth wheel with innovative design and exceptional quality for full-time living.",
    imageUrl: "https://assets-cdn.interactcp.com/campersinn/unit_photo/imgh_800x600-m0623202519282184/unit_photo_202506230728218429137707.jpg",
    learnMoreUrl: "https://www.granddesignrv.com/showroom/2026/reflection"
  },
  {
    name: "Momentum",
    type: "Fifth Wheel Toy Hauler",
    description: "Ultimate toy hauler combining luxury living space with a spacious garage for your gear.",
    imageUrl: "https://assets-cdn.interactcp.com/campersinn/unit_photo/imgh_800x600-m0130202514465084/unit_photo_202501300246508413088497.jpg",
    learnMoreUrl: "https://www.granddesignrv.com/showroom/2026/momentum"
  },
  {
    name: "Transcend Xplor",
    type: "Travel Trailer",
    description: "Lightweight travel trailer perfect for adventure with innovative features and modern design.",
    imageUrl: "https://assets-cdn.interactcp.com/campersinn/unit_photo/imgh_800x600-m0729202516133732/unit_photo_202507290413373222725171.jpg",
    learnMoreUrl: "https://www.granddesignrv.com/showroom/2026/transcend-xplor"
  },
  {
    name: "Imagine",
    type: "Travel Trailer",
    description: "Family-friendly travel trailer with thoughtful layouts and quality construction.",
    imageUrl: "https://assets-cdn.interactcp.com/campersinn/unit_photo/imgh_800x600-m0703202518013381/unit_photo_202507030601338172449441.jpg",
    learnMoreUrl: "https://www.granddesignrv.com/showroom/2026/imagine"
  },
  {
    name: "Imagine XLS",
    type: "Lightweight Travel Trailer",
    description: "Extra-lightweight travel trailer combining efficiency with Grand Design quality.",
    imageUrl: "https://assets-cdn.interactcp.com/campersinn/unit_photo/imgh_800x600-m0923202521390369/unit_photo_202509230939036914955446.jpg",
    learnMoreUrl: "https://www.granddesignrv.com/showroom/2026/imagine-xls"
  }
];

export default function ManufacturerPage() {
  const [match, params] = useRoute("/manufacturers/:slug");
  const slug = params?.slug;
  const { vertical } = useVertical();
  const { toast } = useToast();
  const [processedImages, setProcessedImages] = useState<{ name: string; base64Image: string }[]>([]);

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  const { data: manufacturer, isLoading: manufacturerLoading } = useQuery<Manufacturer>({
    queryKey: ["/api/manufacturers/slug", slug],
    enabled: !!slug,
  });

  const { data: inventoryModels, isLoading: inventoryLoading } = useQuery<{ models: { name: string; imageUrl: string }[] }>({
    queryKey: ["/api/manufacturers", slug, "model-images"],
    enabled: !!slug,
  });

  const processImagesMutation = useMutation({
    mutationFn: async (imageUrls: { name: string; url: string }[]) => {
      const response = await apiRequest("POST", "/api/manufacturers/process-images", imageUrls);
      const data = await response.json() as { success: boolean; images: { name: string; base64Image: string }[] };
      return data;
    },
    onSuccess: (data) => {
      if (data.success && data.images) {
        setProcessedImages(data.images);
        toast({
          title: "Success!",
          description: `Processed ${data.images.length} images successfully.`,
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to process images. Please check your API key and try again.",
        variant: "destructive",
      });
      console.error("Error processing images:", error);
    },
  });

  // Use inventory images if available, otherwise fall back to hardcoded models
  const models = slug === "grand-design-rv" 
    ? (inventoryModels?.models && inventoryModels.models.length > 0
        ? inventoryModels.models.map((invModel, idx) => {
            const hardcodedModel = GRAND_DESIGN_2026_MODELS.find(m => m.name === invModel.name) || GRAND_DESIGN_2026_MODELS[idx];
            return {
              ...hardcodedModel,
              imageUrl: invModel.imageUrl,
            };
          })
        : GRAND_DESIGN_2026_MODELS)
    : [];

  if (!match) {
    return null;
  }

  if (manufacturerLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!manufacturer) {
    return (
      <div className="container mx-auto px-4 py-6 text-center">
        <h1 className="text-3xl font-bold mb-4">Manufacturer Not Found</h1>
        <p className="text-muted-foreground mb-8">
          The manufacturer you're looking for doesn't exist or has been removed.
        </p>
        <Link href="/rv/search">
          <Button>Browse All Vehicles</Button>
        </Link>
      </div>
    );
  }

  return (
    <>
      {manufacturer.id && (
        <ManufacturerStructuredData
          manufacturer={{
            id: manufacturer.id.toString(),
            name: manufacturer.name,
            slug: manufacturer.slug,
            description: manufacturer.description,
            logoUrl: manufacturer.logoUrl,
            website: manufacturer.websiteUrl,
          }}
          url={typeof window !== 'undefined' ? window.location.href : ''}
          vertical={vertical || 'rv'}
        />
      )}
      <HeroAdSection>
        <AdZone 
          zoneKey="manufacturer-top-banner" 
          className="flex justify-center"
          placeholder="Loading ad..."
        />
      </HeroAdSection>

      <div className="bg-white dark:bg-background">
        {/* Hero Section */}
        <div className="container mx-auto px-4 py-12 md:py-20 max-w-7xl">
          <div className="flex flex-col gap-8 items-start">
            {/* Company Info */}
            <div className="w-full">
              <div className="flex items-center gap-3 mb-4">
                <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold uppercase tracking-wide" data-testid="text-manufacturer-name">
                  {manufacturer.name}
                </h1>
                {manufacturer.featured && (
                  <Badge variant="default" className="text-sm" data-testid="badge-featured">
                    Featured
                  </Badge>
                )}
              </div>

                <div className="flex flex-wrap gap-4 mb-6 text-sm text-muted-foreground">
                  {manufacturer.headquarters && (
                    <div className="flex items-center gap-2" data-testid="text-headquarters">
                      <MapPin className="w-4 h-4" />
                      <span>{manufacturer.headquarters}</span>
                    </div>
                  )}
                  {manufacturer.foundedYear && (
                    <div className="flex items-center gap-2" data-testid="text-founded-year">
                      <Calendar className="w-4 h-4" />
                      <span>Founded {manufacturer.foundedYear}</span>
                    </div>
                  )}
                  {manufacturer.parentCompany && (
                    <div className="flex items-center gap-2" data-testid="text-parent-company">
                      <Building2 className="w-4 h-4" />
                      <span>Part of {manufacturer.parentCompany}</span>
                    </div>
                  )}
                </div>

                {manufacturer.specialties && manufacturer.specialties.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-6">
                    <Tag className="w-4 h-4 text-muted-foreground" />
                    {manufacturer.specialties.map((specialty, idx) => (
                      <Badge key={idx} variant="secondary" data-testid={`badge-specialty-${idx}`}>
                        {specialty}
                      </Badge>
                    ))}
                  </div>
                )}

              {manufacturer.websiteUrl && (
                <div className="mb-6">
                  <a
                    href={manufacturer.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="link-manufacturer-website"
                  >
                    <Button variant="outline" className="gap-2">
                      <ExternalLink className="w-4 h-4" />
                      Visit Official Website
                    </Button>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* About Section */}
        {manufacturer.description && (
          <div className="container mx-auto px-4 py-12 max-w-7xl">
            <Card>
              <CardContent className="p-6">
                <h2 className="text-2xl font-bold mb-4">About {manufacturer.name}</h2>
                <div 
                  className="prose max-w-none text-muted-foreground"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(manufacturer.description) }}
                  data-testid="text-manufacturer-description"
                />
              </CardContent>
            </Card>
          </div>
        )}

        {/* AI-Generated Content Sections */}
        {manufacturer.aiContentApproved && manufacturer.useAiContent && manufacturer.aiGeneratedOverview && (
          <div className="container mx-auto px-4 py-12 max-w-7xl space-y-8">
            {/* Company Overview */}
            <Card>
              <CardContent className="p-6">
                <h2 className="text-2xl font-bold mb-4" data-testid="heading-ai-overview">
                  Company Overview
                </h2>
                <div className="prose max-w-none">
                  <p className="text-muted-foreground whitespace-pre-wrap" data-testid="text-ai-overview">
                    {manufacturer.aiGeneratedOverview}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Brand History */}
            {manufacturer.aiGeneratedHistory && (
              <Card>
                <CardContent className="p-6">
                  <h2 className="text-2xl font-bold mb-4" data-testid="heading-ai-history">
                    Brand History
                  </h2>
                  <div className="prose max-w-none">
                    <p className="text-muted-foreground whitespace-pre-wrap" data-testid="text-ai-history">
                      {manufacturer.aiGeneratedHistory}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Key Features */}
            {manufacturer.aiGeneratedKeyFeatures && manufacturer.aiGeneratedKeyFeatures.length > 0 && (
              <Card>
                <CardContent className="p-6">
                  <h2 className="text-2xl font-bold mb-4" data-testid="heading-ai-features">
                    Key Features & Innovations
                  </h2>
                  <ul className="space-y-3">
                    {manufacturer.aiGeneratedKeyFeatures.map((feature, index) => (
                      <li 
                        key={index}
                        className="flex items-start gap-3"
                        data-testid={`text-ai-feature-${index}`}
                      >
                        <span className="text-primary mt-1">•</span>
                        <span className="text-muted-foreground flex-1">{feature}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {/* Target Customer */}
            {manufacturer.aiGeneratedTargetCustomer && (
              <Card>
                <CardContent className="p-6">
                  <h2 className="text-2xl font-bold mb-4" data-testid="heading-ai-target-customer">
                    Who Are {manufacturer.name} RVs For?
                  </h2>
                  <div className="prose max-w-none">
                    <p className="text-muted-foreground whitespace-pre-wrap" data-testid="text-ai-target-customer">
                      {manufacturer.aiGeneratedTargetCustomer}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* AI-Generated Model Lineup */}
        {manufacturer.aiContentApproved && manufacturer.useAiContent && manufacturer.aiGeneratedModelLineup && (() => {
          try {
            const lineup = JSON.parse(manufacturer.aiGeneratedModelLineup);
            if (Array.isArray(lineup) && lineup.length > 0) {
              return (
                <div className="container mx-auto px-4 py-12 max-w-7xl">
                  <div className="mb-8">
                    <h2 className="text-3xl font-bold mb-2" data-testid="heading-ai-model-lineup">
                      Popular {manufacturer.name} Models
                    </h2>
                    <p className="text-muted-foreground" data-testid="text-ai-model-count">
                      {lineup.length} models from our inventory with AI-curated images
                    </p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {lineup.map((model: any, idx: number) => (
                      <Card key={idx} className="overflow-hidden hover-elevate" data-testid={`card-ai-model-${idx}`}>
                        <div className="relative aspect-video overflow-hidden bg-[#E5E5E5] dark:bg-gray-800">
                          <img
                            src={model.processedImageUrl || model.imageUrl}
                            alt={model.modelName}
                            className="w-full h-full object-contain object-center"
                            data-testid={`img-ai-model-${idx}`}
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              // Fallback to original if processed image fails
                              if (target.src !== model.imageUrl) {
                                target.src = model.imageUrl;
                              } else {
                                target.src = "/placeholder-rv.jpg";
                              }
                            }}
                          />
                        </div>
                        <CardContent className="p-6">
                          <div className="mb-3">
                            <h3 className="text-xl font-bold mb-1" data-testid={`text-ai-model-name-${idx}`}>
                              {model.year && `${model.year} `}{model.modelName}
                            </h3>
                            <p className="text-sm text-muted-foreground" data-testid={`text-ai-model-type-${idx}`}>
                              {model.rvType}
                            </p>
                          </div>
                          <div className="space-y-2 text-sm text-muted-foreground mb-4">
                            <div className="flex items-center justify-between">
                              <span>Available:</span>
                              <a 
                                href={`/search?model=${encodeURIComponent(model.modelName)}&year=${model.year || ''}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-medium hover:text-primary underline decoration-dotted underline-offset-2"
                                data-testid={`link-ai-model-count-${idx}`}
                              >
                                {model.vehicleCount} {model.vehicleCount === 1 ? 'vehicle' : 'vehicles'}
                              </a>
                            </div>
                            {model.priceRange && model.priceRange.min > 0 && model.priceRange.max > 0 && (
                              <div className="flex items-center justify-between">
                                <span>Price Range:</span>
                                <span className="font-medium" data-testid={`text-ai-model-price-${idx}`}>
                                  ${model.priceRange.min.toLocaleString()} - ${model.priceRange.max.toLocaleString()}
                                </span>
                              </div>
                            )}
                          </div>
                          <Link href={`/search?model=${encodeURIComponent(model.modelName)}`}>
                            <Button variant="outline" className="w-full" data-testid={`button-view-inventory-${idx}`}>
                              View Inventory
                            </Button>
                          </Link>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              );
            }
          } catch (e) {
            console.error("Error parsing AI-generated model lineup:", e);
          }
          return null;
        })()}

        {/* 2026 Models Section */}
        {models.length > 0 && (
          <div className="container mx-auto px-4 py-12 max-w-7xl">
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-3xl font-bold mb-2" data-testid="heading-models">
                  2026 {manufacturer.name} Models
                </h2>
                <p className="text-muted-foreground" data-testid="text-model-count">
                  {models.length} {models.length === 1 ? 'model' : 'models'} available
                </p>
              </div>
              <Button
                onClick={() => {
                  const imageUrls = models.map(m => ({ name: m.name, url: m.imageUrl }));
                  processImagesMutation.mutate(imageUrls);
                }}
                disabled={processImagesMutation.isPending}
                variant="outline"
                className="gap-2"
                data-testid="button-process-images"
              >
                {processImagesMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Wand2 className="w-4 h-4" />
                    Remove Backgrounds
                  </>
                )}
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {models.map((model, index) => {
                const processedImage = processedImages.find(img => img.name === model.name);
                const imageUrl = processedImage?.base64Image || model.imageUrl;
                const backgroundImage = SCENIC_BACKGROUNDS[index % SCENIC_BACKGROUNDS.length];
                
                return (
                <Card key={index} className="overflow-hidden hover-elevate" data-testid={`card-model-${index}`}>
                  <div className="relative aspect-video overflow-hidden bg-gradient-to-br from-gray-100 via-gray-200 to-gray-300 dark:from-gray-800 dark:via-gray-850 dark:to-gray-900">
                    <img
                      src={imageUrl}
                      alt={`${model.name} ${model.type}`}
                      className="w-full h-full object-contain object-center relative z-10"
                      data-testid={`img-model-${index}`}
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.src = "/placeholder-rv.jpg";
                      }}
                    />
                    <div className="absolute top-3 right-3">
                      <Badge variant="secondary">
                        2026
                      </Badge>
                    </div>
                  </div>
                  <CardContent className="p-6">
                    <div className="mb-3">
                      <h3 className="text-xl font-bold mb-1" data-testid={`text-model-name-${index}`}>
                        {model.name}
                      </h3>
                      <p className="text-sm text-muted-foreground" data-testid={`text-model-type-${index}`}>
                        {model.type}
                      </p>
                    </div>
                    <p className="text-sm text-muted-foreground mb-4" data-testid={`text-model-description-${index}`}>
                      {model.description}
                    </p>
                    <a
                      href={model.learnMoreUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`link-learn-more-${index}`}
                    >
                      <Button variant="outline" className="w-full gap-2">
                        <ExternalLink className="w-4 h-4" />
                        Learn More
                      </Button>
                    </a>
                  </CardContent>
                </Card>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}
