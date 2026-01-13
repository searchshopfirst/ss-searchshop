import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { useVertical } from "@/hooks/useVertical";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import { AdZone } from "@/components/AdZone";
import { FAQStructuredData } from "@/components/VehicleStructuredData";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  DollarSign,
  FileText,
  Search,
  Users,
  Wrench,
  Shield,
  ClipboardCheck,
  TrendingUp,
  BookOpen,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Sparkles
} from "lucide-react";
export default function BuyersGuide() {
  const [, setLocation] = useLocation();
  const { vertical, verticalConfig } = useVertical();
  const pillsContainerRef = useRef<HTMLDivElement>(null);

  // Scroll pills left/right
  const scrollPills = (direction: 'left' | 'right') => {
    if (pillsContainerRef.current) {
      const scrollAmount = 200;
      pillsContainerRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  // Set white background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  const sections = [
    { id: "before-you-buy", title: "Before You Buy", icon: BookOpen },
    { id: "choosing-type", title: "Choose the Right Type", icon: Search },
    { id: "key-features", title: "Key Features", icon: CheckCircle2 },
    { id: "buying-process", title: "Buying Process", icon: FileText },
    { id: "inspection", title: "Inspection Checklist", icon: ClipboardCheck },
    { id: "financing", title: "Financing & Insurance", icon: DollarSign },
    { id: "after-purchase", title: "After Purchase", icon: Wrench },
    { id: "mistakes", title: "Avoid Mistakes", icon: AlertTriangle }
  ];

  const rvTypes = [
    {
      name: "Class A Motorhomes",
      best: "Full-time living, luxury travelers",
      price: "$100K - $500K+",
      link: `/${vertical}/search?rvType=class-a-motorhome`
    },
    {
      name: "Class B Camper Vans",
      best: "Solo/couples, urban adventures",
      price: "$60K - $200K",
      link: `/${vertical}/search?rvType=class-b-motorhome`
    },
    {
      name: "Class C Motorhomes",
      best: "Families, first-time buyers",
      price: "$50K - $200K",
      link: `/${vertical}/search?rvType=class-c-motorhome`
    },
    {
      name: "Travel Trailers",
      best: "Budget-conscious, flexibility",
      price: "$15K - $100K",
      link: `/${vertical}/search?rvType=travel-trailer`
    },
    {
      name: "Fifth Wheels",
      best: "Full-timers, spacious living",
      price: "$30K - $200K+",
      link: `/${vertical}/search?rvType=fifth-wheel`
    }
  ];

  const inspectionPoints = [
    { category: "Exterior", items: ["Roof condition and seals", "Body for dents, rust, or damage", "Windows and seals", "Awning operation", "Tire age and tread depth", "Slide-out seals and operation"] },
    { category: "Interior", items: ["Water damage (ceiling, walls, floors)", "Appliance functionality", "Plumbing (check for leaks)", "Electrical systems", "HVAC system", "Slide-out mechanisms"] },
    { category: "Mechanical", items: ["Engine condition (motorized)", "Transmission performance", "Brake system", "Generator operation", "Battery condition", "Towing equipment (towables)"] },
    { category: "Systems", items: ["Water heater", "Furnace", "Air conditioning", "Propane system", "Fresh/gray/black water tanks", "Shore power and inverter"] }
  ];

  const commonMistakes = [
    {
      title: "Buying Too Big or Too Small",
      description: "Many first-time buyers overestimate or underestimate their needs. Consider your typical travel style, number of travelers, and storage requirements.",
      tip: "Rent different sizes before buying to test what works for you."
    },
    {
      title: "Ignoring Weight Limits",
      description: "Exceeding GVWR (Gross Vehicle Weight Rating) is dangerous and illegal. Factor in cargo, water, fuel, and passengers.",
      tip: "Leave 20% buffer below maximum capacity for safety and flexibility."
    },
    {
      title: "Skipping Professional Inspection",
      description: "Hidden issues like water damage, structural problems, or mechanical failures can cost thousands to repair.",
      tip: "Invest $300-$500 in a professional RV inspection - it's worth it."
    },
    {
      title: "Underestimating Total Costs",
      description: "Beyond purchase price, budget for insurance, maintenance, storage, campground fees, fuel, and repairs.",
      tip: "Plan for 10-15% of purchase price annually in ongoing costs."
    },
    {
      title: "Not Test Driving Thoroughly",
      description: "A quick spin around the lot isn't enough. Test highway driving, backing up, and parking.",
      tip: "Drive on highways, hills, and practice backing into spaces."
    },
    {
      title: "Buying on Emotion Alone",
      description: "Falling in love with the look without considering practical needs leads to regret.",
      tip: "Make a checklist of must-haves and deal-breakers before shopping."
    }
  ];

  const faqItems = [
    {
      question: `What type of ${verticalConfig?.name || 'RV'} is best for beginners?`,
      answer: `For beginners, we recommend starting with a smaller, easier to handle ${verticalConfig?.name || 'RV'} type. Consider your travel style, towing capacity, and budget when making your decision.`
    },
    {
      question: `How much does a ${verticalConfig?.name || 'RV'} typically cost?`,
      answer: `${verticalConfig?.plural || 'RVs'} range widely in price from $15,000 for basic models to over $500,000 for luxury options. Used ${verticalConfig?.plural || 'RVs'} offer excellent value for budget-conscious buyers.`
    },
    {
      question: `What should I look for when inspecting a used ${verticalConfig?.name || 'RV'}?`,
      answer: `Key inspection points include: roof condition and seals, water damage signs, electrical systems, plumbing, appliance functionality, tire condition, and structural integrity.`
    },
    {
      question: `How do I finance a ${verticalConfig?.name || 'RV'} purchase?`,
      answer: `${verticalConfig?.plural || 'RVs'} can be financed through banks, credit unions, or dealer financing. Terms typically range from 5-20 years depending on the loan amount and your credit.`
    }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background">
      <FAQStructuredData faqs={faqItems} pageId={`${vertical}-buyers-guide`} />

      <HeroAdSection>
        <AdZone zoneKey={`${vertical}-buyers-guide-top-banner`} className="w-full" />
      </HeroAdSection>

      {/* Quick Navigation - Sticky Pills */}
      <section className="sticky top-[60px] z-40 py-3 border-b bg-background/95 backdrop-blur-sm shadow-sm">
        <div className="w-full max-w-[1800px] mx-auto px-4 md:px-[10%]">
          {/* Mobile: horizontal scroll */}
          <div 
            ref={pillsContainerRef}
            className="md:hidden overflow-x-auto" 
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', WebkitOverflowScrolling: 'touch' }}
          >
            <div className="flex gap-2 w-max">
              {sections.map((section) => (
                <button
                  key={section.id}
                  onClick={() => document.getElementById(section.id)?.scrollIntoView({ behavior: 'smooth' })}
                  data-testid={`nav-${section.id}`}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-full bg-white dark:bg-muted border border-border shadow-sm text-muted-foreground hover:text-primary hover:border-primary/50 hover:shadow-md transition-all whitespace-nowrap"
                >
                  <section.icon className="w-3.5 h-3.5 text-primary" />
                  <span>{section.title}</span>
                </button>
              ))}
            </div>
          </div>
          {/* Desktop: wrapped/stacked pills */}
          <div className="hidden md:flex flex-wrap justify-center gap-2">
            {sections.map((section) => (
              <button
                key={section.id}
                onClick={() => document.getElementById(section.id)?.scrollIntoView({ behavior: 'smooth' })}
                data-testid={`nav-${section.id}-desktop`}
                className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-full bg-white dark:bg-muted border border-border shadow-sm text-muted-foreground hover:text-primary hover:border-primary/50 hover:shadow-md transition-all whitespace-nowrap"
              >
                <section.icon className="w-4 h-4 text-primary" />
                <span>{section.title}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="w-full max-w-[1800px] mx-auto px-4 md:px-[10%] py-6">
        
        {/* Before You Buy */}
        <section id="before-you-buy" className="mb-16 scroll-mt-32">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
              <BookOpen className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold">Before You Buy</h2>
          </div>

          
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Determine Your RV Lifestyle</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Weekend Warrior</h4>
                    <p className="text-sm text-muted-foreground">2-4 trips per month, local destinations</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Extended Traveler</h4>
                    <p className="text-sm text-muted-foreground">Weeks or months on the road annually</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Full-Timer</h4>
                    <p className="text-sm text-muted-foreground">Living in your RV year-round</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calculator className="w-5 h-5" />
                  Budget Planning
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Accordion type="single" collapsible>
                  <AccordionItem value="purchase">
                    <AccordionTrigger>Purchase Price Considerations</AccordionTrigger>
                    <AccordionContent className="space-y-2">
                      <p>Consider your total budget including:</p>
                      <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                        <li>Down payment (typically 10-20%)</li>
                        <li>Loan amount and monthly payments</li>
                        <li>Sales tax and registration fees</li>
                        <li>Initial setup and accessories</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="ongoing">
                    <AccordionTrigger>Ongoing Costs</AccordionTrigger>
                    <AccordionContent className="space-y-2">
                      <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                        <li>Insurance: $1,000-$4,000/year</li>
                        <li>Storage: $50-$500/month</li>
                        <li>Maintenance: $500-$2,000/year</li>
                        <li>Campground fees: $30-$100/night</li>
                        <li>Fuel costs (varies greatly)</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="financing">
                    <AccordionTrigger>Financing Options</AccordionTrigger>
                    <AccordionContent className="space-y-2">
                      <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                        <li>RV-specific loans (10-20 year terms)</li>
                        <li>Credit union financing (often best rates)</li>
                        <li>Dealer financing (convenient but compare rates)</li>
                        <li>Home equity loans (for homeowners)</li>
                        <li>Get pre-approved before shopping</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>New vs. Used RVs</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-semibold mb-3 text-green-600 dark:text-green-400">✓ New RV Advantages</h4>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                        <span>Full manufacturer warranty</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                        <span>Latest features and technology</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                        <span>Customization options</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                        <span>No hidden issues or wear</span>
                      </li>
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold mb-3 text-green-600 dark:text-green-400">✓ Used RV Advantages</h4>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                        <span>30-50% lower price</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                        <span>Less depreciation</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                        <span>Often includes accessories</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                        <span>Immediate availability</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Ad Zone - Buyer's Guide Middle */}
        <div className="py-6 flex justify-center">
          <AdZone zoneKey="buyers-guide-middle" />
        </div>

        {/* Choose the Right Type */}
        <section id="choosing-type" className="mb-16 scroll-mt-32">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
              <Search className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold">Choose the Right Type</h2>
          </div>

          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Popular RV Types Comparison</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {rvTypes.map((type) => (
                  <div key={type.name} className="flex items-center justify-between p-4 border rounded-lg hover-elevate">
                    <div className="flex-1">
                      <h4 className="font-semibold mb-1">{type.name}</h4>
                      <p className="text-sm text-muted-foreground mb-1">Best for: {type.best}</p>
                      <Badge variant="secondary">{type.price}</Badge>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setLocation(type.link)}
                    >
                      Shop Now
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                ))}
              </div>
              <div className="mt-6 text-center">
                <Button onClick={() => setLocation(`/${vertical}/explore`)} data-testid="button-explore-all-types">
                  Explore All RV Types
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Key Considerations</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <h4 className="font-semibold">Size & Space</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• Length (parking, storage, maneuverability)</li>
                    <li>• Height (clearance for bridges, parking)</li>
                    <li>• Living space per traveler</li>
                    <li>• Storage capacity</li>
                  </ul>
                </div>
                <div className="space-y-3">
                  <h4 className="font-semibold">Towing & Driving</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• Vehicle towing capacity (for towables)</li>
                    <li>• Comfort level driving large vehicles</li>
                    <li>• Fuel economy considerations</li>
                    <li>• License requirements</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

        </section>

        {/* Key Features to Consider */}
        <section id="key-features" className="mb-16 scroll-mt-32">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold">Key Features to Consider</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Floor Plans & Layout</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-semibold mb-2">Sleeping Arrangements</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Master bedroom location (front vs rear)</li>
                    <li>• Bunk beds for kids</li>
                    <li>• Convertible dinette/sofa</li>
                    <li>• Privacy for multiple sleepers</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Living Space</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Slide-outs for extra room</li>
                    <li>• Open concept vs separated areas</li>
                    <li>• Indoor/outdoor living flow</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Kitchen & Bathroom</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-semibold mb-2">Kitchen Amenities</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Refrigerator size and type</li>
                    <li>• Stove/oven configuration</li>
                    <li>• Counter space</li>
                    <li>• Pantry storage</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Bathroom Features</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Shower size and type</li>
                    <li>• Toilet style (porcelain vs cassette)</li>
                    <li>• Vanity and storage</li>
                    <li>• Full vs half bath</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Storage Solutions</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Pass-through storage for long items</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Basement storage in larger units</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Overhead cabinets and closets</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Outdoor storage compartments</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Bike racks or toy storage</span>
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Technology & Power</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Solar panel capability or installed</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Battery capacity and type</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Generator power and fuel type</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Inverter for AC power off-grid</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>WiFi/cellular booster compatibility</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Buying Process */}
        <section id="buying-process" className="mb-16 scroll-mt-32">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
              <FileText className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold">Buying Process</h2>
          </div>

          <Card>
            <CardContent className="pt-6">
              <div className="space-y-6">
                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">1</div>
                  <div>
                    <h4 className="font-semibold mb-2">Research & Compare</h4>
                    <p className="text-sm text-muted-foreground mb-2">Browse online listings, read reviews, and visit RV shows to see models in person.</p>
                    <Button variant="outline" size="sm" onClick={() => setLocation(`/${vertical}/search`)}>
                      Search Dealer Inventory
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">2</div>
                  <div>
                    <h4 className="font-semibold mb-2">Get Pre-Approved for Financing</h4>
                    <p className="text-sm text-muted-foreground">Know your budget and strengthen your negotiating position.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">3</div>
                  <div>
                    <h4 className="font-semibold mb-2">Visit Dealerships & Test Drive</h4>
                    <p className="text-sm text-muted-foreground mb-2">Test drive thoroughly - highway, hills, backing up, and parking. Check all systems.</p>
                    <Button variant="outline" size="sm" onClick={() => setLocation(`/${vertical}/dealers`)}>
                      Find Dealers Near You
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">4</div>
                  <div>
                    <h4 className="font-semibold mb-2">Professional Inspection</h4>
                    <p className="text-sm text-muted-foreground">Especially important for used RVs. Invest $300-$500 in a thorough inspection.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">5</div>
                  <div>
                    <h4 className="font-semibold mb-2">Negotiate the Price</h4>
                    <p className="text-sm text-muted-foreground">Research market values, be prepared to walk away, and consider total cost including fees.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">6</div>
                  <div>
                    <h4 className="font-semibold mb-2">Complete Paperwork</h4>
                    <p className="text-sm text-muted-foreground">Review all documents carefully: bill of sale, title, warranty info, and loan paperwork.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">7</div>
                  <div>
                    <h4 className="font-semibold mb-2">Delivery & Walk-Through</h4>
                    <p className="text-sm text-muted-foreground">Get a comprehensive demonstration of all systems and features. Take notes and ask questions.</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Inspection Checklist */}
        <section id="inspection" className="mb-16 scroll-mt-32">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
              <ClipboardCheck className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold">Pre-Purchase Inspection Checklist</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {inspectionPoints.map((section) => (
              <Card key={section.category}>
                <CardHeader>
                  <CardTitle>{section.category}</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2">
                    {section.items.map((item, index) => (
                      <li key={index} className="flex items-start gap-2 text-sm">
                        <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="mt-6 bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900">
            <CardContent className="pt-6">
              <div className="flex gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold mb-2 text-amber-900 dark:text-amber-100">Red Flags to Watch For</h4>
                  <ul className="text-sm space-y-1 text-amber-800 dark:text-amber-200">
                    <li>• Water stains on ceilings, walls, or floors</li>
                    <li>• Soft spots in flooring (indicates water damage)</li>
                    <li>• Musty or moldy odors</li>
                    <li>• Visible rust on frame or undercarriage</li>
                    <li>• Cracked or separating seals</li>
                    <li>• Appliances or systems that don't work</li>
                    <li>• Uneven tire wear or aged tires (over 6 years)</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Financing & Insurance */}
        <section id="financing" className="mb-16 scroll-mt-32">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
              <DollarSign className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold">Financing & Insurance</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Financing Tips</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Loan Terms</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• 10-20 year terms available</li>
                    <li>• Longer terms = lower monthly payment, more interest</li>
                    <li>• Consider 20% down payment for best rates</li>
                    <li>• Used RVs may have shorter maximum terms</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Where to Get Financing</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Credit unions (often best rates)</li>
                    <li>• Banks and online lenders</li>
                    <li>• Dealer financing (convenient)</li>
                    <li>• Compare at least 3 offers</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Insurance Considerations</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Coverage Types</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Liability (required)</li>
                    <li>• Collision and comprehensive</li>
                    <li>• Personal belongings coverage</li>
                    <li>• Total loss replacement</li>
                    <li>• Roadside assistance</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Cost Factors</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• RV value and age</li>
                    <li>• Full-time vs recreational use</li>
                    <li>• Your driving record</li>
                    <li>• Deductible amount</li>
                    <li>• Storage location</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* After Purchase */}
        <section id="after-purchase" className="mb-16 scroll-mt-32">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
              <Wrench className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold">After Purchase</h2>
          </div>

          <Card>
            <CardContent className="pt-6">
              <Accordion type="single" collapsible>
                <AccordionItem value="registration">
                  <AccordionTrigger>Registration & Licensing</AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li>• Register in your state within 30 days</li>
                      <li>• Obtain proper license plates</li>
                      <li>• Check if special driver's license required</li>
                      <li>• Keep registration documents in RV</li>
                    </ul>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="storage">
                  <AccordionTrigger>Storage Solutions</AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li>• Covered storage protects from weather</li>
                      <li>• Outdoor storage is most affordable</li>
                      <li>• Indoor storage best for long-term</li>
                      <li>• Consider security and accessibility</li>
                      <li>• Check HOA/city regulations for home storage</li>
                    </ul>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="maintenance">
                  <AccordionTrigger>Maintenance Schedule</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-4">
                      <div>
                        <h5 className="font-semibold mb-2">Monthly</h5>
                        <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                          <li>• Check tire pressure</li>
                          <li>• Inspect seals and caulking</li>
                          <li>• Test all appliances</li>
                          <li>• Clean roof and check for damage</li>
                        </ul>
                      </div>
                      <div>
                        <h5 className="font-semibold mb-2">Annually</h5>
                        <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                          <li>• Professional inspection</li>
                          <li>• Service generator</li>
                          <li>• Flush water heater</li>
                          <li>• Re-seal roof if needed</li>
                          <li>• Check battery health</li>
                        </ul>
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="accessories">
                  <AccordionTrigger>Essential Accessories</AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li>• Sewer hose and fittings</li>
                      <li>• Water pressure regulator</li>
                      <li>• Surge protector (30/50 amp)</li>
                      <li>• Leveling blocks or jacks</li>
                      <li>• Wheel chocks</li>
                      <li>• First aid kit and fire extinguisher</li>
                      <li>• Tool kit for basic repairs</li>
                    </ul>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </CardContent>
          </Card>
        </section>

        {/* Common Mistakes to Avoid */}
        <section id="mistakes" className="mb-16 scroll-mt-32">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold">Common Mistakes to Avoid</h2>
          </div>

          <div className="grid gap-6">
            {commonMistakes.map((mistake, index) => (
              <Card key={index}>
                <CardHeader>
                  <CardTitle className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-1" />
                    <span>{mistake.title}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground mb-3">{mistake.description}</p>
                  <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900 rounded-lg p-3">
                    <p className="text-sm font-semibold text-green-900 dark:text-green-100 mb-1">✓ Pro Tip:</p>
                    <p className="text-sm text-green-800 dark:text-green-200">{mistake.tip}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Ad Zone - Buyer's Guide Bottom */}
        <div className="py-6 flex justify-center">
          <AdZone zoneKey="buyers-guide-bottom" />
        </div>

        {/* Final CTA */}
        <section className="text-center py-6 bg-gradient-to-b from-muted/30 to-background rounded-xl">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to Find Your Perfect RV?</h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            Browse our complete inventory of RVs from trusted dealers nationwide.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Button onClick={() => setLocation(`/${vertical}/search`)} data-testid="button-search-final">
              Start Your {verticalConfig?.name || 'RV'} Search
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
          </div>
        </section>
      </div>

      <Footer />
      <BackToTop />
    </div>
  );
}
