import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRoute, Link, useLocation } from "wouter";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { 
  Loader2, ChevronLeft, ChevronRight, Check, X, Star, Truck, Calendar, 
  DollarSign, ArrowRight, Image as ImageIcon, ExternalLink, Play,
  Wrench, TrendingUp, Users, Lightbulb, AlertTriangle, History, Target, LayoutGrid
} from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import { getBestFrontExteriorImage } from "@/lib/image-utils";
import Footer from "@/components/Footer";

interface VideoGalleryItem {
  url: string;
  title: string;
  source: string;
}

interface AlternativeModel {
  make: string;
  model: string;
  reason: string;
}

interface ForumLink {
  name: string;
  url: string;
}

interface ModelReviewData {
  id: string;
  vertical: string;
  year: number;
  makeSlug: string;
  modelSlug: string;
  makeName: string;
  modelName: string;
  status: string;
  overview: string | null;
  keyHighlights: string[] | null;
  pros: string[] | null;
  cons: string[] | null;
  faq: { question: string; answer: string }[] | null;
  buyingTips: string[] | null;
  targetAudience: string | null;
  competitorComparison: string | null;
  valueAssessment: string | null;
  commonIssues: string | null;
  manufacturerLogoUrl: string | null;
  maintenanceNotes: string | null;
  resaleInsights: string | null;
  lifestyleFit: string | null;
  modelHistory: string | null;
  bestUseCases: string[] | null;
  expertTips: string[] | null;
  alternatives: AlternativeModel[] | null;
  inventoryCount: number | null;
  priceRangeMin: string | null;
  priceRangeMax: string | null;
  heroImageUrl: string | null;
  galleryImages: string[] | null;
  featuredVideoUrl: string | null;
  videoGallery: VideoGalleryItem[] | null;
  manufacturerUrl: string | null;
  ownerForumLinks: ForumLink[] | null;
  metaTitle: string | null;
  metaDescription: string | null;
  generatedAt: string | null;
  publishedAt: string | null;
}

interface InventoryVehicle {
  id: string;
  year: number | null;
  make: string | null;
  model: string | null;
  advertisedPrice: string | null;
  condition: string | null;
  mileage: number | null;
  imageUrls: string[] | null;
  location: string | null;
  dealerName: string | null;
  type: string | null;
  floorplan: string | null;
  length: string | null;
  sleeps: number | null;
  weight: number | null;
  fuelType: string | null;
  engine: string | null;
  horsepower: number | null;
  transmission: string | null;
  driveTrain: string | null;
  exteriorColor: string | null;
  interiorColor: string | null;
}

interface FloorplanData {
  id: string;
  standardName: string;
  displayName: string;
  searchSlug: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  inventoryCount: number;
}

const verticalLabels: Record<string, string> = {
  rv: "RVs",
  boat: "Boats", 
  cycle: "Motorcycles",
  atv: "ATVs",
  auto: "Automobiles",
  snowmobile: "Snowmobiles",
};

