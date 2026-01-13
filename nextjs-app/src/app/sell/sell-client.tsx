"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSearch } from "@/lib/router-adapter";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  CheckCircle,
  Star,
  TrendingUp,
  Camera,
  Clock,
  Shield,
  Award,
  Zap,
  FileText,
  Users,
  ChevronRight,
  BadgeCheck,
  Home,
  Search as SearchIcon,
  FileCheck
} from "lucide-react";

const verticalContent: Record<string, { singular: string; plural: string; description: string }> = {
  rv: { singular: 'RV', plural: 'RVs', description: 'RV' },
  boat: { singular: 'Boat', plural: 'Boats', description: 'boat' },
  cycle: { singular: 'Motorcycle', plural: 'Motorcycles', description: 'motorcycle' },
  atv: { singular: 'ATV', plural: 'ATVs', description: 'ATV' },
  auto: { singular: 'Vehicle', plural: 'RVs, boats, motorcycles, ATVs, cars, and snowmobiles', description: 'vehicle' },
  snowmobile: { singular: 'Snowmobile', plural: 'Snowmobiles', description: 'snowmobile' },
};

// Package definitions based on the provided image structure
const packages = [
  {
    id: "starter",
    name: "Starter",
    tagline: "Essential listing package",
    price: 49,
    color: "default",
    popular: false,
    features: [
      { icon: Camera, text: "Upload up to 10 photos", included: true },
      { icon: Clock, text: "Listing live for 30 days", included: true },
      { icon: FileText, text: "Basic listing details", included: true },
      { icon: SearchIcon, text: "Appears in search results", included: true },
      { icon: null, text: "Video upload", included: false },
      { icon: null, text: "Homepage placement", included: false },
      { icon: null, text: "Verified vehicle badge", included: false }
    ]
  },
  {
    id: "premium",
    name: "Premium",
    tagline: "Elevate your listing",
    price: 99,
    color: "default",
    popular: false,
    features: [
      { icon: Camera, text: "Upload up to 30 photos", included: true },
      { icon: Clock, text: "Listing live for 60 days", included: true },
      { icon: FileText, text: "Enhanced listing details", included: true },
      { icon: SearchIcon, text: "Priority in search results", included: true },
      { icon: Zap, text: "Add a video", included: true },
      { icon: null, text: "Homepage placement", included: false },
      { icon: null, text: "Verified vehicle badge", included: false }
    ]
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "3x the exposure",
    price: 199,
    color: "primary",
    popular: true,
    badge: "Most Popular",
    features: [
      { icon: Camera, text: "Upload up to 75 photos", included: true },
      { icon: Clock, text: "Listing live for 180 days (6 months)", included: true },
      { icon: Home, text: "Highlighted on homepage", included: true },
      { icon: SearchIcon, text: "Featured in search results", included: true },
      { icon: Zap, text: "Add a video", included: true },
      { icon: TrendingUp, text: "Boosted visibility", included: true },
      { icon: null, text: "Verified vehicle badge", included: false }
    ]
  },
  {
    id: "elite",
    name: "Elite",
    tagline: "Maximum exposure",
    price: 349,
    color: "default",
    popular: false,
    features: [
      { icon: Star, text: "7-Day premium homepage placement", included: true },
      { icon: FileCheck, text: "Complete vehicle history report", included: true },
      { icon: BadgeCheck, text: "VIN verification & special badge", included: true },
      { icon: Camera, text: "Unlimited photos", included: true },
      { icon: Zap, text: "Add a video", included: true },
      { icon: Clock, text: "Runs until sold", included: true },
      { icon: Award, text: "Priority support", included: true }
    ]
  }
];

const getDealerExchangeAddon = (description: string) => ({
  name: "Dealer Exchange Access",
  price: 99,
  description: `Get your ${description} in front of hundreds of dealers who can make competitive offers`,
  features: [
    "Broadcast to 500+ verified dealers",
    "Receive multiple competitive offers",
    "View dealer ratings and reviews",
    "Secure offer management dashboard",
    "No obligation to accept any offer"
  ]
});

import DynamicMainHero from "@/components/DynamicMainHero";
import { VERTICAL_LIST, VerticalIcon, type VerticalSlug } from "@/components/VerticalIcons";

