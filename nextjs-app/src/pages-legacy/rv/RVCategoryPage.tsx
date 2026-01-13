import { useEffect } from "react";
import { useParams, useLocation } from "wouter";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import BreadcrumbNav from "@/components/BreadcrumbNav";
import { ArrowRight, ArrowLeft, CheckCircle2 } from "lucide-react";

// Import images
import motorizedRvImage from '@assets/motorized-hero.webp';
import towableRvImage from '@assets/stock_images/travel_trailer_towab_c006907c.jpg';
import parkModelImage from '@assets/stock_images/park_model_rv_resort_4c9e94f0.jpg';
import camperVanImage from '@assets/stock_images/camper_van_class_b_r_623ab63a.jpg';
import fifthWheelImage from '@assets/stock_images/fifth_wheel_rv_campi_e95c132d.jpg';

interface SubType {
  id: string;
  title: string;
  description: string;
  features: string[];
  priceRange: string;
  bestFor: string;
  imageUrl?: string;
}

interface CategoryData {
  title: string;
  description: string;
  heroImage: string;
  subTypes: SubType[];
}

const categoryData: Record<string, CategoryData> = {
  motorized: {
    title: "Motorized RVs",
    description: "Self-contained motorhomes that combine living quarters with a driving vehicle. Perfect for those who want an all-in-one travel solution.",
    heroImage: motorizedRvImage,
    subTypes: [
      {
        id: "class-a",
        title: "Class A Motorhomes",
        description: "The largest and most luxurious motorhomes, built on a commercial bus or truck chassis with a flat front and distinctive bus-like appearance.",
        features: [
          "30-45 feet in length",
          "Spacious living areas with slide-outs",
          "Full-size appliances and amenities",
          "Powerful diesel or gas engines",
          "Towing capacity for vehicles"
        ],
        priceRange: "$100,000 - $500,000+",
        bestFor: "Full-time RVers, luxury travelers, and those wanting maximum space and amenities"
      },
      {
        id: "class-b",
        title: "Class B Motorhomes (Camper Vans)",
        description: "Compact and versatile, built on a van chassis. Easy to drive and park, perfect for spontaneous adventures.",
        features: [
          "16-24 feet in length",
          "Better fuel economy",
          "Easy to drive and park",
          "Stealth camping capability",
          "Ideal for couples or solo travelers"
        ],
        priceRange: "$60,000 - $200,000",
        bestFor: "Weekend warriors, urban travelers, and those wanting maneuverability"
      },
      {
        id: "class-c",
        title: "Class C Motorhomes",
        description: "Mid-sized motorhomes built on a truck or van chassis, featuring a distinctive cab-over sleeping area.",
        features: [
          "20-33 feet in length",
          "Sleeping capacity for 6-8 people",
          "Family-friendly layout",
          "Good fuel economy vs Class A",
          "Easier to drive than Class A"
        ],
        priceRange: "$50,000 - $200,000",
        bestFor: "Families, first-time RVers, and budget-conscious travelers"
      },
      {
        id: "super-c",
        title: "Super C Motorhomes",
        description: "Heavy-duty Class C motorhomes built on a commercial truck chassis, offering enhanced towing capacity and durability.",
        features: [
          "26-45 feet in length",
          "Heavy-duty chassis",
          "Superior towing capacity",
          "Diesel engine power",
          "Luxury amenities"
        ],
        priceRange: "$150,000 - $400,000+",
        bestFor: "Those needing extra towing capacity and wanting Class A luxury in a Class C format"
      }
    ]
  },
  towable: {
    title: "Towable RVs",
    description: "RVs designed to be towed by a separate vehicle, offering flexibility and variety for every camping style.",
    heroImage: towableRvImage,
    subTypes: [
      {
        id: "travel-trailer",
        title: "Travel Trailers",
        description: "The most popular type of RV, offering affordability and variety in sizes and floor plans.",
        features: [
          "10-40 feet in length",
          "Towed by SUV or truck",
          "Wide variety of floor plans",
          "Most affordable option",
          "Lightweight to ultra-luxury options"
        ],
        priceRange: "$15,000 - $100,000",
        bestFor: "Budget-conscious campers, families, and those with existing tow vehicles"
      },
      {
        id: "fifth-wheel",
        title: "Fifth Wheel Trailers",
        description: "Spacious towable RVs that attach to a truck bed, offering residential-style living with enhanced stability.",
        features: [
          "20-45 feet in length",
          "Two-level floor plans",
          "Bi-level living space",
          "Superior stability while towing",
          "Residential-sized amenities"
        ],
        priceRange: "$30,000 - $200,000+",
        bestFor: "Full-time RVers, couples, and those wanting maximum space in a towable"
      },
      {
        id: "toy-hauler",
        title: "Toy Hauler RVs",
        description: "RVs with a built-in garage for motorcycles, ATVs, or other recreational vehicles.",
        features: [
          "Available in travel trailer and fifth wheel",
          "Built-in garage with ramp",
          "Convertible living/garage space",
          "Heavy-duty construction",
          "Ideal for adventure gear"
        ],
        priceRange: "$25,000 - $150,000+",
        bestFor: "Adventure enthusiasts, motorcyclists, and outdoor sports lovers"
      },
      {
        id: "pop-up",
        title: "Pop-Up Campers",
        description: "Lightweight, collapsible trailers that expand when parked, perfect for entry-level camping.",
        features: [
          "8-16 feet collapsed",
          "Lightweight (1,000-3,000 lbs)",
          "Towable by most vehicles",
          "Easy to store",
          "Budget-friendly"
        ],
        priceRange: "$5,000 - $25,000",
        bestFor: "First-time campers, families with young children, and budget travelers"
      },
      {
        id: "teardrop",
        title: "Teardrop Trailers",
        description: "Ultra-compact, aerodynamic trailers with a distinctive teardrop shape, perfect for minimalist camping.",
        features: [
          "8-12 feet in length",
          "Ultra-lightweight",
          "Great fuel economy",
          "Easy to tow and maneuver",
          "Cozy sleeping quarters"
        ],
        priceRange: "$10,000 - $40,000",
        bestFor: "Solo travelers, couples, and minimalist campers"
      }
    ]
  },
  "park-model": {
    title: "Destination Trailers",
    description: "Spacious, residential-style RVs designed for extended stays in one location, offering home-like comfort.",
    heroImage: parkModelImage,
    subTypes: [
      {
        id: "destination-trailer",
        title: "Destination Trailers",
        description: "Large travel trailers designed for seasonal or long-term placement at campgrounds and RV parks.",
        features: [
          "35-45 feet in length",
          "Residential-style amenities",
          "Large slide-outs",
          "Full-size appliances",
          "Designed for stationary use"
        ],
        priceRange: "$30,000 - $100,000",
        bestFor: "Seasonal campers, snowbirds, and vacation property seekers"
      },
      {
        id: "park-model",
        title: "Park Model RVs",
        description: "Small, transportable homes designed to be permanently or semi-permanently sited in RV parks or campgrounds.",
        features: [
          "Up to 400 square feet",
          "Residential construction",
          "Full kitchens and bathrooms",
          "Front porch/deck ready",
          "Permanent site hookups"
        ],
        priceRange: "$40,000 - $150,000",
        bestFor: "Retirement living, vacation homes, and full-time park residents"
      }
    ]
  },
  "camper-van": {
    title: "Camper Vans",
    description: "Compact, nimble vehicles perfect for urban adventures and off-road exploration.",
    heroImage: camperVanImage,
    subTypes: [
      {
        id: "class-b",
        title: "Class B Camper Vans",
        description: "Factory-built camper vans with professional conversions, offering all the essentials in a compact package.",
        features: [
          "Standard van size",
          "Professional build quality",
          "Stealth capabilities",
          "Good fuel economy",
          "Easy parking and driving"
        ],
        priceRange: "$60,000 - $200,000",
        bestFor: "Solo travelers, couples, and urban explorers"
      },
      {
        id: "conversion-van",
        title: "DIY Conversion Vans",
        description: "Custom-built camper vans converted from cargo vans, offering personalized layouts and features.",
        features: [
          "Customizable layouts",
          "Budget-friendly option",
          "Unique designs",
          "Growing community",
          "Personal touch"
        ],
        priceRange: "$20,000 - $100,000",
        bestFor: "DIY enthusiasts, budget travelers, and those wanting custom features"
      }
    ]
  },
  "fifth-wheel": {
    title: "Fifth Wheel Trailers",
    description: "Premium towable RVs with spacious interiors and luxury features, perfect for extended travel.",
    heroImage: fifthWheelImage,
    subTypes: [
      {
        id: "standard",
        title: "Standard Fifth Wheels",
        description: "Traditional fifth wheel trailers offering great space and comfort for extended trips.",
        features: [
          "25-40 feet in length",
          "Bi-level design",
          "Multiple slide-outs",
          "Residential features",
          "Superior towing stability"
        ],
        priceRange: "$30,000 - $150,000",
        bestFor: "Full-timers, extended travelers, and those wanting home-like comfort"
      },
      {
        id: "luxury",
        title: "Luxury Fifth Wheels",
        description: "High-end fifth wheels with premium finishes, upgraded appliances, and luxury amenities.",
        features: [
          "35-45 feet in length",
          "High-end materials",
          "Smart home technology",
          "Washer/dryer ready",
          "Luxury bathrooms"
        ],
        priceRange: "$100,000 - $200,000+",
        bestFor: "Luxury travelers, full-time RVers wanting the best, and those with larger budgets"
      },
      {
        id: "toy-hauler-fifth",
        title: "Fifth Wheel Toy Haulers",
        description: "Fifth wheels with built-in garages for transporting motorcycles, ATVs, and recreational equipment.",
        features: [
          "30-45 feet in length",
          "Large garage space",
          "Heavy-duty construction",
          "Convertible spaces",
          "Extra fuel capacity"
        ],
        priceRange: "$50,000 - $200,000",
        bestFor: "Adventure seekers, motorcycle enthusiasts, and outdoor sport lovers"
      }
    ]
  }
};