function extractYouTubeId(url: string): string | null {
  const match = url.match(/(?:youtube\.com\/(?:embed\/|watch\?v=)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

export default function ModelPage() {
  const [, params] = useRoute("/:vertical/models/:make/:model");
  const [, navigate] = useLocation();
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [isOverviewExpanded, setIsOverviewExpanded] = useState(false);
  
  const vertical = params?.vertical || "";
  const makeSlug = params?.make || "";
  const modelSlug = params?.model || "";

  const { data: reviewData, isLoading: reviewLoading, error: reviewError } = useQuery<ModelReviewData>({
    queryKey: ["/api/model-reviews", vertical, makeSlug, modelSlug],
    queryFn: async () => {
      const res = await fetch(`/api/model-reviews/${vertical}/${makeSlug}/${modelSlug}`);
      if (!res.ok) {
        if (res.status === 404) throw new Error("Model page not found");
        throw new Error("Failed to load model page");
      }
      return res.json();
    },
    enabled: !!vertical && !!makeSlug && !!modelSlug,
  });

  const { data: inventoryData, isLoading: inventoryLoading } = useQuery<{
    vehicles: InventoryVehicle[];
    total: number;
  }>({
    queryKey: ["/api/model-reviews/inventory", vertical, makeSlug, modelSlug],
    queryFn: async () => {
      const res = await fetch(`/api/model-reviews/${vertical}/${makeSlug}/${modelSlug}/inventory?limit=12`);
      if (!res.ok) return { vehicles: [], total: 0 };
      return res.json();
    },
    enabled: !!vertical && !!makeSlug && !!modelSlug,
  });

  const { data: floorplansData } = useQuery<{
    floorplans: FloorplanData[];
  }>({
    queryKey: ["/api/floorplans/by-name", vertical, reviewData?.makeName, reviewData?.modelName],
    queryFn: async () => {
      if (!reviewData?.makeName || !reviewData?.modelName) return { floorplans: [] };
      const res = await fetch(`/api/floorplans/by-name/${vertical}/${encodeURIComponent(reviewData.makeName)}/${encodeURIComponent(reviewData.modelName)}`);
      if (!res.ok) return { floorplans: [] };
      return res.json();
    },
    enabled: !!vertical && !!reviewData?.makeName && !!reviewData?.modelName,
  });

  if (reviewLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (reviewError || !reviewData) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-4">
        <h1 className="text-2xl font-bold">Model Page Not Found</h1>
        <p className="text-muted-foreground text-center max-w-md">
          The model page you're looking for doesn't exist or hasn't been published yet.
        </p>
        <Button onClick={() => navigate(`/${vertical}/search`)} variant="outline">
          <ChevronLeft className="w-4 h-4 mr-2" />
          Browse {verticalLabels[vertical] || "Vehicles"}
        </Button>
      </div>
    );
  }

  const vehicles = inventoryData?.vehicles || [];
  const totalInventory = inventoryData?.total || 0;
  
  const allImages = [
    ...(reviewData.heroImageUrl ? [reviewData.heroImageUrl] : []),
    ...(reviewData.galleryImages || []),
  ];
  
  const hasInventory = vehicles.length > 0;
  const hasPriceRange = reviewData.priceRangeMin && reviewData.priceRangeMax;
  const hasVideos = reviewData.videoGallery && reviewData.videoGallery.length > 0;
  const floorplans = floorplansData?.floorplans || [];
  const hasFloorplans = floorplans.length > 0;
  const fullTitle = `${reviewData.year} ${reviewData.makeName} ${reviewData.modelName}`;

  const pageTitle = reviewData.metaTitle || `${fullTitle} Review | ${verticalLabels[reviewData.vertical] || "Vehicles"}`;
  const pageDescription = reviewData.metaDescription || `Learn about the ${fullTitle}. Read our comprehensive review with pros, cons, pricing, and browse available inventory.`;

  return (
    <>
      <SEOHead
        title={pageTitle}
        description={pageDescription}
        ogType="article"
        ogImage={reviewData.heroImageUrl || undefined}
        keywords={[reviewData.makeName, reviewData.modelName, reviewData.vertical, "review", "pricing", "inventory", reviewData.year.toString()]}
      />
      
      <main className="min-h-screen bg-background">
        <div className="relative bg-gradient-to-b from-muted/50 to-background">
          <div className="container mx-auto px-4 py-12 md:py-20">
            <nav className="flex items-center gap-2 text-sm text-muted-foreground mb-4 md:mb-6 overflow-x-auto whitespace-nowrap" data-testid="breadcrumb">
              <Link href="/" className="hover:text-foreground flex-shrink-0">Home</Link>
              <ChevronRight className="w-4 h-4 flex-shrink-0" />
              <Link href={`/${vertical}/search`} className="hover:text-foreground flex-shrink-0">
                {verticalLabels[vertical] || "Vehicles"}
              </Link>
              <ChevronRight className="w-4 h-4 flex-shrink-0" />
              <Link href={`/${vertical}/search?make=${reviewData.makeName}`} className="hover:text-foreground flex-shrink-0">
                {reviewData.makeName}
              </Link>
              <ChevronRight className="w-4 h-4 flex-shrink-0" />
              <span className="text-foreground flex-shrink-0">{reviewData.year} {reviewData.modelName}</span>
            </nav>
            
            <div className="grid lg:grid-cols-2 gap-6 md:gap-8">
              <div className="space-y-4">
                {allImages.length > 0 ? (
                  <>
                    <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-muted">
                      <img
                        src={allImages[selectedImageIndex]}
                        alt={fullTitle}
                        className="w-full h-full object-cover"
                        data-testid="hero-image"
                      />
                      {allImages.length > 1 && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="absolute left-2 top-1/2 -translate-y-1/2 bg-background/80 hover:bg-background"
                            onClick={() => setSelectedImageIndex((i) => (i - 1 + allImages.length) % allImages.length)}
                            data-testid="button-prev-image"
                          >
                            <ChevronLeft className="w-5 h-5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="absolute right-2 top-1/2 -translate-y-1/2 bg-background/80 hover:bg-background"
                            onClick={() => setSelectedImageIndex((i) => (i + 1) % allImages.length)}
                            data-testid="button-next-image"
                          >
                            <ChevronRight className="w-5 h-5" />
                          </Button>
                          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5">
                            {allImages.map((_, i) => (
                              <button
                                key={i}
                                onClick={() => setSelectedImageIndex(i)}
                                className={cn(
                                  "w-2 h-2 rounded-full transition-colors",
                                  i === selectedImageIndex ? "bg-primary" : "bg-background/60"
                                )}
                                data-testid={`image-dot-${i}`}
                              />
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                    {allImages.length > 1 && (
                      <div className="flex gap-2 overflow-x-auto pb-2">
                        {allImages.slice(0, 6).map((url, i) => (
                          <button
                            key={i}
                            onClick={() => setSelectedImageIndex(i)}
                            className={cn(
                              "flex-shrink-0 w-16 md:w-20 h-12 md:h-16 rounded-md overflow-hidden border-2 transition-colors",
                              i === selectedImageIndex ? "border-primary" : "border-transparent"
                            )}
                            data-testid={`thumbnail-${i}`}
                          >
                            <img src={url} alt="" className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="aspect-[4/3] rounded-lg bg-muted flex items-center justify-center">
                    <ImageIcon className="w-16 h-16 text-muted-foreground/50" />
                  </div>
                )}
              </div>
              
              <div className="space-y-4 md:space-y-6">
                <div>
                  <div className="flex flex-wrap items-center gap-3 mb-2">
                    {reviewData.manufacturerLogoUrl && (
                      <div className="h-8 md:h-10 bg-white rounded px-2 py-1 flex items-center">
                        <img 
                          src={reviewData.manufacturerLogoUrl} 
                          alt={`${reviewData.makeName} logo`}
                          className="h-full w-auto object-contain max-w-[100px] md:max-w-[120px]"
                          data-testid="manufacturer-logo"
                        />
                      </div>
                    )}
                    <Badge variant="secondary" className="text-sm">
                      <Calendar className="w-3 h-3 mr-1" />
                      {reviewData.year}
                    </Badge>
                    {!reviewData.manufacturerLogoUrl && (
                      <span className="text-sm text-muted-foreground">{reviewData.makeName}</span>
                    )}
                  </div>
                  <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold" data-testid="model-title">
                    {fullTitle}
                  </h1>
                </div>
                
                <div className="flex flex-wrap gap-2 md:gap-3">
                  {hasPriceRange && (
                    <Badge variant="outline" className="text-sm md:text-base px-3 md:px-4 py-1 md:py-1.5">
                      <DollarSign className="w-3 md:w-4 h-3 md:h-4 mr-1" />
                      {formatCurrency(Number(reviewData.priceRangeMin))} - {formatCurrency(Number(reviewData.priceRangeMax))}
                    </Badge>
                  )}
                  {reviewData.inventoryCount !== null && reviewData.inventoryCount > 0 && (
                    <Badge variant="outline" className="text-sm md:text-base px-3 md:px-4 py-1 md:py-1.5">
                      <Truck className="w-3 md:w-4 h-3 md:h-4 mr-1" />
                      {reviewData.inventoryCount} Available
                    </Badge>
                  )}
                </div>
                
                {reviewData.overview && (
                  <div>
                    <p className="text-sm md:text-base text-muted-foreground leading-relaxed" data-testid="overview">
                      {isOverviewExpanded || reviewData.overview.length <= 300
                        ? reviewData.overview
                        : `${reviewData.overview.slice(0, 300)}...`}
                    </p>
                    {reviewData.overview.length > 300 && (
                      <Button
                        variant="ghost"
                        className="p-0 h-auto mt-2 text-primary hover:text-primary/80"
                        onClick={() => setIsOverviewExpanded(!isOverviewExpanded)}
                        data-testid="button-toggle-overview"
                      >
                        {isOverviewExpanded ? "Read Less" : "Read More"}
                      </Button>
                    )}
                  </div>
                )}
                
                {reviewData.keyHighlights && reviewData.keyHighlights.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="font-semibold text-sm md:text-base">Key Highlights</h3>
                    <ul className="grid gap-1.5 md:gap-2">
                      {reviewData.keyHighlights.slice(0, 5).map((highlight, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs md:text-sm">
                          <Star className="w-3 md:w-4 h-3 md:h-4 text-yellow-500 mt-0.5 flex-shrink-0" />
                          <span>{highlight}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                
                <div className="flex flex-col sm:flex-row gap-3">
                  {hasInventory && (
                    <Button asChild size="lg" className="w-full sm:w-auto">
                      <a href="#inventory">
                        Shop {totalInventory} Listings
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </a>
                    </Button>
                  )}
                  {reviewData.manufacturerUrl && (
                    <Button asChild variant="outline" size="lg" className="w-full sm:w-auto">
                      <a href={reviewData.manufacturerUrl} target="_blank" rel="noopener noreferrer">
                        Official Site
                        <ExternalLink className="w-4 h-4 ml-2" />
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="container mx-auto px-4 py-6">
          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="w-full flex overflow-x-auto justify-start md:justify-center mb-6 md:mb-8">
              <TabsTrigger value="overview" className="flex-shrink-0">Overview</TabsTrigger>
              <TabsTrigger value="details" className="flex-shrink-0">Details</TabsTrigger>
              {hasVideos && <TabsTrigger value="videos" className="flex-shrink-0">Videos</TabsTrigger>}
              <TabsTrigger value="faq" className="flex-shrink-0">FAQ</TabsTrigger>
            </TabsList>
            
            <TabsContent value="overview" className="space-y-8 md:space-y-12">
              <div className="grid lg:grid-cols-3 gap-6 md:gap-8">
                <div className="lg:col-span-2 space-y-6 md:space-y-8">
                  {hasFloorplans && (
                    <section>
                      <h2 className="text-xl md:text-2xl font-bold mb-3 flex items-center gap-2">
                        <LayoutGrid className="w-5 h-5 text-primary" />
                        Available Floorplans
                        <Badge variant="secondary" className="text-xs ml-2">
                          {floorplans.length}
                        </Badge>
                      </h2>
                      <div className="flex flex-wrap gap-2">
                        {floorplans.map((fp) => (
                          <Badge
                            key={fp.id}
                            variant="outline"
                            className="hover-elevate cursor-pointer px-3 py-1.5 text-sm font-medium"
                            onClick={() => navigate(`/${vertical}/search?make=${encodeURIComponent(reviewData.makeName)}&model=${encodeURIComponent(reviewData.modelName)}&floorplan=${encodeURIComponent(fp.standardName)}`)}
                            data-testid={`badge-floorplan-${fp.id}`}
                          >
                            {fp.displayName.toUpperCase()}
                            {fp.inventoryCount > 0 && (
                              <span className="ml-1.5 text-xs text-muted-foreground">({fp.inventoryCount})</span>
                            )}
                          </Badge>
                        ))}
                      </div>
                    </section>
                  )}
                  
                  {(reviewData.pros?.length || reviewData.cons?.length) && (
                    <section>
                      <h2 className="text-xl md:text-2xl font-bold mb-4 md:mb-6">Pros & Cons</h2>
                      <div className="grid sm:grid-cols-2 gap-4 md:gap-6">
                        {reviewData.pros && reviewData.pros.length > 0 && (
                          <Card>
                            <CardHeader className="pb-3">
                              <CardTitle className="text-base md:text-lg text-green-600 dark:text-green-500 flex items-center gap-2">
                                <Check className="w-4 md:w-5 h-4 md:h-5" />
                                Pros
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <ul className="space-y-2">
                                {reviewData.pros.map((pro, i) => (
                                  <li key={i} className="flex items-start gap-2 text-xs md:text-sm">
                                    <Check className="w-3 md:w-4 h-3 md:h-4 text-green-600 dark:text-green-500 mt-0.5 flex-shrink-0" />
                                    <span>{pro}</span>
                                  </li>
                                ))}
                              </ul>
                            </CardContent>
                          </Card>
                        )}
                        {reviewData.cons && reviewData.cons.length > 0 && (
                          <Card>
                            <CardHeader className="pb-3">
                              <CardTitle className="text-base md:text-lg text-red-600 dark:text-red-500 flex items-center gap-2">
                                <X className="w-4 md:w-5 h-4 md:h-5" />
                                Cons
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <ul className="space-y-2">
                                {reviewData.cons.map((con, i) => (
                                  <li key={i} className="flex items-start gap-2 text-xs md:text-sm">
                                    <X className="w-3 md:w-4 h-3 md:h-4 text-red-600 dark:text-red-500 mt-0.5 flex-shrink-0" />
                                    <span>{con}</span>
                                  </li>
                                ))}
                              </ul>
                            </CardContent>
                          </Card>
                        )}
                      </div>
                    </section>
                  )}
                  
                  {reviewData.targetAudience && (
                    <section>
                      <h2 className="text-xl md:text-2xl font-bold mb-4 flex items-center gap-2">
                        <Users className="w-5 h-5 text-primary" />
                        Who Is This For?
                      </h2>
                      <Card>
                        <CardContent className="pt-6">
                          <p className="text-sm md:text-base text-muted-foreground">{reviewData.targetAudience}</p>
                        </CardContent>
                      </Card>
                    </section>
                  )}
                  
                  {reviewData.bestUseCases && reviewData.bestUseCases.length > 0 && (
                    <section>
                      <h2 className="text-xl md:text-2xl font-bold mb-4 flex items-center gap-2">
                        <Target className="w-5 h-5 text-primary" />
                        Best Use Cases
                      </h2>
                      <div className="grid sm:grid-cols-2 gap-3">
                        {reviewData.bestUseCases.map((useCase, i) => (
                          <Card key={i} className="p-4">
                            <div className="flex items-start gap-3">
                              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                                <Check className="w-4 h-4 text-primary" />
                              </div>
                              <span className="text-sm">{useCase}</span>
                            </div>
                          </Card>
                        ))}
                      </div>
                    </section>
                  )}
                  
                  {reviewData.valueAssessment && (
                    <section>
                      <h2 className="text-xl md:text-2xl font-bold mb-4 flex items-center gap-2">
                        <DollarSign className="w-5 h-5 text-primary" />
                        Value Assessment
                      </h2>
                      <Card>
                        <CardContent className="pt-6">
                          <p className="text-sm md:text-base text-muted-foreground whitespace-pre-wrap">{reviewData.valueAssessment}</p>
                        </CardContent>
                      </Card>
                    </section>
                  )}
                </div>
                
                <div className="space-y-4 md:space-y-6">
                  <Card className="sticky top-4">
                    <CardHeader>
                      <CardTitle className="text-base md:text-lg">Quick Stats</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 md:space-y-4">
                      <div className="flex justify-between items-center">
                        <span className="text-xs md:text-sm text-muted-foreground">Model Year</span>
                        <span className="font-medium text-sm md:text-base">{reviewData.year}</span>
                      </div>
                      {hasPriceRange && (
                        <div className="flex justify-between items-center">
                          <span className="text-xs md:text-sm text-muted-foreground">Price Range</span>
                          <span className="font-medium text-sm md:text-base">
                            {formatCurrency(Number(reviewData.priceRangeMin))} - {formatCurrency(Number(reviewData.priceRangeMax))}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between items-center">
                        <span className="text-xs md:text-sm text-muted-foreground">Available</span>
                        <span className="font-medium text-sm md:text-base">{totalInventory} listings</span>
                      </div>
                      <Separator />
                      <Button asChild className="w-full">
                        <Link href={`/${vertical}/search?make=${encodeURIComponent(reviewData.makeName)}&model=${encodeURIComponent(reviewData.modelName)}&yearMin=${reviewData.year}&yearMax=${reviewData.year}`}>
                          View All Listings
                          <ArrowRight className="w-4 h-4 ml-2" />
                        </Link>
                      </Button>
                    </CardContent>
                  </Card>
                  
                  {reviewData.ownerForumLinks && reviewData.ownerForumLinks.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base md:text-lg">Community Resources</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        {reviewData.ownerForumLinks.map((link, i) => (
                          <a
                            key={i}
                            href={link.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 p-2 rounded-lg hover:bg-muted transition-colors text-xs md:text-sm"
                            data-testid={`forum-link-${i}`}
                          >
                            <ExternalLink className="w-4 h-4 text-muted-foreground" />
                            <span>{link.name}</span>
                          </a>
                        ))}
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>
            </TabsContent>
            
            <TabsContent value="details" className="space-y-8 md:space-y-12">
              {vehicles.length > 0 && (
                <section>
                  <h2 className="text-xl md:text-2xl font-bold mb-4">Specifications</h2>
                  <Card>
                    <CardContent className="p-0">
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <tbody className="divide-y divide-border">
                            {vehicles[0].year && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Year</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm">{vehicles[0].year}</td>
                              </tr>
                            )}
                            {vehicles[0].make && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Make</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm">{vehicles[0].make}</td>
                              </tr>
                            )}
                            {vehicles[0].model && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Model</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm">{vehicles[0].model}</td>
                              </tr>
                            )}
                            {vehicles[0].condition && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Condition</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm capitalize">{vehicles[0].condition}</td>
                              </tr>
                            )}
                            {vehicles[0].type && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Type</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm">{vehicles[0].type}</td>
                              </tr>
                            )}
                            {vehicles[0].floorplan && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Floorplan</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm">{vehicles[0].floorplan}</td>
                              </tr>
                            )}
                            {vehicles[0].length && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Length</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm">{vehicles[0].length} ft</td>
                              </tr>
                            )}
                            {vehicles[0].sleeps && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Sleeps</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm">{vehicles[0].sleeps}</td>
                              </tr>
                            )}
                            {vehicles[0].weight && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Weight</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm">{vehicles[0].weight.toLocaleString()} lbs</td>
                              </tr>
                            )}
                            {vehicles[0].fuelType && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Fuel Type</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm capitalize">{vehicles[0].fuelType}</td>
                              </tr>
                            )}
                            {vehicles[0].engine && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Engine</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm">{vehicles[0].engine}</td>
                              </tr>
                            )}
                            {vehicles[0].horsepower && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Horsepower</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm">{vehicles[0].horsepower} HP</td>
                              </tr>
                            )}
                            {vehicles[0].transmission && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Transmission</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm">{vehicles[0].transmission}</td>
                              </tr>
                            )}
                            {vehicles[0].driveTrain && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Drive Train</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm">{vehicles[0].driveTrain}</td>
                              </tr>
                            )}
                            {vehicles[0].exteriorColor && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Exterior Color</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm">{vehicles[0].exteriorColor}</td>
                              </tr>
                            )}
                            {vehicles[0].interiorColor && (
                              <tr className="hover:bg-muted/50">
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm font-medium text-muted-foreground w-1/3">Interior Color</td>
                                <td className="px-4 md:px-6 py-3 text-xs md:text-sm">{vehicles[0].interiorColor}</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                </section>
              )}
              
              <div className="grid md:grid-cols-2 gap-6 md:gap-8">
                {reviewData.buyingTips && reviewData.buyingTips.length > 0 && (
                  <section>
                    <h2 className="text-xl md:text-2xl font-bold mb-4 flex items-center gap-2">
                      <Lightbulb className="w-5 h-5 text-primary" />
                      Buying Tips
                    </h2>
                    <Card>
                      <CardContent className="pt-6">
                        <ul className="space-y-3">
                          {reviewData.buyingTips.map((tip, i) => (
                            <li key={i} className="flex items-start gap-3 text-xs md:text-sm">
                              <span className="flex items-center justify-center w-5 h-5 md:w-6 md:h-6 rounded-full bg-primary/10 text-primary text-xs font-medium flex-shrink-0">
                                {i + 1}
                              </span>
                              <span>{tip}</span>
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>
                  </section>
                )}
                
                {reviewData.commonIssues && (
                  <section>
                    <h2 className="text-xl md:text-2xl font-bold mb-4 flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-amber-500" />
                      Common Issues
                    </h2>
                    <Card>
                      <CardContent className="pt-6">
                        <p className="text-sm md:text-base text-muted-foreground whitespace-pre-wrap">{reviewData.commonIssues}</p>
                      </CardContent>
                    </Card>
                  </section>
                )}
                
                {reviewData.maintenanceNotes && (
                  <section>
                    <h2 className="text-xl md:text-2xl font-bold mb-4 flex items-center gap-2">
                      <Wrench className="w-5 h-5 text-primary" />
                      Maintenance Notes
                    </h2>
                    <Card>
                      <CardContent className="pt-6">
                        <p className="text-sm md:text-base text-muted-foreground whitespace-pre-wrap">{reviewData.maintenanceNotes}</p>
                      </CardContent>
                    </Card>
                  </section>
                )}
                
                {reviewData.resaleInsights && (
                  <section>
                    <h2 className="text-xl md:text-2xl font-bold mb-4 flex items-center gap-2">
                      <TrendingUp className="w-5 h-5 text-primary" />
                      Resale Insights
                    </h2>
                    <Card>
                      <CardContent className="pt-6">
                        <p className="text-sm md:text-base text-muted-foreground whitespace-pre-wrap">{reviewData.resaleInsights}</p>
                      </CardContent>
                    </Card>
                  </section>
                )}
              </div>
              
              {reviewData.competitorComparison && (
                <section>
                  <h2 className="text-xl md:text-2xl font-bold mb-4">How It Compares</h2>
                  <Card>
                    <CardContent className="pt-6">
                      <p className="text-sm md:text-base text-muted-foreground whitespace-pre-wrap">{reviewData.competitorComparison}</p>
                    </CardContent>
                  </Card>
                </section>
              )}
              
              {reviewData.alternatives && reviewData.alternatives.length > 0 && (
                <section>
                  <h2 className="text-xl md:text-2xl font-bold mb-4">Alternatives to Consider</h2>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {reviewData.alternatives.map((alt, i) => (
                      <Card key={i} className="p-4">
                        <h3 className="font-semibold text-sm md:text-base mb-2">{alt.make} {alt.model}</h3>
                        <p className="text-xs md:text-sm text-muted-foreground">{alt.reason}</p>
                      </Card>
                    ))}
                  </div>
                </section>
              )}
              
              {reviewData.expertTips && reviewData.expertTips.length > 0 && (
                <section>
                  <h2 className="text-xl md:text-2xl font-bold mb-4 flex items-center gap-2">
                    <Star className="w-5 h-5 text-yellow-500" />
                    Expert Tips
                  </h2>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {reviewData.expertTips.map((tip, i) => (
                      <Card key={i} className="p-4">
                        <div className="flex items-start gap-3">
                          <Lightbulb className="w-5 h-5 text-yellow-500 flex-shrink-0" />
                          <span className="text-sm">{tip}</span>
                        </div>
                      </Card>
                    ))}
                  </div>
                </section>
              )}
              
              {reviewData.modelHistory && (
                <section>
                  <h2 className="text-xl md:text-2xl font-bold mb-4 flex items-center gap-2">
                    <History className="w-5 h-5 text-primary" />
                    Model History
                  </h2>
                  <Card>
                    <CardContent className="pt-6">
                      <p className="text-sm md:text-base text-muted-foreground whitespace-pre-wrap">{reviewData.modelHistory}</p>
                    </CardContent>
                  </Card>
                </section>
              )}
            </TabsContent>
            
            {hasVideos && (
              <TabsContent value="videos" className="space-y-6">
                <h2 className="text-xl md:text-2xl font-bold">Video Reviews & Tours</h2>
                
                {reviewData.featuredVideoUrl && (
                  <div className="relative w-full aspect-video rounded-lg overflow-hidden bg-muted">
                    <iframe
                      src={reviewData.featuredVideoUrl.includes('embed') ? reviewData.featuredVideoUrl : `https://www.youtube.com/embed/${extractYouTubeId(reviewData.videoGallery![activeVideoIndex]?.url || '')}`}
                      title={reviewData.videoGallery![activeVideoIndex]?.title || 'Video'}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                )}
                
                {reviewData.videoGallery && reviewData.videoGallery.length > 1 && (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {reviewData.videoGallery.map((video, i) => {
                      const videoId = extractYouTubeId(video.url);
                      return (
                        <button
                          key={i}
                          onClick={() => setActiveVideoIndex(i)}
                          className={cn(
                            "relative rounded-lg overflow-hidden border-2 transition-colors text-left",
                            i === activeVideoIndex ? "border-primary" : "border-transparent hover:border-primary/50"
                          )}
                          data-testid={`video-thumbnail-${i}`}
                        >
                          <div className="aspect-video bg-muted relative">
                            {videoId && (
                              <img 
                                src={`https://img.youtube.com/vi/${videoId}/mqdefault.jpg`}
                                alt={video.title}
                                className="w-full h-full object-cover"
                              />
                            )}
                            <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                              <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-red-600 flex items-center justify-center">
                                <Play className="w-5 h-5 md:w-6 md:h-6 text-white fill-white ml-0.5" />
                              </div>
                            </div>
                          </div>
                          <div className="p-3">
                            <h4 className="font-medium text-sm line-clamp-2">{video.title}</h4>
                            <p className="text-xs text-muted-foreground mt-1">{video.source}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </TabsContent>
            )}
            
            <TabsContent value="faq" className="space-y-6">
              {reviewData.faq && reviewData.faq.length > 0 ? (
                <>
                  <h2 className="text-xl md:text-2xl font-bold">Frequently Asked Questions</h2>
                  <Accordion type="single" collapsible className="w-full">
                    {reviewData.faq.map((item, i) => (
                      <AccordionItem key={i} value={`faq-${i}`}>
                        <AccordionTrigger className="text-left text-sm md:text-base" data-testid={`faq-trigger-${i}`}>
                          {item.question}
                        </AccordionTrigger>
                        <AccordionContent className="text-muted-foreground text-sm md:text-base">
                          {item.answer}
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </>
              ) : (
                <p className="text-muted-foreground">No FAQ available for this model yet.</p>
              )}
            </TabsContent>
          </Tabs>
        </div>
        
        {hasInventory && (
          <section id="inventory" className="bg-muted/50 py-6">
            <div className="container mx-auto px-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 md:mb-8">
                <div>
                  <h2 className="text-xl md:text-2xl font-bold">Shop {reviewData.year} {reviewData.modelName} Listings</h2>
                  <p className="text-sm md:text-base text-muted-foreground">
                    {totalInventory} {reviewData.year} {reviewData.makeName} {reviewData.modelName} available
                  </p>
                </div>
                <Button asChild variant="outline">
                  <Link href={`/${vertical}/search?make=${encodeURIComponent(reviewData.makeName)}&model=${encodeURIComponent(reviewData.modelName)}&yearMin=${reviewData.year}&yearMax=${reviewData.year}`}>
                    View All
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Link>
                </Button>
              </div>
              
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {vehicles.slice(0, 8).map((vehicle) => (
                  <Link key={vehicle.id} href={`/${vertical}/vehicle/${vehicle.id}`}>
                    <Card className="overflow-hidden hover-elevate cursor-pointer h-full">
                      <div className="aspect-[4/3] relative bg-muted">
                        {vehicle.imageUrls && vehicle.imageUrls.length > 0 ? (
                          <img
                            src={getBestFrontExteriorImage(vehicle.imageUrls)}
                            alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <ImageIcon className="w-10 h-10 text-muted-foreground/50" />
                          </div>
                        )}
                        {vehicle.condition && (
                          <Badge 
                            variant={vehicle.condition.toLowerCase() === 'new' ? 'default' : 'secondary'}
                            className="absolute top-2 left-2 text-xs"
                          >
                            {vehicle.condition}
                          </Badge>
                        )}
                      </div>
                      <CardContent className="p-3 md:p-4">
                        <h3 className="font-semibold text-sm md:text-base line-clamp-1">
                          {vehicle.year} {vehicle.make} {vehicle.model}
                        </h3>
                        {vehicle.advertisedPrice && (
                          <p className="text-base md:text-lg font-bold text-primary mt-1">
                            {formatCurrency(Number(vehicle.advertisedPrice))}
                          </p>
                        )}
                        <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                          {vehicle.mileage !== null && vehicle.mileage > 0 && (
                            <span>{vehicle.mileage.toLocaleString()} mi</span>
                          )}
                          {vehicle.location && (
                            <>
                              <span>-</span>
                              <span className="truncate">{vehicle.location}</span>
                            </>
                          )}
                        </div>
                        {vehicle.dealerName && (
                          <p className="text-xs text-muted-foreground mt-1 truncate">{vehicle.dealerName}</p>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}
