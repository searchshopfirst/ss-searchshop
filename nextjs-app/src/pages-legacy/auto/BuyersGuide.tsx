import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { getVerticalConfig } from "@/config/verticals";
import BackToTop from "@/components/BackToTop";
import { AdZone } from "@/components/AdZone";
import DynamicMainHero from "@/components/DynamicMainHero";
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
  Sparkles
} from "lucide-react";
export default function BuyersGuide() {
  const [, setLocation] = useLocation();
  const vertical = 'auto';
  const verticalConfig = getVerticalConfig(vertical);
  const pillsContainerRef = useRef<HTMLDivElement>(null);

  // Set white background and document title
  useEffect(() => {
    document.body.style.background = 'white';
    document.title = `Complete ${verticalConfig?.plural || 'Cars'} Buyers Guide | SearchShop`;
    return () => {
      document.body.style.background = '';
    };
  }, [verticalConfig]);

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

  const autoTypes = [
    {
      name: "Sedans",
      best: "Daily driving, fuel efficiency, comfort",
      price: "$20K - $80K",
      link: `/${vertical}/search?autoType=sedan`
    },
    {
      name: "SUVs",
      best: "Family transport, versatility, cargo space",
      price: "$30K - $100K+",
      link: `/${vertical}/search?autoType=suv`
    },
    {
      name: "Trucks",
      best: "Hauling, towing, work capability",
      price: "$25K - $90K",
      link: `/${vertical}/search?autoType=truck`
    },
    {
      name: "Coupes & Sports Cars",
      best: "Performance, style, driving excitement",
      price: "$30K - $200K+",
      link: `/${vertical}/search?autoType=coupe`
    },
    {
      name: "Hatchbacks",
      best: "Versatility, fuel economy, city driving",
      price: "$18K - $45K",
      link: `/${vertical}/search?autoType=hatchback`
    },
    {
      name: "Minivans",
      best: "Maximum passenger and cargo space",
      price: "$30K - $55K",
      link: `/${vertical}/search?autoType=minivan`
    },
    {
      name: "Electric & Hybrid",
      best: "Fuel savings, environmental impact, technology",
      price: "$25K - $150K+",
      link: `/${vertical}/search?autoType=electric`
    }
  ];

  const inspectionPoints = [
    { category: "Exterior", items: ["Paint condition (fading, chips, mismatched panels)", "Body panels for dents, rust, or damage", "All glass (windshield, windows) for cracks or chips", "Headlights, taillights, turn signals operation", "Tire tread depth and even wear", "Wheels for curb damage or bends"] },
    { category: "Interior", items: ["Seat condition and adjustments", "Dashboard controls and gauges", "Climate control (A/C and heat)", "Infotainment system functionality", "Interior wear and odors", "Power windows, locks, mirrors"] },
    { category: "Mechanical", items: ["Engine starts smoothly (no rough idle)", "Transmission shifts properly", "Brake pedal feel and responsiveness", "Suspension (no unusual noises or bouncing)", "Fluid levels and condition (oil, coolant, brake)", "No warning lights on dashboard"] },
    { category: "Technology", items: ["Backup camera and sensors", "Safety features (collision warning, blind spot)", "Connectivity (Bluetooth, CarPlay/Android Auto)", "Navigation system", "Keyless entry and start", "Advanced driver aids functioning"] }
  ];

  const commonMistakes = [
    {
      title: "Not Checking Vehicle History",
      description: "Skipping a Carfax or AutoCheck report can hide accidents, flood damage, or odometer fraud. Previous damage significantly affects value and safety.",
      tip: "Always get a vehicle history report before buying used. Ask for it upfront."
    },
    {
      title: "Skipping the Test Drive",
      description: "A test drive reveals issues with handling, brakes, acceleration, and comfort that you can't see in photos or specs.",
      tip: "Test drive on highways, city streets, and hills. Listen for unusual noises."
    },
    {
      title: "Ignoring Total Cost of Ownership",
      description: "Beyond the sticker price, consider insurance costs, fuel economy, maintenance, and depreciation rates.",
      tip: "Calculate 5-year ownership costs including fuel, insurance, and repairs."
    },
    {
      title: "Buying Based on Emotion",
      description: "Falling in love with appearance or brand without evaluating reliability, practicality, and real needs often leads to regret.",
      tip: "Make a list of must-haves based on your lifestyle before shopping."
    },
    {
      title: "Not Shopping Around for Financing",
      description: "Accepting dealer financing without comparing rates from banks and credit unions can cost thousands in extra interest.",
      tip: "Get pre-approved from 2-3 lenders before visiting dealerships."
    },
    {
      title: "Overlooking Certified Pre-Owned",
      description: "Buying used from private parties saves money but skips warranty and thorough inspection that CPO programs provide.",
      tip: "Compare CPO warranties and benefits - often worth the small premium."
    }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background">

      <DynamicMainHero
        pageSlug={`${vertical}-buyers-guide`}
        fallbackTitle={`Complete ${verticalConfig?.plural || 'Cars'} Buyers Guide`}
        fallbackSubtitle={verticalConfig?.content.buyersGuideIntro || 'Everything you need to know before buying your dream car. From choosing the right type to finalizing the purchase, we\'ve got you covered.'}
        fallbackBadgeText="Scout Guides"
        fallbackBadgeVariant="scout"
        fallbackButtonText={`Start Your ${verticalConfig?.name || 'Auto'} Search`}
        fallbackButtonAction={`/${vertical}/search`}
      />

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
                <CardTitle>Determine Your Driving Lifestyle</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Daily Commuter</h4>
                    <p className="text-sm text-muted-foreground">Fuel efficiency, reliability, comfort for daily driving</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Family Hauler</h4>
                    <p className="text-sm text-muted-foreground">Safety, space, versatility for kids and activities</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Performance Enthusiast</h4>
                    <p className="text-sm text-muted-foreground">Power, handling, driving excitement</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Outdoor Adventurer</h4>
                    <p className="text-sm text-muted-foreground">AWD/4WD, cargo space, towing capability</p>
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
                        <li>Insurance: $800-$2,500/year (varies by coverage, driver, location)</li>
                        <li>Fuel: $1,200-$3,000/year (depends on MPG and driving)</li>
                        <li>Maintenance: $500-$1,200/year (oil changes, tires, brakes)</li>
                        <li>Registration & taxes: $50-$500/year</li>
                        <li>Depreciation: 15-20% first year, 10-15% annually after</li>
                        <li>Parking/tolls: varies by location</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="financing">
                    <AccordionTrigger>Financing Options</AccordionTrigger>
                    <AccordionContent className="space-y-2">
                      <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                        <li>Auto loans (3-7 year terms typical)</li>
                        <li>Credit union financing (often best rates)</li>
                        <li>Manufacturer financing (special promotions, 0% APR offers)</li>
                        <li>Dealer financing (convenient but compare rates)</li>
                        <li>Bank loans (traditional option)</li>
                        <li>Get pre-approved before shopping for negotiation power</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>New vs. Used Vehicles</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-semibold mb-3 text-green-600 dark:text-green-400">✓ New Vehicle Advantages</h4>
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
                    <h4 className="font-semibold mb-3 text-green-600 dark:text-green-400">✓ Used Vehicle Advantages</h4>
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
        <section id="choosing-type" className="mb-16 scroll-mt-40">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
              <Search className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold">Choose the Right Type</h2>
          </div>

          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Popular Auto Types Comparison</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {autoTypes.map((type) => (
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
                  Explore All Auto Types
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
                  <h4 className="font-semibold">Fuel Type & Efficiency</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• Gasoline (most common, widespread availability)</li>
                    <li>• Diesel (better MPG, higher torque for towing)</li>
                    <li>• Hybrid (gas + electric, excellent city MPG)</li>
                    <li>• Plug-in Hybrid (EV range + gas backup)</li>
                    <li>• Full Electric (zero emissions, lowest fuel costs)</li>
                  </ul>
                </div>
                <div className="space-y-3">
                  <h4 className="font-semibold">Space & Capacity</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• Passenger seating (5, 6, 7, or 8 seats)</li>
                    <li>• Cargo space (trunk/hatch volume)</li>
                    <li>• Towing capacity (if needed)</li>
                    <li>• Interior comfort and legroom</li>
                  </ul>
                </div>
                <div className="space-y-3">
                  <h4 className="font-semibold">Safety Ratings</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• NHTSA 5-star crash test ratings</li>
                    <li>• IIHS Top Safety Pick awards</li>
                    <li>• Advanced driver assistance features</li>
                    <li>• Crash avoidance technology</li>
                  </ul>
                </div>
                <div className="space-y-3">
                  <h4 className="font-semibold">Technology Features</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• Infotainment system (Apple CarPlay, Android Auto)</li>
                    <li>• Navigation and connectivity</li>
                    <li>• Premium audio systems</li>
                    <li>• Smartphone integration</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Key Features to Consider */}
        <section id="key-features" className="mb-16 scroll-mt-40">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold">Key Features to Consider</h2>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Engine & Performance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-semibold mb-2">Engine Options</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• 4-cylinder (best fuel economy)</li>
                    <li>• V6 (balanced power and efficiency)</li>
                    <li>• V8 (maximum power, towing)</li>
                    <li>• Turbocharged (power without displacement)</li>
                    <li>• Hybrid/Electric motors</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Fuel Economy</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• EPA city/highway/combined ratings</li>
                    <li>• Real-world MPG expectations</li>
                    <li>• Premium vs regular fuel requirement</li>
                    <li>• EV range (for electric/hybrid)</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Safety Technology</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-semibold mb-2">Active Safety Features</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Forward collision warning/auto braking</li>
                    <li>• Blind spot monitoring</li>
                    <li>• Lane departure warning/keeping</li>
                    <li>• Adaptive cruise control</li>
                    <li>• Rear cross-traffic alert</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Passive Safety</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Multiple airbags (front, side, curtain)</li>
                    <li>• Reinforced safety cage</li>
                    <li>• Crumple zones</li>
                    <li>• Anti-lock brakes (ABS)</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Infotainment & Connectivity</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Touchscreen size and responsiveness</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Apple CarPlay and Android Auto</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Bluetooth connectivity</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Built-in navigation system</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Premium audio system</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>WiFi hotspot capability</span>
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Driver Assistance</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>360-degree camera system</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Parking sensors (front and rear)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Automatic parking assist</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Head-up display (HUD)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Driver attention monitoring</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Night vision systems (luxury models)</span>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Buying Process */}
        <section id="buying-process" className="mb-16 scroll-mt-40">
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
                    <h4 className="font-semibold mb-2">Research & Compare Models</h4>
                    <p className="text-sm text-muted-foreground mb-2">Browse online listings, read professional reviews and owner feedback. Compare specs, reliability ratings, and prices.</p>
                    <Button variant="outline" size="sm" onClick={() => setLocation(`/${vertical}/search`)}>
                      Search Our Inventory
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">2</div>
                  <div>
                    <h4 className="font-semibold mb-2">Check Vehicle History Report</h4>
                    <p className="text-sm text-muted-foreground">For used cars, get Carfax or AutoCheck report to verify no accidents, flood damage, or title issues.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">3</div>
                  <div>
                    <h4 className="font-semibold mb-2">Get Pre-Approved for Financing</h4>
                    <p className="text-sm text-muted-foreground">Shop rates from banks, credit unions, and online lenders. Pre-approval gives you negotiating leverage at dealerships.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">4</div>
                  <div>
                    <h4 className="font-semibold mb-2">Visit Dealers & Test Drive</h4>
                    <p className="text-sm text-muted-foreground mb-2">Test drive on highways, city streets, and hills. Check acceleration, braking, handling, visibility, comfort, and tech features.</p>
                    <Button variant="outline" size="sm" onClick={() => setLocation(`/${vertical}/dealers`)}>
                      Find Dealers Near You
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">5</div>
                  <div>
                    <h4 className="font-semibold mb-2">Determine Trade-In Value</h4>
                    <p className="text-sm text-muted-foreground">If trading in, get multiple quotes from dealers, Carmax, and online buyers like Carvana to maximize value.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">6</div>
                  <div>
                    <h4 className="font-semibold mb-2">Professional Inspection (Used Cars)</h4>
                    <p className="text-sm text-muted-foreground">For used vehicles, have a trusted mechanic inspect for $100-200. Can save thousands by revealing hidden issues.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">7</div>
                  <div>
                    <h4 className="font-semibold mb-2">Negotiate Price & Terms</h4>
                    <p className="text-sm text-muted-foreground">Research fair market value, negotiate out-the-door price (including all fees), and don't rush. Be willing to walk away.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">8</div>
                  <div>
                    <h4 className="font-semibold mb-2">Review & Sign Paperwork</h4>
                    <p className="text-sm text-muted-foreground">Carefully review purchase agreement, loan terms, warranty coverage, and title. Understand all fees before signing.</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Inspection Checklist */}
        <section id="inspection" className="mb-16 scroll-mt-40">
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
                    <li>• Mismatched paint or body panels (possible accident repair)</li>
                    <li>• Rust, especially in wheel wells, undercarriage, or door jambs</li>
                    <li>• Strong odors (smoke, mold, air freshener covering something)</li>
                    <li>• Oil leaks under engine or on driveway</li>
                    <li>• Unusual engine noises (knocking, ticking, squealing)</li>
                    <li>• Warning lights on dashboard</li>
                    <li>• Seller refuses inspection or history report</li>
                    <li>• Overly worn brake pedal or steering wheel (odometer fraud)</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Financing & Insurance */}
        <section id="financing" className="mb-16 scroll-mt-40">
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
                    <li>• 36-72 months typical (3-6 years)</li>
                    <li>• Shorter terms = higher monthly payment, less interest</li>
                    <li>• Longer terms = lower payment, more total interest paid</li>
                    <li>• Try to avoid being "upside down" (owing more than value)</li>
                    <li>• 20% down payment reduces rate and monthly payment</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Where to Get Financing</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Credit unions (typically lowest rates)</li>
                    <li>• Banks and online lenders</li>
                    <li>• Manufacturer financing (0% APR promotions)</li>
                    <li>• Dealer financing (convenient, but compare rates)</li>
                    <li>• Compare at least 3 offers before deciding</li>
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
                    <li>• Liability (required by law in all states)</li>
                    <li>• Collision (damage from accidents)</li>
                    <li>• Comprehensive (theft, vandalism, weather)</li>
                    <li>• Uninsured/underinsured motorist</li>
                    <li>• Gap insurance (for new cars with loans)</li>
                    <li>• Roadside assistance</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Cost Factors</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Vehicle value, age, and safety ratings</li>
                    <li>• Your age, driving record, and credit score</li>
                    <li>• Location and annual mileage</li>
                    <li>• Deductible amount (higher = lower premium)</li>
                    <li>• Bundling with home/renters insurance (discounts)</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* After Purchase */}
        <section id="after-purchase" className="mb-16 scroll-mt-40">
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
                  <AccordionTrigger>Registration & Title Transfer</AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li>• Transfer title at DMV within 30 days (timing varies by state)</li>
                      <li>• Pay registration fees and sales tax</li>
                      <li>• Obtain new license plates (or transfer existing)</li>
                      <li>• Keep registration and insurance documents in vehicle</li>
                      <li>• Update address on registration if you move</li>
                    </ul>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="insurance">
                  <AccordionTrigger>Insurance Requirements</AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li>• Activate insurance before driving off the lot</li>
                      <li>• Minimum liability coverage required by law</li>
                      <li>• Add collision/comprehensive if financing</li>
                      <li>• Consider gap insurance for new cars</li>
                      <li>• Review coverage limits and deductibles</li>
                      <li>• Ask about discounts (multi-car, good driver, safety features)</li>
                    </ul>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="maintenance">
                  <AccordionTrigger>First Maintenance & Break-In Period</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-4">
                      <div>
                        <h5 className="font-semibold mb-2">New Car Break-In (First 500-1,000 Miles)</h5>
                        <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                          <li>• Vary engine speed (avoid constant RPM)</li>
                          <li>• Avoid full-throttle acceleration</li>
                          <li>• Don't exceed 55-65 mph for extended periods</li>
                          <li>• Don't tow or haul heavy loads</li>
                          <li>• Follow manufacturer's break-in recommendations</li>
                        </ul>
                      </div>
                      <div>
                        <h5 className="font-semibold mb-2">Maintenance Schedule</h5>
                        <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                          <li>• First oil change: 3,000-5,000 miles or 3-6 months</li>
                          <li>• Tire rotation: every 5,000-7,500 miles</li>
                          <li>• Check tire pressure monthly</li>
                          <li>• Follow manufacturer's maintenance schedule</li>
                          <li>• Keep all service records for resale value</li>
                        </ul>
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="warranty">
                  <AccordionTrigger>Warranty Coverage Understanding</AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li>• Bumper-to-bumper: 3 years/36,000 miles typical</li>
                      <li>• Powertrain: 5-10 years/60,000-100,000 miles</li>
                      <li>• Read what's covered vs. excluded</li>
                      <li>• Know required maintenance to keep warranty valid</li>
                      <li>• Understand deductibles and claim process</li>
                      <li>• Consider extended warranty carefully (often not worth it)</li>
                      <li>• Certified Pre-Owned includes additional warranty coverage</li>
                    </ul>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </CardContent>
          </Card>
        </section>

        {/* Common Mistakes to Avoid */}
        <section id="mistakes" className="mb-16 scroll-mt-40">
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
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to Find Your Perfect Car?</h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            Browse our complete inventory of vehicles from trusted dealers nationwide, or reach out for personalized guidance on your car-buying journey.
          </p>
          <div className="flex flex-wrap gap-3 justify-center">
            <Button onClick={() => setLocation(`/${vertical}/search`)} data-testid="button-search-final">
              Start Your Search
              <ArrowRight className="w-4 h-4 ml-2" />
            </Button>
            <Button variant="outline" onClick={() => setLocation(`/${vertical}/dealers`)} data-testid="button-dealers-final">
              Find Dealers
            </Button>
            <Button variant="outline" onClick={() => setLocation('/contact')} data-testid="button-contact-final">
              Contact Us
            </Button>
          </div>
        </section>
      </div>

      <BackToTop />
    </div>
  );
}
