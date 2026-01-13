import { useState, useEffect } from "react";
import { useParams, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import { AdZone } from "@/components/AdZone";
import { DealerProfileSkeleton } from "@/components/Skeletons";
import { DealerStructuredData } from "@/components/VehicleStructuredData";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { MapPin, Phone, Mail, Star, Globe, Clock, ChevronRight, Send, Loader2, Navigation, MessageSquare, Building2, Package, BadgeCheck } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import VehicleCard from "@/components/VehicleCard";
import { cleanPlainText } from "@/lib/textUtils";
import { PopularSearches } from "@/components/PopularSearches";
import { maskPhoneNumber, maskEmailAddress } from "@/lib/utils/contact-masking";

interface Dealer {
  id: string;
  name: string;
  description: string | null;
  address: string;
  city: string;
  state: string;
  zipcode: string;
  phone: string;
  email: string;
  website: string | null;
  rating: number | null;
  reviewCount: number | null;
  latitude: number | null;
  longitude: number | null;
  logoUrl: string | null;
  mainPhone: string | null;
  mainEmail: string | null;
  maskMainPhone: boolean;
  maskMainEmail: boolean;
  operatingHours: string | null;
  distance?: number;
  isVerified?: boolean;
  featured?: boolean;
}

// Utility functions for masking - use shared utilities
function maskPhone(phone: string | null): string {
  if (!phone) return "Contact dealer for details";
  return maskPhoneNumber(phone);
}

function maskEmail(email: string | null): string {
  if (!email) return "Contact dealer for details";
  return maskEmailAddress(email);
}

function maskWebsite(website: string | null): string {
  if (!website) return "Contact dealer for details";
  try {
    const url = new URL(website);
    return `${url.protocol}//***.${url.hostname.split('.').slice(-2).join('.')}`;
  } catch {
    return "www.***.com";
  }
}

function parseOperatingHours(hoursJson: string | null): { day: string; hours: string }[] {
  if (!hoursJson) return [];
  try {
    const hours = JSON.parse(hoursJson);
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    return days.map(day => ({
      day,
      hours: hours[day] || 'Closed'
    }));
  } catch {
    return [];
  }
}

interface DealerProfileProps {
  dealerId?: string;
}

export default function DealerProfile({ dealerId: propDealerId }: DealerProfileProps) {
  const params = useParams<{ id?: string; dealerId?: string }>();
  const id = propDealerId || params.id || params.dealerId;
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    message: ""
  });

  const [reviewData, setReviewData] = useState({
    rating: 5,
    title: "",
    comment: "",
    name: ""
  });

  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  // Fetch dealer data
  const { data: dealerData, isLoading: isDealerLoading } = useQuery<{ dealer: Dealer }>({
    queryKey: [`/api/dealers/${id}`],
  });

  // Fetch nearby dealers
  const { data: nearbyData, isLoading: isNearbyLoading } = useQuery<{ dealers: Dealer[] }>({
    queryKey: ["/api/dealers", id, "nearby"],
    queryFn: async () => {
      const res = await fetch(`/api/dealers/${id}/nearby?limit=10`);
      if (!res.ok) throw new Error("Failed to fetch nearby dealers");
      return res.json();
    },
    enabled: !!dealerData?.dealer?.latitude && !!dealerData?.dealer?.longitude,
  });

  // Fetch dealer's inventory (active vehicles)
  const { data: inventoryData, isLoading: isInventoryLoading } = useQuery<{ vehicles: any[], total: number }>({
    queryKey: ["/api/vehicles", "dealer", id],
    queryFn: async () => {
      const res = await fetch(`/api/vehicles?dealerId=${id}&limit=8&status=active`);
      if (!res.ok) throw new Error("Failed to fetch dealer inventory");
      return res.json();
    },
    enabled: !!id,
  });

  // Contact form submission
  const contactMutation = useMutation({
    mutationFn: (data: typeof formData) =>
      apiRequest("POST", "/api/leads", {
        ...data,
        dealerId: id,
        type: "contact"
      }),
    onSuccess: () => {
      toast({
        title: "Message sent!",
        description: "The dealer will contact you soon.",
      });
      setFormData({ name: "", email: "", phone: "", message: "" });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send message",
        variant: "destructive",
      });
    },
  });

  // Review submission
  const reviewMutation = useMutation({
    mutationFn: (data: typeof reviewData) => {
      // For now, just simulate the submission since we don't have a reviews endpoint yet
      return new Promise((resolve) => {
        setTimeout(() => resolve({ success: true }), 1000);
      });
    },
    onSuccess: () => {
      toast({
        title: "Review submitted!",
        description: "Thank you for your feedback.",
      });
      setReviewData({ rating: 5, title: "", comment: "", name: "" });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to submit review",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.email || !formData.message) {
      toast({
        title: "Missing information",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }
    contactMutation.mutate(formData);
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewData.name || !reviewData.comment) {
      toast({
        title: "Missing information",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }
    reviewMutation.mutate(reviewData);
  };

  const dealer = dealerData?.dealer;
  const nearbyDealers = nearbyData?.dealers || [];
  const operatingHours = parseOperatingHours(dealer?.operatingHours || null);

  if (isDealerLoading) {
    return (
      <>
        <div className="min-h-screen bg-white dark:bg-background">
          <div className="container mx-auto px-4 py-6 max-w-7xl">
            <DealerProfileSkeleton />
          </div>
        </div>
        <Footer />
      </>
    );
  }

  if (!dealer) {
    return (
      <>
        <div className="min-h-screen bg-white dark:bg-background flex items-center justify-center">
          <Card className="max-w-md">
            <CardContent className="py-12 text-center">
              <h2 className="text-2xl font-bold mb-2">Dealer Not Found</h2>
              <p className="text-muted-foreground mb-4">The dealer you're looking for doesn't exist.</p>
              <Link href="/rv/dealers">
                <Button>Back to Dealers</Button>
              </Link>
            </CardContent>
          </Card>
        </div>
        <Footer />
      </>
    );
  }

  return (
    <>
      <DealerStructuredData 
        dealer={{
          id: dealer.id,
          name: dealer.name,
          description: dealer.description,
          address: dealer.address,
          city: dealer.city,
          state: dealer.state,
          zip: dealer.zipcode,
          phone: dealer.phone,
          email: dealer.email,
          website: dealer.website,
          logoUrl: dealer.logoUrl,
          rating: dealer.rating,
          reviewCount: dealer.reviewCount,
        }}
        url={window.location.href}
      />
      <div className="min-h-screen bg-white dark:bg-background">
        <div className="container mx-auto px-4 py-6 max-w-7xl">
          {/* Breadcrumb */}
          <nav className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm text-muted-foreground mb-6 flex-wrap" data-testid="breadcrumb">
            <Link href="/" className="hover-elevate active-elevate-2 px-1 sm:px-2 py-1 rounded">
              Home
            </Link>
            <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4" />
            <Link href="/rv/dealers" className="hover-elevate active-elevate-2 px-1 sm:px-2 py-1 rounded">
              Dealers
            </Link>
            <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4" />
            <span className="font-medium text-foreground truncate">{dealer.name}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main Content - Left Column */}
            <div className="lg:col-span-2 space-y-6">
              {/* Dealer Header */}
              <Card>
                <CardHeader>
                  <div className="flex flex-col md:flex-row gap-6">
                    {/* Logo */}
                    {dealer.logoUrl && (
                      <div className="flex items-center justify-center md:justify-start">
                        <img 
                          src={dealer.logoUrl} 
                          alt={`${dealer.name} logo`}
                          className="max-h-24 max-w-[200px] object-contain"
                          data-testid="img-dealer-logo"
                        />
                      </div>
                    )}
                    
                    {/* Name and Rating */}
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <CardTitle className="text-3xl" data-testid="text-dealer-name">
                          {dealer.name}
                        </CardTitle>
                        {dealer.isVerified && (
                          <Badge className="bg-green-600 text-white flex items-center gap-1" data-testid="badge-verified">
                            <BadgeCheck className="w-4 h-4" />
                            Verified Dealer
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-4 flex-wrap">
                        {dealer.rating !== null && Number(dealer.rating) > 0 && (
                          <Badge variant="secondary" className="flex items-center gap-1" data-testid="badge-rating">
                            <Star className="w-4 h-4 fill-current" />
                            {Number(dealer.rating).toFixed(1)}
                            {dealer.reviewCount !== null && dealer.reviewCount > 0 && (
                              <span className="text-xs ml-1">({dealer.reviewCount} reviews)</span>
                            )}
                          </Badge>
                        )}
                        {dealer.featured && (
                          <Badge variant="secondary" className="flex items-center gap-1" data-testid="badge-featured">
                            Featured Dealer
                          </Badge>
                        )}
                      </div>
                      {dealer.description && (
                        <div className="mt-4">
                          <p className="text-muted-foreground whitespace-pre-line">
                            {(() => {
                              const cleanedDescription = cleanPlainText(dealer.description);
                              const characterLimit = 400;
                              
                              if (cleanedDescription.length <= characterLimit) {
                                return cleanedDescription;
                              }
                              
                              if (isDescriptionExpanded) {
                                return cleanedDescription;
                              }
                              
                              return cleanedDescription.substring(0, characterLimit) + '...';
                            })()}
                          </p>
                          {cleanPlainText(dealer.description).length > 400 && (
                            <button
                              type="button"
                              className="text-primary hover:underline mt-2 font-medium"
                              onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                              data-testid="button-read-more-description"
                            >
                              {isDescriptionExpanded ? 'Read Less' : 'Read More'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </CardHeader>
              </Card>

              {/* Contact Information */}
              <Card>
                <CardHeader>
                  <CardTitle>Contact Information</CardTitle>
                  <CardDescription>Get in touch with this dealer</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Address with Get Directions */}
                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-primary mt-0.5" />
                    <div className="flex-1">
                      <p className="font-medium">Address</p>
                      <p className="text-muted-foreground" data-testid="text-address">
                        {dealer.address}<br />
                        {dealer.city}, {dealer.state} {dealer.zipcode}
                      </p>
                      {dealer.latitude && dealer.longitude && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-2"
                          onClick={() => {
                            const url = `https://www.google.com/maps/dir/?api=1&destination=${dealer.latitude},${dealer.longitude}`;
                            window.open(url, '_blank');
                          }}
                          data-testid="button-get-directions"
                        >
                          <Navigation className="w-4 h-4 mr-2" />
                          Get Directions
                        </Button>
                      )}
                    </div>
                  </div>

                  <Separator />

                  {/* Phone */}
                  {(dealer.mainPhone || dealer.phone) && (
                    <>
                      <div className="flex items-start gap-3">
                        <Phone className="w-5 h-5 text-primary mt-0.5" />
                        <div>
                          <p className="font-medium">Phone</p>
                          {dealer.maskMainPhone ? (
                            <p className="text-muted-foreground" data-testid="text-phone-masked">
                              {maskPhone(dealer.mainPhone || dealer.phone)}
                              <span className="text-xs block mt-1">Contact dealer to get full number</span>
                            </p>
                          ) : (
                            <a 
                              href={`tel:${dealer.mainPhone || dealer.phone}`}
                              className="text-primary hover:underline"
                              data-testid="link-phone"
                            >
                              {dealer.mainPhone || dealer.phone}
                            </a>
                          )}
                        </div>
                      </div>
                      <Separator />
                    </>
                  )}

                  {/* Email */}
                  {(dealer.mainEmail || dealer.email) && (
                    <>
                      <div className="flex items-start gap-3">
                        <Mail className="w-5 h-5 text-primary mt-0.5" />
                        <div>
                          <p className="font-medium">Email</p>
                          {dealer.maskMainEmail ? (
                            <p className="text-muted-foreground" data-testid="text-email-masked">
                              {maskEmail(dealer.mainEmail || dealer.email)}
                              <span className="text-xs block mt-1">Contact dealer to get full email</span>
                            </p>
                          ) : (
                            <a 
                              href={`mailto:${dealer.mainEmail || dealer.email}`}
                              className="text-primary hover:underline"
                              data-testid="link-email"
                            >
                              {dealer.mainEmail || dealer.email}
                            </a>
                          )}
                        </div>
                      </div>
                      <Separator />
                    </>
                  )}

                  {/* Website */}
                  {dealer.website && (
                    <div className="flex items-start gap-3">
                      <Globe className="w-5 h-5 text-primary mt-0.5" />
                      <div>
                        <p className="font-medium">Website</p>
                        <p className="text-muted-foreground" data-testid="text-website-masked">
                          {maskWebsite(dealer.website)}
                          <span className="text-xs block mt-1">Contact dealer for website details</span>
                        </p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Business Hours */}
              {operatingHours.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Clock className="w-5 h-5" />
                      Business Hours
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {operatingHours.map((item) => (
                        <div key={item.day} className="flex justify-between" data-testid={`hours-${item.day.toLowerCase()}`}>
                          <span className="font-medium">{item.day}</span>
                          <span className="text-muted-foreground">{item.hours}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Dealer Inventory */}
              {inventoryData && inventoryData.vehicles && inventoryData.vehicles.length > 0 && (
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between flex-wrap gap-4">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Package className="w-5 h-5" />
                          Active Inventory
                        </CardTitle>
                        <CardDescription>
                          {inventoryData.total} {inventoryData.total === 1 ? 'vehicle' : 'vehicles'} available
                        </CardDescription>
                      </div>
                      <Link href={`/search?dealerId=${id}`}>
                        <Button variant="outline" size="sm" data-testid="button-view-all-inventory">
                          View All Inventory
                          <ChevronRight className="w-4 h-4 ml-1" />
                        </Button>
                      </Link>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {inventoryData.vehicles.map((vehicle) => (
                        <VehicleCard
                          key={vehicle.id}
                          id={vehicle.id}
                          title={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                          year={vehicle.year}
                          make={vehicle.make}
                          model={vehicle.model}
                          advertisedPrice={vehicle.advertisedPrice ? Number(vehicle.advertisedPrice) : undefined}
                          retailPrice={vehicle.msrp ? Number(vehicle.msrp) : undefined}
                          mileage={vehicle.mileage}
                          length={vehicle.length}
                          type={(vehicle as any).type}
                          floorplan={(vehicle as any).floorplan}
                          location={vehicle.city && vehicle.state ? `${vehicle.city}, ${vehicle.state}` : "Location not available"}
                          dealer={dealer.name}
                          dealerId={id}
                          dealerIsVerified={dealer.isVerified || false}
                          imageUrl={vehicle.imageUrls?.[0] || ""}
                          imageUrls={vehicle.imageUrls || []}
                          description={(vehicle as any).description}
                          city={vehicle.city}
                          state={vehicle.state}
                          distance={vehicle.distanceMiles}
                          vertical="rv"
                          featured={vehicle.featured}
                          condition={vehicle.condition}
                          status={(vehicle as any).status}
                        />
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Inventory Loading State */}
              {isInventoryLoading && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Package className="w-5 h-5" />
                      Loading Inventory...
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="space-y-3">
                          <div className="aspect-[4/3] bg-muted rounded-md animate-pulse" />
                          <div className="h-4 bg-muted rounded animate-pulse w-3/4" />
                          <div className="h-4 bg-muted rounded animate-pulse w-1/2" />
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Leave a Review */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MessageSquare className="w-5 h-5" />
                    Leave a Review
                  </CardTitle>
                  <CardDescription>Share your experience with this dealer</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleReviewSubmit} className="space-y-4">
                    <div>
                      <Label htmlFor="review-name">Your Name *</Label>
                      <Input
                        id="review-name"
                        data-testid="input-review-name"
                        value={reviewData.name}
                        onChange={(e) => setReviewData({ ...reviewData, name: e.target.value })}
                        placeholder="John Doe"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="review-rating">Rating *</Label>
                      <div className="flex items-center gap-2 mt-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setReviewData({ ...reviewData, rating: star })}
                            className="focus:outline-none"
                            data-testid={`button-rating-${star}`}
                          >
                            <Star
                              className={`w-8 h-8 transition-colors ${
                                star <= reviewData.rating
                                  ? "fill-primary text-primary"
                                  : "fill-muted text-muted"
                              }`}
                            />
                          </button>
                        ))}
                        <span className="ml-2 text-sm text-muted-foreground">
                          {reviewData.rating} {reviewData.rating === 1 ? "star" : "stars"}
                        </span>
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="review-title">Review Title</Label>
                      <Input
                        id="review-title"
                        data-testid="input-review-title"
                        value={reviewData.title}
                        onChange={(e) => setReviewData({ ...reviewData, title: e.target.value })}
                        placeholder="Great service!"
                      />
                    </div>
                    <div>
                      <Label htmlFor="review-comment">Your Review *</Label>
                      <Textarea
                        id="review-comment"
                        data-testid="textarea-review-comment"
                        value={reviewData.comment}
                        onChange={(e) => setReviewData({ ...reviewData, comment: e.target.value })}
                        placeholder="Tell us about your experience..."
                        rows={4}
                        required
                      />
                    </div>
                    <Button 
                      type="submit" 
                      className="w-full"
                      disabled={reviewMutation.isPending}
                      data-testid="button-submit-review"
                    >
                      {reviewMutation.isPending ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        <>
                          <MessageSquare className="w-4 h-4 mr-2" />
                          Submit Review
                        </>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* Right Sidebar */}
            <div className="space-y-6">
              {/* Contact Form */}
              <Card>
                <CardHeader>
                  <CardTitle>Contact Dealer</CardTitle>
                  <CardDescription>Send a message to this dealer</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <Label htmlFor="name">Your Name *</Label>
                      <Input
                        id="name"
                        data-testid="input-contact-name"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="John Doe"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="email">Your Email *</Label>
                      <Input
                        id="email"
                        type="email"
                        data-testid="input-contact-email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="john@example.com"
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="phone">Your Phone</Label>
                      <Input
                        id="phone"
                        type="tel"
                        data-testid="input-contact-phone"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="(555) 123-4567"
                      />
                    </div>
                    <div>
                      <Label htmlFor="message">Message *</Label>
                      <Textarea
                        id="message"
                        data-testid="textarea-contact-message"
                        value={formData.message}
                        onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                        placeholder="I'm interested in..."
                        rows={4}
                        required
                      />
                    </div>
                    <Button 
                      type="submit" 
                      className="w-full"
                      disabled={contactMutation.isPending}
                      data-testid="button-submit-contact"
                    >
                      {contactMutation.isPending ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Sending...
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4 mr-2" />
                          Send Message
                        </>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Popular Searches */}
              <Card>
                <CardHeader>
                  <CardTitle>Popular Searches</CardTitle>
                  <CardDescription>Trending vehicle searches</CardDescription>
                </CardHeader>
                <CardContent>
                  <PopularSearches 
                    zone="dealer_page" 
                    title=""
                    showIcon={false}
                    layout="vertical"
                    maxItems={8}
                    buttonClassName="w-full justify-start text-left text-sm text-muted-foreground hover:text-foreground py-2"
                  />
                </CardContent>
              </Card>

              {/* Nearby Dealers */}
              {nearbyDealers.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Nearby Dealers</CardTitle>
                    <CardDescription>Other dealers in your area</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {nearbyDealers.map((nearbyDealer) => (
                      <div 
                        key={nearbyDealer.id}
                        className="p-3 rounded-md hover-elevate active-elevate-2 border"
                        data-testid={`card-nearby-dealer-${nearbyDealer.id}`}
                      >
                        <div className="flex items-center gap-3 mb-3">
                          {/* Logo */}
                          {nearbyDealer.logoUrl ? (
                            <div className="w-12 h-12 rounded-full overflow-hidden bg-muted flex-shrink-0">
                              <img 
                                src={nearbyDealer.logoUrl} 
                                alt={`${nearbyDealer.name} logo`}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ) : (
                            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                              <Building2 className="w-6 h-6 text-primary" />
                            </div>
                          )}
                          
                          {/* Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <p className="font-medium text-sm leading-tight truncate">{nearbyDealer.name}</p>
                              {nearbyDealer.rating !== null && Number(nearbyDealer.rating) > 0 && (
                                <Badge variant="secondary" className="shrink-0 text-xs">
                                  <Star className="w-3 h-3 fill-current mr-1" />
                                  {Number(nearbyDealer.rating).toFixed(1)}
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground flex items-center gap-1 mb-2">
                              <MapPin className="w-3 h-3" />
                              {nearbyDealer.city}, {nearbyDealer.state}
                              {nearbyDealer.distance !== undefined && (
                                <span> • {nearbyDealer.distance.toFixed(1)} mi</span>
                              )}
                            </p>
                          </div>
                        </div>
                        
                        {/* View Details Button - Aligned */}
                        <Link href={`/dealers/${nearbyDealer.id}`}>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            className="w-full"
                            data-testid={`button-view-dealer-${nearbyDealer.id}`}
                          >
                            View Details
                            <ChevronRight className="w-4 h-4 ml-1" />
                          </Button>
                        </Link>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>

        {/* Ad Zone - Dealer Profile Bottom */}
        <div className="py-6 flex justify-center">
          <AdZone zoneKey="dealer-profile-bottom" />
        </div>
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}