export default function SellYourVehicle() {
  const router = useRouter();
  const { toast } = useToast();
  const searchString = useSearch();
  const [selectedPackage, setSelectedPackage] = useState<string | null>(null);
  const [dealerExchangeEnabled, setDealerExchangeEnabled] = useState(false);
  const [selectedVertical, setSelectedVertical] = useState<string | null>(null);
  const [showSelectionError, setShowSelectionError] = useState(false);

  // Check if vertical was passed in URL
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(searchString);
      const urlVertical = searchParams.get('vertical');
      if (urlVertical && verticalContent[urlVertical]) {
        setSelectedVertical(urlVertical);
      }
    }
  }, [searchString]);

  const content = selectedVertical ? verticalContent[selectedVertical] : null;
  const dealerExchangeAddon = getDealerExchangeAddon(content?.description || 'vehicle');

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  const handleGetStarted = (packageId: string) => {
    if (!selectedVertical) {
      setShowSelectionError(true);
      document.getElementById('vehicle-selector')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    setSelectedPackage(packageId);
    // Navigate to listing creation flow with selected vertical
    router.push(`/create-listing?package=${packageId}&vertical=${selectedVertical}`);
  };

  const getTotalPrice = () => {
    if (!selectedPackage) return 0;
    const pkg = packages.find(p => p.id === selectedPackage);
    const basePrice = pkg?.price || 0;
    const addonPrice = dealerExchangeEnabled ? dealerExchangeAddon.price : 0;
    return basePrice + addonPrice;
  };

  return (
    <div className="min-h-screen bg-white dark:bg-background">
      <DynamicMainHero
        pageSlug="sell"
        fallbackTitle="Sell Today, Hassle-Free"
        fallbackSubtitle="List in 5 minutes on our secure marketplace."
        fallbackBadgeText="Private Seller"
        fallbackButtonText="Get Started"
        fallbackButtonAction="#vehicle-selector"
      />

      {/* Vehicle Type Selector */}
      <section id="vehicle-selector" className="max-w-screen-2xl mx-auto px-4 py-12 scroll-mt-24">
        <div className="text-center mb-8">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">What Are You Selling?</h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Select your vehicle type to get started
          </p>
          {showSelectionError && (
            <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg max-w-xl mx-auto animate-in fade-in slide-in-from-top-2">
              <p className="text-yellow-700 font-semibold">
                Please select a vehicle type below before choosing a package
              </p>
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 max-w-4xl mx-auto">
          {VERTICAL_LIST.map((v) => (
            <Card
              key={v.slug}
              onClick={() => {
                setSelectedVertical(v.slug);
                setShowSelectionError(false);
              }}
              className={`cursor-pointer hover-elevate transition-all ${
                selectedVertical === v.slug
                  ? 'ring-2 ring-primary border-primary shadow-lg'
                  : 'hover:border-primary/50'
              }`}
              data-testid={`card-vehicle-type-${v.slug}`}
            >
              <CardContent className="p-4 flex flex-col items-center text-center">
                <div className="w-16 h-16 mb-3 flex items-center justify-center">
                  <VerticalIcon vertical={v.slug} size="xl" />
                </div>
                <span className="font-medium text-sm">{v.label}</span>
                {selectedVertical === v.slug && (
                  <CheckCircle className="w-5 h-5 text-primary mt-2" />
                )}
              </CardContent>
            </Card>
          ))}
        </div>
        {selectedVertical && (
          <div className="text-center mt-6">
            <Button
              size="lg"
              onClick={() => document.getElementById('packages')?.scrollIntoView({ behavior: 'smooth' })}
              data-testid="button-continue-to-packages"
            >
              Continue to Packages
              <ChevronRight className="ml-2 w-4 h-4" />
            </Button>
          </div>
        )}
      </section>

      <div className="max-w-screen-2xl mx-auto px-4 py-12 space-y-16">
        {/* Why Sell on Searchshop */}
        <section>
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Why Sell Your {content?.singular || 'Vehicle'} Here?</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Everything you need for a fast, safe, and profitable sale
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            <Card data-testid="card-tool-0">
              <CardHeader>
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <Clock className="w-6 h-6 text-primary" />
                </div>
                <CardTitle>Easy to list in 5 minutes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  4 simple steps and your {content?.description || 'vehicle'} is listed for sale. Our dedicated Support team is here to help.
                </p>
              </CardContent>
            </Card>

            <Card data-testid="card-tool-1">
              <CardHeader>
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <Shield className="w-6 h-6 text-primary" />
                </div>
                <CardTitle>Fraud protection</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  We work hard to detect and reduce fraud — giving you smarter tools to stay safe.
                </p>
              </CardContent>
            </Card>

            <Card data-testid="card-tool-2">
              <CardHeader>
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <Users className="w-6 h-6 text-primary" />
                </div>
                <CardTitle>Interested buyers</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  Chat with buyers in our message center — built with features to help keep your conversations safer.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Powerful Selling Tools */}
        <section>
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Powerful Selling Tools</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Professional features designed to help you sell faster and for the best price
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            <Card data-testid="card-feature-0">
              <CardHeader>
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <BadgeCheck className="w-6 h-6 text-primary" />
                </div>
                <CardTitle>Verified Vehicle Badge</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  Attract serious buyers when your vehicle details have been checked and verified.
                </p>
              </CardContent>
            </Card>

            <Card data-testid="card-feature-1">
              <CardHeader>
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <Home className="w-6 h-6 text-primary" />
                </div>
                <CardTitle>Homepage & Search Placement</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  Get more visibility on your {content?.description || 'vehicle'} for sale as shoppers visit Searchshop.
                </p>
              </CardContent>
            </Card>

            <Card data-testid="card-feature-2">
              <CardHeader>
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <FileCheck className="w-6 h-6 text-primary" />
                </div>
                <CardTitle>Complete Vehicle History Report</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground">
                  Sell your {content?.description || 'vehicle'} faster by adding a detailed vehicle history report.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Packages */}
        <section id="packages">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Choose Your Listing Package</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Select the package that best fits your selling goals. All packages include our core listing features.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {packages.map((pkg, index) => (
              <Card 
                key={pkg.id}
                className={`relative ${pkg.popular ? 'border-primary shadow-lg' : ''}`}
                data-testid={`card-package-${index}`}
              >
                {pkg.badge && (
                  <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                    <Badge className="bg-primary text-primary-foreground px-4 py-1">
                      {pkg.badge}
                    </Badge>
                  </div>
                )}
                <CardHeader className="text-center pb-4">
                  <div className="mb-2">
                    <div className="text-sm font-medium text-muted-foreground mb-1">{pkg.tagline}</div>
                    <CardTitle className="text-2xl">{pkg.name}</CardTitle>
                  </div>
                  <div className="mb-4">
                    <div className="text-4xl font-bold">${pkg.price}</div>
                    <div className="text-sm text-muted-foreground">one-time fee</div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {pkg.features.map((feature, featureIndex) => (
                    <div 
                      key={featureIndex} 
                      className={`flex items-start gap-3 ${!feature.included ? 'opacity-40' : ''}`}
                    >
                      {feature.included ? (
                        <CheckCircle className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                      ) : (
                        <div className="w-5 h-5 rounded-full border-2 border-muted-foreground/30 flex-shrink-0 mt-0.5" />
                      )}
                      <span className="text-sm">{feature.text}</span>
                    </div>
                  ))}
                </CardContent>
                <CardFooter>
                  <Button 
                    className="w-full"
                    variant={pkg.popular ? "default" : "outline"}
                    onClick={() => handleGetStarted(pkg.id)}
                    data-testid={`button-select-${pkg.id}`}
                  >
                    Get Started
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </section>

        {/* Dealer Exchange Add-On */}
        <section className="bg-muted/20 -mx-4 px-4 py-6 md:mx-0 md:rounded-lg">
          <div className="max-w-4xl mx-auto">
            <Card className="border-2">
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <Users className="w-6 h-6 text-primary flex-shrink-0" />
                      <CardTitle className="text-2xl whitespace-nowrap">{dealerExchangeAddon.name}</CardTitle>
                      <Badge variant="secondary">Add-On</Badge>
                    </div>
                    <CardDescription className="text-base">
                      {dealerExchangeAddon.description}
                    </CardDescription>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="text-3xl font-bold">+${dealerExchangeAddon.price}</div>
                    <div className="text-sm text-muted-foreground">one-time fee</div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-4 mb-6">
                  {dealerExchangeAddon.features.map((feature, index) => (
                    <div key={index} className="flex items-start gap-2">
                      <CheckCircle className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                      <span className="text-sm">{feature}</span>
                    </div>
                  ))}
                </div>
                <div className="bg-primary/5 p-4 rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    <strong>How it works:</strong> Once your listing is live, it will be broadcast to our network of verified dealers. 
                    Interested dealers can submit offers directly through the platform. You'll receive notifications and can review all offers 
                    in your seller dashboard. Accept the best offer or continue with your private sale listing.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* How It Works */}
        <section>
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">How It Works</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Create your listing in minutes and start receiving inquiries from qualified buyers
            </p>
          </div>

          <div className="max-w-4xl mx-auto space-y-8">
            <div className="flex gap-6" data-testid="step-0">
              <div className="flex-shrink-0">
                <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold">
                  1
                </div>
              </div>
              <div>
                <h3 className="text-xl font-bold mb-2">Choose Your Package</h3>
                <p className="text-muted-foreground">
                  Select the listing package that best fits your needs and budget. Optionally add Dealer Exchange Access to get offers from dealers.
                </p>
              </div>
            </div>

            <div className="flex gap-6" data-testid="step-1">
              <div className="flex-shrink-0">
                <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold">
                  2
                </div>
              </div>
              <div>
                <h3 className="text-xl font-bold mb-2">Create Your Listing</h3>
                <p className="text-muted-foreground">
                  Add your {content?.description || 'vehicle'} details, upload photos, set your price, and describe your vehicle. Our guided process makes it easy.
                </p>
              </div>
            </div>

            <div className="flex gap-6" data-testid="step-2">
              <div className="flex-shrink-0">
                <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold">
                  3
                </div>
              </div>
              <div>
                <h3 className="text-xl font-bold mb-2">Complete Secure Payment</h3>
                <p className="text-muted-foreground">
                  Pay for your selected package using our secure payment system. Your listing goes live immediately after payment.
                </p>
              </div>
            </div>

            <div className="flex gap-6" data-testid="step-3">
              <div className="flex-shrink-0">
                <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold">
                  4
                </div>
              </div>
              <div>
                <h3 className="text-xl font-bold mb-2">Manage Inquiries & Offers</h3>
                <p className="text-muted-foreground">
                  Receive buyer inquiries and dealer offers (if you added Dealer Exchange). Review, respond, and manage everything from your dashboard.
                </p>
              </div>
            </div>

            <div className="flex gap-6" data-testid="step-4">
              <div className="flex-shrink-0">
                <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xl font-bold">
                  5
                </div>
              </div>
              <div>
                <h3 className="text-xl font-bold mb-2">Close the Sale</h3>
                <p className="text-muted-foreground">
                  Connect with your buyer, finalize the details, and complete the transaction. We provide guidance every step of the way.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Why Choose Searchshop */}
        <section className="bg-muted/20 -mx-4 px-4 py-6 md:mx-0 md:rounded-lg">
          <div className="max-w-5xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-bold text-center mb-12">Why Sell on Searchshop?</h2>
            
            <div className="grid md:grid-cols-3 gap-6">
              <Card data-testid="card-benefit-0">
                <CardHeader>
                  <TrendingUp className="w-12 h-12 text-primary mb-4" />
                  <CardTitle>Massive Audience</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">
                    Over 2 million monthly visitors actively searching for {content?.plural || 'vehicles'} to buy
                  </p>
                </CardContent>
              </Card>

              <Card data-testid="card-benefit-1">
                <CardHeader>
                  <Shield className="w-12 h-12 text-primary mb-4" />
                  <CardTitle>Safe & Secure</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">
                    Buyer verification, secure messaging, and fraud protection built-in
                  </p>
                </CardContent>
              </Card>

              <Card data-testid="card-benefit-2">
                <CardHeader>
                  <Award className="w-12 h-12 text-primary mb-4" />
                  <CardTitle>Sell Faster</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">
                    {content?.plural || 'Vehicles'} sell 40% faster on Searchshop compared to other platforms
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="text-center bg-primary/5 -mx-4 px-4 py-6 md:mx-0 md:rounded-lg">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to List Your {content?.singular || 'Vehicle'}?</h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            Join thousands of successful sellers. Choose your package and create your listing today.
          </p>
          <Button 
            size="lg" 
            className="text-lg px-8"
            onClick={() => document.getElementById('packages')?.scrollIntoView({ behavior: 'smooth' })}
            data-testid="button-choose-package-footer"
          >
            Choose Your Package
          </Button>
        </section>
      </div>
      <Footer />
      <BackToTop />
    </div>
  );
}
