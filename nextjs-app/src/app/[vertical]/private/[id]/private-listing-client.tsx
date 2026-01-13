"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useLocation } from "@/lib/router-adapter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useUser } from "@/hooks/use-user";
import { ChevronRight, ChevronLeft, MapPin, Phone, Heart, Share2, Calendar, Gauge, Ruler, Home, MessageCircle, Eye, Mail, User, Shield, CheckCircle } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import BackToTop from "@/components/BackToTop";
import { useToast } from "@/hooks/use-toast";

export default function PrivateListingDetail() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const listingId = params?.id as string;
  const vertical = params?.vertical as string || 'rv';
  const { user } = useUser();
  const { toast } = useToast();

  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [showContactDialog, setShowContactDialog] = useState(false);
  const [contactForm, setContactForm] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
  });

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  // Fetch listing details
  const { data: listing, isLoading } = useQuery<any>({
    queryKey: ['/api/private-seller-listings/public', listingId],
    enabled: !!listingId,
  });

  // Fetch listing photos
  const { data: photos = [] } = useQuery<any[]>({
    queryKey: ['/api/private-seller-listings', listingId, 'photos'],
    enabled: !!listingId,
  });

  // Submit contact form
  const submitInquiry = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", `/api/private-seller-listings/${listingId}/inquiries`, data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Message Sent!",
        description: "Your inquiry has been sent to the seller. They will contact you soon.",
      });
      setShowContactDialog(false);
      setContactForm({ name: "", email: "", phone: "", message: "" });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send inquiry",
        variant: "destructive",
      });
    },
  });

  // Save listing
  const saveListing = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/saved-vehicles", {
        vehicleId: listingId,
        source: "private_seller",
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Saved!",
        description: "Listing saved to your favorites",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/saved-vehicles'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white dark:bg-background">
        <div className="max-w-[1800px] mx-auto px-4 py-6">
          <p className="text-center text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="min-h-screen bg-white dark:bg-background">
        <div className="max-w-[1800px] mx-auto px-4 py-6">
          <p className="text-center text-muted-foreground">Listing not found</p>
        </div>
      </div>
    );
  }

  const images = photos.length > 0 ? photos.map((p: any) => p.photoUrl) : [listing.primaryImageUrl].filter(Boolean);
  const currentImage = images[currentImageIndex] || "/placeholder-rv.png";

  const handlePrevImage = () => {
    setCurrentImageIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
  };

  const handleNextImage = () => {
    setCurrentImageIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitInquiry.mutate(contactForm);
  };

  return (
    <div className="min-h-screen bg-white dark:bg-background">
      <div className="max-w-[1800px] mx-auto px-4 py-6">
        {/* Breadcrumb */}
        <nav className="text-sm text-muted-foreground mb-6" data-testid="breadcrumb-nav">
          <Link href="/" className="hover:text-foreground">Home</Link>
          <ChevronRight className="inline w-4 h-4 mx-2" />
          <Link href={`/${listing.vertical || vertical}/search`} className="hover:text-foreground">Vehicle Search</Link>
          <ChevronRight className="inline w-4 h-4 mx-2" />
          <span className="text-foreground">{listing.title}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Images & Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Image Gallery */}
            <Card>
              <CardContent className="p-0">
                <div className="relative aspect-[4/3] bg-muted">
                  <img 
                    src={currentImage} 
                    alt={listing.title}
                    className="w-full h-full object-cover rounded-t-lg"
                  />
                  {images.length > 1 && (
                    <>
                      <Button
                        variant="secondary"
                        size="icon"
                        className="absolute left-4 top-1/2 -translate-y-1/2"
                        onClick={handlePrevImage}
                        data-testid="button-prev-image"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </Button>
                      <Button
                        variant="secondary"
                        size="icon"
                        className="absolute right-4 top-1/2 -translate-y-1/2"
                        onClick={handleNextImage}
                        data-testid="button-next-image"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </Button>
                      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/50 text-white px-3 py-1 rounded-full text-sm">
                        {currentImageIndex + 1} / {images.length}
                      </div>
                    </>
                  )}
                </div>
                
                {/* Thumbnail Strip */}
                {images.length > 1 && (
                  <div className="p-4 flex gap-2 overflow-x-auto">
                    {images.map((img: string, idx: number) => (
                      <button
                        key={idx}
                        onClick={() => setCurrentImageIndex(idx)}
                        className={`flex-shrink-0 w-20 h-20 rounded border-2 ${
                          idx === currentImageIndex ? 'border-primary' : 'border-transparent'
                        }`}
                        data-testid={`thumbnail-${idx}`}
                      >
                        <img src={img} alt="" className="w-full h-full object-cover rounded" />
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Vehicle Details */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Vehicle Details</CardTitle>
                  <Badge variant="secondary" data-testid="badge-private-seller">
                    <User className="w-3 h-3 mr-1" />
                    Private Seller
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <div className="text-sm text-muted-foreground">Year</div>
                      <div className="font-semibold">{listing.year}</div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Gauge className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <div className="text-sm text-muted-foreground">Mileage</div>
                      <div className="font-semibold">{listing.mileage?.toLocaleString()} mi</div>
                    </div>
                  </div>

                  {listing.length && (
                    <div className="flex items-center gap-2">
                      <Ruler className="w-4 h-4 text-muted-foreground" />
                      <div>
                        <div className="text-sm text-muted-foreground">Length</div>
                        <div className="font-semibold">{listing.length} ft</div>
                      </div>
                    </div>
                  )}

                  {listing.sleeps && (
                    <div className="flex items-center gap-2">
                      <Home className="w-4 h-4 text-muted-foreground" />
                      <div>
                        <div className="text-sm text-muted-foreground">Sleeps</div>
                        <div className="font-semibold">{listing.sleeps}</div>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <div className="text-sm text-muted-foreground">Location</div>
                      <div className="font-semibold">{listing.city}, {listing.state}</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <div className="text-sm text-muted-foreground">Condition</div>
                      <div className="font-semibold capitalize">{listing.condition}</div>
                    </div>
                  </div>
                </div>

                <Separator />

                <div>
                  <h3 className="font-semibold mb-2">Description</h3>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{listing.description}</p>
                </div>

                {listing.features && listing.features.length > 0 && (
                  <>
                    <Separator />
                    <div>
                      <h3 className="font-semibold mb-2">Features & Amenities</h3>
                      <ul className="grid grid-cols-2 gap-2 text-sm">
                        {listing.features.map((feature: string, idx: number) => (
                          <li key={idx} className="flex items-center gap-2">
                            <CheckCircle className="w-4 h-4 text-primary flex-shrink-0" />
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                )}

                {listing.vin && (
                  <>
                    <Separator />
                    <div>
                      <h3 className="font-semibold mb-1">VIN</h3>
                      <p className="text-sm font-mono">{listing.vin}</p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Price & Contact */}
          <div className="space-y-6">
            {/* Price Card */}
            <Card className="sticky top-24">
              <CardHeader>
                <div className="text-3xl font-bold text-primary">
                  {formatCurrency(listing.price)}
                </div>
                <p className="text-sm text-muted-foreground">
                  {listing.year} {listing.make} {listing.model}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Package Badge */}
                {listing.packageTier && (
                  <Badge variant="outline" className="capitalize">
                    {listing.packageTier} Package
                  </Badge>
                )}

                <Dialog open={showContactDialog} onOpenChange={setShowContactDialog}>
                  <DialogTrigger asChild>
                    <Button className="w-full" size="lg" data-testid="button-contact-seller">
                      <MessageCircle className="w-4 h-4 mr-2" />
                      Contact Seller
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Send Message to Seller</DialogTitle>
                      <DialogDescription>
                        Your inquiry will be sent directly to the seller
                      </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleContactSubmit} className="space-y-4">
                      <div>
                        <Label htmlFor="name">Your Name *</Label>
                        <Input
                          id="name"
                          value={contactForm.name}
                          onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                          required
                          data-testid="input-contact-name"
                        />
                      </div>
                      <div>
                        <Label htmlFor="email">Your Email *</Label>
                        <Input
                          id="email"
                          type="email"
                          value={contactForm.email}
                          onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                          required
                          data-testid="input-contact-email"
                        />
                      </div>
                      <div>
                        <Label htmlFor="phone">Your Phone</Label>
                        <Input
                          id="phone"
                          type="tel"
                          value={contactForm.phone}
                          onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                          data-testid="input-contact-phone"
                        />
                      </div>
                      <div>
                        <Label htmlFor="message">Message *</Label>
                        <Textarea
                          id="message"
                          value={contactForm.message}
                          onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                          placeholder="I'm interested in this RV. Is it still available?"
                          rows={4}
                          required
                          data-testid="textarea-contact-message"
                        />
                      </div>
                      <DialogFooter>
                        <Button 
                          type="submit" 
                          disabled={submitInquiry.isPending}
                          data-testid="button-send-inquiry"
                        >
                          {submitInquiry.isPending ? "Sending..." : "Send Message"}
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>

                <div className="flex gap-2">
                  {user && (
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => saveListing.mutate()}
                      disabled={saveListing.isPending}
                      data-testid="button-save-listing"
                    >
                      <Heart className="w-4 h-4 mr-2" />
                      Save
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => {
                      if (typeof window !== 'undefined') {
                        navigator.share?.({
                          title: listing.title,
                          url: window.location.href,
                        });
                      }
                    }}
                    data-testid="button-share-listing"
                  >
                    <Share2 className="w-4 h-4 mr-2" />
                    Share
                  </Button>
                </div>

                <Separator />

                {/* Seller Info */}
                <div className="space-y-2">
                  <h4 className="font-semibold text-sm">Seller Information</h4>
                  <div className="space-y-1 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4" />
                      <span>{listing.city}, {listing.state} {listing.zipcode}</span>
                    </div>
                    {listing.preferredContact && (
                      <div className="text-xs">
                        Preferred contact: <span className="capitalize">{listing.preferredContact}</span>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <BackToTop />
    </div>
  );
}
