"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useQuery, useMutation } from "@tanstack/react-query";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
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

function maskPhone(phone: string | null): string {
  if (!phone) return "Contact dealer for details";
  return maskPhoneNumber(phone);
}

function maskEmail(email: string | null): string {
  if (!email) return "Contact dealer for details";
  return maskEmailAddress(email);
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

interface DealerProfileClientProps {
  vertical: string;
  dealerId: string;
}

export default function DealerProfileClient({ vertical, dealerId }: DealerProfileClientProps) {
  const id = dealerId;
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    message: ""
  });

  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);

  useEffect(() => {
    document.body.style.background = '#F4F8FA';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  const { data: dealerData, isLoading: isDealerLoading } = useQuery<{ dealer: Dealer }>({
    queryKey: ['/api/dealers', id],
    queryFn: async () => {
      const res = await fetch(`/api/dealers/${id}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch dealer");
      return res.json();
    },
    enabled: !!id,
  });

  const { data: inventoryData, isLoading: isInventoryLoading } = useQuery<{ vehicles: any[], total: number }>({
    queryKey: ["/api/vehicles", "dealer", id],
    queryFn: async () => {
      const res = await fetch(`/api/vehicles?dealerId=${id}&limit=8&status=active`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch dealer inventory");
      return res.json();
    },
    enabled: !!id,
  });

  const contactMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ...data, dealerId: id, type: "contact" }),
      });
      if (!res.ok) throw new Error("Failed to send message");
      return res.json();
    },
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

  const dealer = dealerData?.dealer;
  const operatingHours = parseOperatingHours(dealer?.operatingHours || null);
  const verticalLabel = vertical === 'rv' ? 'RVs' : vertical === 'boat' ? 'Boats' : vertical === 'cycle' ? 'Motorcycles' : vertical === 'atv' ? 'ATVs' : vertical === 'auto' ? 'Autos' : 'Snowmobiles';

  if (isDealerLoading) {
    return (
      <>
        <div className="min-h-screen" style={{ background: '#F4F8FA' }}>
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
        <div className="min-h-screen flex items-center justify-center" style={{ background: '#F4F8FA' }}>
          <Card className="max-w-md" style={{ backgroundColor: '#FFFFFF' }}>
            <CardContent className="py-12 text-center">
              <Building2 className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
              <h2 className="text-2xl font-bold mb-2">Dealer Not Found</h2>
              <p className="text-muted-foreground mb-4">The dealer you're looking for doesn't exist or has been removed.</p>
              <Link href={`/${vertical}/dealers`}>
                <Button>Browse All Dealers</Button>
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
        url={`/${vertical}/dealers/${dealer.id}`}
      />
      
      <HeroAdSection>
        <AdZone zoneKey="dealer-profile-top-banner" className="w-full" />
      </HeroAdSection>
      <div className="min-h-screen" style={{ background: '#F4F8FA' }}>
        {/* Breadcrumb */}
        <div className="container mx-auto px-4 max-w-7xl pt-4">
          <nav className="flex items-center gap-1 sm:gap-2 text-xs sm:text-sm text-muted-foreground mb-4 flex-wrap" data-testid="breadcrumb">
            <Link href="/" className="hover:text-foreground transition-colors">
              Home
            </Link>
            <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4" />
            <Link href={`/${vertical}/dealers`} className="hover:text-foreground transition-colors">
              {verticalLabel} Dealers
            </Link>
            <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4" />
            <span className="text-foreground font-medium truncate">{dealer.name}</span>
          </nav>

          {/* Dealer Header Card */}
          <Card className="mb-6" style={{ backgroundColor: '#FFFFFF', borderColor: '#E8ECF0' }}>
            <CardContent className="p-4 md:p-6">
              <div className="flex flex-col md:flex-row gap-4 items-start">
                {dealer.logoUrl && (
                  <div className="bg-muted/30 rounded-lg p-3 flex items-center justify-center relative shrink-0" style={{ width: '120px', height: '60px' }}>
                    <Image 
                      src={dealer.logoUrl} 
                      alt={`${dealer.name} logo`}
                      fill
                      sizes="120px"
                      className="object-contain"
                      data-testid="img-dealer-logo"
                    />
                  </div>
                )}
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <h1 className="text-xl md:text-2xl font-bold" data-testid="text-dealer-name">
                      {dealer.name}
                    </h1>
                    {dealer.isVerified && (
                      <Badge className="bg-green-500 text-white flex items-center gap-1" data-testid="badge-verified">
                        <BadgeCheck className="w-3 h-3" />
                        Verified
                      </Badge>
                    )}
                    {dealer.featured && (
                      <Badge className="bg-amber-500 text-white" data-testid="badge-featured">
                        Featured
                      </Badge>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-3 text-sm text-muted-foreground flex-wrap">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {dealer.city}, {dealer.state}
                    </span>
                    {dealer.rating !== null && Number(dealer.rating) > 0 && (
                      <span className="flex items-center gap-1">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {Number(dealer.rating).toFixed(1)}
                        {dealer.reviewCount !== null && dealer.reviewCount > 0 && (
                          <span className="text-muted-foreground">({dealer.reviewCount})</span>
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <div className="container mx-auto px-4 max-w-7xl pb-8">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column - Contact & Info */}
            <div className="space-y-4">
              {/* Contact Card */}
              <Card style={{ backgroundColor: '#FFFFFF', borderColor: '#E8ECF0' }}>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">Contact Dealer</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit} className="space-y-3">
                    <div>
                      <Input
                        data-testid="input-contact-name"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="Your Name *"
                        required
                      />
                    </div>
                    <div>
                      <Input
                        type="email"
                        data-testid="input-contact-email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="Email *"
                        required
                      />
                    </div>
                    <div>
                      <Input
                        type="tel"
                        data-testid="input-contact-phone"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        placeholder="Phone (optional)"
                      />
                    </div>
                    <div>
                      <Textarea
                        data-testid="textarea-contact-message"
                        value={formData.message}
                        onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                        placeholder="Message *"
                        rows={3}
                        required
                      />
                    </div>
                    <Button 
                      type="submit" 
                      className="w-full"
                      disabled={contactMutation.isPending}
                      data-testid="button-send-message"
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

              {/* Contact Info Card */}
              <Card style={{ backgroundColor: '#FFFFFF', borderColor: '#E8ECF0' }}>
                <CardContent className="pt-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-sm">Address</p>
                      <p className="text-sm text-muted-foreground" data-testid="text-address">
                        {dealer.address}<br />
                        {dealer.city}, {dealer.state} {dealer.zipcode}
                      </p>
                      {dealer.latitude && dealer.longitude && (
                        <Button
                          variant="link"
                          size="sm"
                          className="p-0 h-auto text-primary"
                          onClick={() => {
                            const url = `https://www.google.com/maps/dir/?api=1&destination=${dealer.latitude},${dealer.longitude}`;
                            window.open(url, '_blank');
                          }}
                          data-testid="button-get-directions"
                        >
                          <Navigation className="w-3 h-3 mr-1" />
                          Get Directions
                        </Button>
                      )}
                    </div>
                  </div>

                  {(dealer.mainPhone || dealer.phone) && (
                    <div className="flex items-start gap-3">
                      <Phone className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                      <div>
                        <p className="font-medium text-sm">Phone</p>
                        <a 
                          href={`tel:${dealer.mainPhone || dealer.phone}`}
                          className="text-sm text-primary hover:underline"
                          data-testid="link-phone"
                        >
                          {dealer.mainPhone || dealer.phone}
                        </a>
                      </div>
                    </div>
                  )}


                  {dealer.website && (
                    <div className="flex items-start gap-3">
                      <Globe className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                      <div>
                        <p className="font-medium text-sm">Website</p>
                        <a 
                          href={dealer.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-primary hover:underline break-all"
                          data-testid="link-website"
                        >
                          {dealer.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                        </a>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Business Hours */}
              {operatingHours.length > 0 && (
                <Card style={{ backgroundColor: '#FFFFFF', borderColor: '#E8ECF0' }}>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Clock className="w-5 h-5" />
                      Hours
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="space-y-1.5">
                      {operatingHours.map((item) => (
                        <div key={item.day} className="flex justify-between text-sm" data-testid={`hours-${item.day.toLowerCase()}`}>
                          <span className="font-medium">{item.day}</span>
                          <span className="text-muted-foreground">{item.hours}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Right Column - Inventory & Description */}
            <div className="lg:col-span-2 space-y-6">
              {/* About Section */}
              {dealer.description && cleanPlainText(dealer.description).length > 100 && (
                <Card style={{ backgroundColor: '#FFFFFF', borderColor: '#E8ECF0' }}>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">About {dealer.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <p className="text-muted-foreground whitespace-pre-line text-sm">
                      {(() => {
                        const cleanedDescription = cleanPlainText(dealer.description || '');
                        const characterLimit = 600;
                        
                        if (cleanedDescription.length <= characterLimit) {
                          return cleanedDescription;
                        }
                        
                        if (isDescriptionExpanded) {
                          return cleanedDescription;
                        }
                        
                        return cleanedDescription.substring(0, characterLimit) + '...';
                      })()}
                    </p>
                    {cleanPlainText(dealer.description || '').length > 600 && (
                      <button
                        type="button"
                        className="text-primary hover:underline mt-2 font-medium text-sm"
                        onClick={() => setIsDescriptionExpanded(!isDescriptionExpanded)}
                        data-testid="button-read-more-description"
                      >
                        {isDescriptionExpanded ? 'Read Less' : 'Read More'}
                      </button>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Inventory Section - Compact horizontal scroll */}
              {inventoryData && inventoryData.vehicles && inventoryData.vehicles.length > 0 && (
                <Card style={{ backgroundColor: '#FFFFFF', borderColor: '#E8ECF0' }}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-lg">{verticalLabel} Inventory</CardTitle>
                        <CardDescription>
                          {inventoryData.total} {inventoryData.total === 1 ? 'vehicle' : 'vehicles'} available
                        </CardDescription>
                      </div>
                      <Link href={`/${vertical}/search?dealerId=${id}`}>
                        <Button variant="outline" size="sm" data-testid="button-view-all-inventory">
                          View All
                          <ChevronRight className="w-4 h-4 ml-1" />
                        </Button>
                      </Link>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="flex gap-3 overflow-x-auto pb-2 -mx-2 px-2 scrollbar-thin">
                      {inventoryData.vehicles.slice(0, 6).map((vehicle) => (
                        <Link 
                          key={vehicle.id} 
                          href={`/${vertical}/vehicle/${vehicle.id}`}
                          className="flex-shrink-0 w-48 group"
                        >
                          <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-muted mb-2">
                            {vehicle.imageUrls?.[0] ? (
                              <img
                                src={vehicle.imageUrls[0]}
                                alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                loading="lazy"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                                No image
                              </div>
                            )}
                            {vehicle.condition === 'new' && (
                              <Badge className="absolute top-1.5 left-1.5 bg-green-500 text-white text-xs">New</Badge>
                            )}
                          </div>
                          <div className="space-y-0.5">
                            <p className="text-sm font-medium line-clamp-1 group-hover:text-primary transition-colors">
                              {vehicle.year} {vehicle.make} {vehicle.model}
                            </p>
                            {vehicle.advertisedPrice && (
                              <p className="text-sm font-bold text-primary">
                                ${Number(vehicle.advertisedPrice).toLocaleString()}
                              </p>
                            )}
                          </div>
                        </Link>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {isInventoryLoading && (
                <Card style={{ backgroundColor: '#FFFFFF', borderColor: '#E8ECF0' }}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-lg">{verticalLabel} Inventory</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-0">
                    <div className="flex gap-3 overflow-x-auto pb-2">
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="flex-shrink-0 w-48">
                          <div className="aspect-[4/3] bg-muted rounded-lg animate-pulse mb-2" />
                          <div className="h-4 bg-muted rounded animate-pulse w-3/4 mb-1" />
                          <div className="h-4 bg-muted rounded animate-pulse w-1/2" />
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {!isInventoryLoading && (!inventoryData?.vehicles || inventoryData.vehicles.length === 0) && (
                <Card style={{ backgroundColor: '#FFFFFF', borderColor: '#E8ECF0' }}>
                  <CardContent className="py-8 text-center">
                    <Package className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
                    <h3 className="font-semibold mb-1">No Vehicles Listed</h3>
                    <p className="text-muted-foreground text-sm mb-3">
                      This dealer doesn't have any {verticalLabel.toLowerCase()} listed at the moment.
                    </p>
                    <Link href={`/${vertical}/search`}>
                      <Button variant="outline" size="sm">
                        Browse All {verticalLabel}
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>

      </div>
      
      <Footer />
      <BackToTop />
    </>
  );
}