export default function RVCategoryPage() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const category = params.category || '';
  
  const data = categoryData[category];

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  if (!data) {
    return (
      <div className="min-h-screen flex flex-col bg-white dark:bg-background">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-4xl font-bold mb-4">Category Not Found</h1>
            <Button onClick={() => setLocation('/explore')}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Explore
            </Button>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background">
      {/* Hero Section */}
      <section className="relative w-full h-[320px] md:h-[420px] overflow-hidden">
        <div className="absolute inset-0">
          <img 
            src={data.heroImage} 
            alt={data.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/20 to-black/40"></div>
        </div>

        <div className="relative z-10 h-full flex flex-col justify-center max-w-screen-2xl mx-auto px-4 md:px-[10%] text-center">
          <Button
            variant="ghost"
            onClick={() => setLocation('/explore')}
            className="mb-6 text-white hover:bg-white/10"
            data-testid="button-back-explore"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Explore
          </Button>
          
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold uppercase tracking-wide text-white mb-4" style={{ textShadow: '0 2px 4px rgba(0,0,0,0.8), 0 4px 8px rgba(0,0,0,0.6), 0 1px 2px rgba(0,0,0,0.9)' }} data-testid="category-title">
            {data.title}
          </h1>
          <p className="text-lg md:text-xl text-white/90 max-w-3xl mx-auto" style={{ textShadow: '0 2px 4px rgba(0,0,0,0.8), 0 4px 8px rgba(0,0,0,0.5)' }}>
            {data.description}
          </p>
        </div>
      </section>

      {/* Sub-Types Section */}
      <section className="py-6">
        <div className="max-w-screen-2xl mx-auto px-4 md:px-[10%]">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-3">Explore Types</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Each type offers unique advantages. Learn about the different options to find your perfect match.
            </p>
          </div>

          <div className="space-y-8">
            {data.subTypes.map((subType, index) => (
              <Card 
                key={subType.id}
                className="overflow-hidden hover-elevate transition-all"
                data-testid={`subtype-${subType.id}`}
              >
                <div className="grid md:grid-cols-3 gap-0">
                  {/* Content */}
                  <div className="md:col-span-2 p-8">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <CardTitle className="text-2xl md:text-3xl mb-2">{subType.title}</CardTitle>
                        <Badge variant="secondary" className="mb-4">{subType.priceRange}</Badge>
                      </div>
                    </div>
                    
                    <p className="text-muted-foreground mb-6">{subType.description}</p>

                    <div className="grid md:grid-cols-2 gap-6 mb-6">
                      <div>
                        <h4 className="font-semibold mb-3 flex items-center gap-2">
                          <CheckCircle2 className="w-5 h-5 text-primary" />
                          Key Features
                        </h4>
                        <ul className="space-y-2">
                          {subType.features.map((feature, i) => (
                            <li key={i} className="text-sm text-muted-foreground flex items-start gap-2">
                              <span className="text-primary mt-1">•</span>
                              <span>{feature}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <h4 className="font-semibold mb-3">Best For</h4>
                        <p className="text-sm text-muted-foreground">{subType.bestFor}</p>
                      </div>
                    </div>

                    <Button 
                      onClick={() => setLocation(`/search?type=${subType.id}`)}
                      data-testid={`button-search-${subType.id}`}
                    >
                      Search {subType.title}
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>

                  {/* Image placeholder - would use actual images if available */}
                  <div className="md:col-span-1 relative h-64 md:h-auto bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center">
                    <div className="text-center p-8">
                      <div className="text-6xl mb-2">{index + 1}</div>
                      <p className="text-sm text-muted-foreground">View Details</p>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="py-6 bg-muted/20">
        <div className="max-w-4xl mx-auto px-4 md:px-[10%] text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Ready to Find Your {data.title}?
          </h2>
          <p className="text-lg text-muted-foreground mb-8">
            Browse our complete inventory of {data.title.toLowerCase()} from trusted dealers nationwide
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Button 
              size="lg"
              onClick={() => setLocation(`/search?category=${category}`)}
              data-testid="button-search-category"
            >
              View All {data.title}
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
            <Button 
              size="lg"
              variant="outline"
              onClick={() => setLocation('/explore')}
              data-testid="button-back-bottom"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Explore Other Types
            </Button>
          </div>
        </div>
      </section>

      <Footer />
      <BackToTop />
    </div>
  );
}
