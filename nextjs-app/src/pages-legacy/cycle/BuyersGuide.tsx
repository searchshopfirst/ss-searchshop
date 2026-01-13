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
  const vertical = 'cycle';
  const verticalConfig = getVerticalConfig(vertical);
  const pillsContainerRef = useRef<HTMLDivElement>(null);

  // Set white background and document title
  useEffect(() => {
    document.body.style.background = 'white';
    document.title = `Complete ${verticalConfig?.plural || 'Motorcycles'} Buyers Guide | SearchShop`;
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

  const cycleTypes = [
    {
      name: "Sport Bikes",
      best: "Speed enthusiasts, track days, performance",
      price: "$8K - $25K",
      link: `/${vertical}/search?cycleType=sport-bike`
    },
    {
      name: "Cruisers",
      best: "Comfort riding, long distances, classic style",
      price: "$7K - $30K",
      link: `/${vertical}/search?cycleType=cruiser`
    },
    {
      name: "Adventure/Dual-Sport",
      best: "Versatility, on/off-road, touring",
      price: "$10K - $25K",
      link: `/${vertical}/search?cycleType=adventure`
    },
    {
      name: "Touring Bikes",
      best: "Long-distance travel, comfort, luggage capacity",
      price: "$15K - $35K",
      link: `/${vertical}/search?cycleType=touring`
    },
    {
      name: "Naked/Standard",
      best: "Beginners, daily commuting, versatility",
      price: "$6K - $15K",
      link: `/${vertical}/search?cycleType=standard`
    }
  ];

  const inspectionPoints = [
    { category: "Frame & Body", items: ["Frame integrity (no cracks or bends)", "Fairings and bodywork condition", "Paint quality and scratches", "Signs of crash damage", "VIN number matches title", "Overall cleanliness and care"] },
    { category: "Engine & Drivetrain", items: ["Engine sound (no knocking or rattling)", "Oil condition and level", "Chain/belt tension and wear", "Clutch operation and feel", "Transmission shifting smoothly", "No fluid leaks underneath"] },
    { category: "Wheels & Tires", items: ["Tire tread depth and age", "Tire pressure and condition", "Wheel bearings (no play)", "Brake pad/rotor condition", "Brake fluid level", "Suspension travel and leaks"] },
    { category: "Electronics & Controls", items: ["All lights functioning", "Horn operation", "Gauges and displays working", "Switches and controls responsive", "Battery charge and age", "Charging system functioning"] }
  ];

  const commonMistakes = [
    {
      title: "Buying Too Powerful for Skill Level",
      description: "New riders starting on high-performance bikes often leads to accidents. A 600cc+ sport bike is not appropriate for beginners.",
      tip: "Start with 300-500cc bikes and work your way up as skills improve."
    },
    {
      title: "Wrong Bike Type for Intended Use",
      description: "Buying a sport bike for long-distance touring or a cruiser for track days won't provide the experience you want.",
      tip: "Match the bike type to your primary riding style and goals."
    },
    {
      title: "Not Budgeting for Riding Gear",
      description: "Quality protective gear (helmet, jacket, gloves, boots, pants) costs $800-$2,000 but is essential for safety.",
      tip: "Budget an additional $1,000-$1,500 for proper gear when buying your first bike."
    },
    {
      title: "Skipping the Test Ride",
      description: "Photos and specs don't show how a bike feels. Ergonomics, reach, and comfort vary greatly between models.",
      tip: "Always test ride before buying. Check comfort, reach to controls, and riding position."
    },
    {
      title: "Not Checking Service Records",
      description: "Motorcycles need regular maintenance. Missing service history may indicate neglect or hidden problems.",
      tip: "Request complete service records and check for regular oil changes and scheduled maintenance."
    },
    {
      title: "Ignoring Seat Height and Weight",
      description: "A bike too tall or heavy for you is dangerous. You should be able to touch the ground with both feet.",
      tip: "Sit on the bike and ensure you can comfortably reach the ground and handle the weight."
    }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background">

      <DynamicMainHero
        pageSlug={`${vertical}-buyers-guide`}
        fallbackTitle={`Complete ${verticalConfig?.plural || 'Motorcycles'} Buyers Guide`}
        fallbackSubtitle={verticalConfig?.content.buyersGuideIntro || 'Everything you need to know before buying your dream motorcycle. From choosing the right type to finalizing the purchase, we\'ve got you covered.'}
        fallbackBadgeText="Scout Guides"
        fallbackBadgeVariant="scout"
        fallbackButtonText={`Start Your ${verticalConfig?.name || 'Motorcycle'} Search`}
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
                <CardTitle>Determine Your Riding Lifestyle</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Daily Commuter</h4>
                    <p className="text-sm text-muted-foreground">Daily transportation to work, errands, city riding</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Weekend Rider</h4>
                    <p className="text-sm text-muted-foreground">Recreational rides, 1-2 times per week, local routes</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Long-Distance Tourer</h4>
                    <p className="text-sm text-muted-foreground">Extended trips, multi-day rides, highway comfort</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Track Enthusiast</h4>
                    <p className="text-sm text-muted-foreground">Performance riding, track days, aggressive cornering</p>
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
                        <li>Motorcycle purchase price</li>
                        <li>Sales tax (varies by state, typically 3-8%)</li>
                        <li>Registration and title fees ($50-$300)</li>
                        <li>Dealer documentation fees ($100-$500)</li>
                        <li>Initial riding gear ($800-$2,000)</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="ongoing">
                    <AccordionTrigger>Ongoing Costs</AccordionTrigger>
                    <AccordionContent className="space-y-2">
                      <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                        <li>Insurance: $200-$2,000/year (varies by bike and rider)</li>
                        <li>Maintenance: $500-$1,500/year (oil, tires, chain, brakes)</li>
                        <li>Fuel: 35-60 MPG (much better than cars)</li>
                        <li>Annual registration: $50-$200</li>
                        <li>Gear replacement: $200-$500/year</li>
                        <li>Storage (if needed): $50-$150/month</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="financing">
                    <AccordionTrigger>Financing Options</AccordionTrigger>
                    <AccordionContent className="space-y-2">
                      <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                        <li>Motorcycle loans (3-7 year terms typical)</li>
                        <li>Credit unions (often best rates, 4-8% APR)</li>
                        <li>Dealer financing (convenient, compare rates)</li>
                        <li>Personal loans (flexible but higher rates)</li>
                        <li>Cash purchase (best value, no interest)</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>New vs. Used Motorcycles</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-semibold mb-3 text-green-600 dark:text-green-400">✓ New Motorcycle Advantages</h4>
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
                    <h4 className="font-semibold mb-3 text-green-600 dark:text-green-400">✓ Used Motorcycle Advantages</h4>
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
              <CardTitle>Popular Motorcycle Types Comparison</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {cycleTypes.map((type) => (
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
                  Explore All Motorcycle Types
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
                  <h4 className="font-semibold">Engine Size & Power</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• Beginners: 250-500cc recommended</li>
                    <li>• Intermediate: 500-750cc comfortable</li>
                    <li>• Experienced: 750cc+ if desired</li>
                    <li>• Consider power delivery (torque vs HP)</li>
                  </ul>
                </div>
                <div className="space-y-3">
                  <h4 className="font-semibold">Riding Position & Ergonomics</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• Upright (Standard, Adventure, Cruiser)</li>
                    <li>• Forward-leaning (Sport, Café Racer)</li>
                    <li>• Feet-forward (Cruiser, Chopper)</li>
                    <li>• Seat height matches your inseam</li>
                  </ul>
                </div>
                <div className="space-y-3">
                  <h4 className="font-semibold">Skill Level Match</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• Beginner-friendly bikes (low power, light)</li>
                    <li>• Forgiving clutch and throttle response</li>
                    <li>• ABS brakes for new riders</li>
                    <li>• Manageable weight when stopped</li>
                  </ul>
                </div>
                <div className="space-y-3">
                  <h4 className="font-semibold">Intended Use</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• Daily commuting (fuel economy, comfort)</li>
                    <li>• Weekend fun (handling, enjoyment)</li>
                    <li>• Long tours (comfort, luggage, range)</li>
                    <li>• Track days (performance, agility)</li>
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
                  <h4 className="font-semibold mb-2">Engine Type</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Inline (smooth, high-revving)</li>
                    <li>• V-Twin (torque, character)</li>
                    <li>• Parallel Twin (balance, efficiency)</li>
                    <li>• Single cylinder (simple, lightweight)</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Power Delivery</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Low-end torque vs high-end power</li>
                    <li>• Throttle response character</li>
                    <li>• Fuel injection vs carburetor</li>
                    <li>• Engine braking behavior</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Safety Features</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-semibold mb-2">Braking Systems</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• ABS (Anti-lock Braking System)</li>
                    <li>• Linked braking systems</li>
                    <li>• Brake disc size and type</li>
                    <li>• Brake pad quality</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Electronic Aids</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Traction control system</li>
                    <li>• Riding modes (Rain, Sport, Eco)</li>
                    <li>• Cornering ABS</li>
                    <li>• Quick shifter (up/down)</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Comfort & Ergonomics</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Seat comfort and height adjustability</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Windscreen protection (touring bikes)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Handlebar position and reach</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Footpeg position and comfort</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Heated grips and seats (optional)</span>
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Technology & Electronics</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>TFT display vs analog gauges</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Bluetooth connectivity</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Smartphone integration and navigation</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>USB charging ports</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>LED lighting and turn signals</span>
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
                    <p className="text-sm text-muted-foreground mb-2">Browse listings online, read reviews, compare specifications, and watch video reviews to narrow down your choices.</p>
                    <Button variant="outline" size="sm" onClick={() => setLocation(`/${vertical}/search`)}>
                      Search Our Inventory
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">2</div>
                  <div>
                    <h4 className="font-semibold mb-2">Get Pre-Approved for Financing</h4>
                    <p className="text-sm text-muted-foreground">Know your budget before shopping. Pre-approval gives you negotiating power and helps you stay within budget.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">3</div>
                  <div>
                    <h4 className="font-semibold mb-2">Visit Dealers & Take Test Rides</h4>
                    <p className="text-sm text-muted-foreground mb-2">Sit on multiple bikes to check ergonomics. Test ride your top choices on varied roads - city streets, highways, and turns. Ensure you're comfortable and confident.</p>
                    <Button variant="outline" size="sm" onClick={() => setLocation(`/${vertical}/dealers`)}>
                      Find Dealers Near You
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">4</div>
                  <div>
                    <h4 className="font-semibold mb-2">Inspect Thoroughly & Check VIN</h4>
                    <p className="text-sm text-muted-foreground">For used bikes, inspect carefully or hire a mechanic ($100-$200). Check VIN against title, verify no salvage title, and run a vehicle history report.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">5</div>
                  <div>
                    <h4 className="font-semibold mb-2">Dealer vs Private Party</h4>
                    <p className="text-sm text-muted-foreground">Dealers offer warranties, financing, and peace of mind but cost more. Private party sales are cheaper but buyer assumes all risk. Choose based on your comfort level and budget.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">6</div>
                  <div>
                    <h4 className="font-semibold mb-2">Negotiate the Price</h4>
                    <p className="text-sm text-muted-foreground">Research market values on NADA, KBB, or CycleTrader. Be prepared to walk away. Factor in all costs: bike, gear, insurance, registration.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">7</div>
                  <div>
                    <h4 className="font-semibold mb-2">Complete Paperwork & Register</h4>
                    <p className="text-sm text-muted-foreground">Review bill of sale, title transfer, loan documents if financing. Register with DMV, get license plates, and obtain insurance before riding.</p>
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
                    <li>• Bent or cracked frame (indicates crash)</li>
                    <li>• Mismatched body panels or paint (accident repair)</li>
                    <li>• Oil leaks or excessive smoke</li>
                    <li>• Strange engine noises (knocking, ticking)</li>
                    <li>• Salvage or rebuilt title</li>
                    <li>• No service records or incomplete history</li>
                    <li>• Worn tires with uneven wear patterns</li>
                    <li>• Seller rushes you or avoids questions</li>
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
                    <li>• Typical terms: 36-72 months</li>
                    <li>• Shorter terms = higher payment, less total interest</li>
                    <li>• 10-20% down payment recommended</li>
                    <li>• Interest rates: 4-12% depending on credit</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Where to Get Financing</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Credit unions (often lowest rates)</li>
                    <li>• Banks and online lenders</li>
                    <li>• Dealer financing (quick, convenient)</li>
                    <li>• Always compare at least 3 offers</li>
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
                    <li>• Liability (required by law)</li>
                    <li>• Collision coverage</li>
                    <li>• Comprehensive (theft, fire, weather)</li>
                    <li>• Uninsured/underinsured motorist</li>
                    <li>• Medical payments coverage</li>
                    <li>• Roadside assistance</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Cost Factors</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Bike type (sport bikes cost more)</li>
                    <li>• Engine size (larger = higher rates)</li>
                    <li>• Your age and riding experience</li>
                    <li>• Driving and claims history</li>
                    <li>• Location and storage security</li>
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
                <AccordionItem value="gear">
                  <AccordionTrigger>Essential Riding Gear (Non-Negotiable)</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-3">
                      <p className="text-sm text-muted-foreground mb-3">Proper protective gear can save your life. Budget $800-$2,000 for quality gear.</p>
                      <ul className="space-y-2 text-sm text-muted-foreground">
                        <li>• <strong>Helmet:</strong> DOT/SNELL certified full-face or modular ($150-$600)</li>
                        <li>• <strong>Jacket:</strong> Abrasion-resistant with armor (shoulders, elbows, back) ($150-$400)</li>
                        <li>• <strong>Gloves:</strong> Full-finger, reinforced palms and knuckles ($50-$150)</li>
                        <li>• <strong>Boots:</strong> Over-ankle, reinforced toe/heel, shift pad ($100-$300)</li>
                        <li>• <strong>Pants:</strong> Armored riding jeans or textile pants ($100-$300)</li>
                        <li>• <strong>Optional:</strong> Back protector, chest protector, airbag vest ($100-$500+)</li>
                      </ul>
                    </div>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="breakin">
                  <AccordionTrigger>Break-In Period (New Motorcycles)</AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li>• Follow manufacturer's break-in recommendations (usually first 500-1,000 miles)</li>
                      <li>• Avoid wide-open throttle and high RPMs</li>
                      <li>• Vary engine speeds, don't cruise at constant RPM</li>
                      <li>• First oil change typically at 500-600 miles</li>
                      <li>• Check chain tension and adjust as needed</li>
                      <li>• Allow engine to warm up before riding</li>
                    </ul>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="training">
                  <AccordionTrigger>Rider Training & Safety Courses</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-3">
                      <p className="text-sm font-semibold">Highly Recommended for ALL Riders:</p>
                      <ul className="space-y-2 text-sm text-muted-foreground">
                        <li>• <strong>MSF Basic RiderCourse:</strong> 2-3 day course for beginners ($150-$400)</li>
                        <li>• <strong>MSF Advanced RiderCourse:</strong> For experienced riders to improve skills</li>
                        <li>• Many states waive riding test if you complete MSF course</li>
                        <li>• Insurance discounts often available for course completion</li>
                        <li>• Learn emergency braking, swerving, slow-speed maneuvering</li>
                        <li>• Practice in safe environment before street riding</li>
                      </ul>
                    </div>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="maintenance">
                  <AccordionTrigger>Maintenance Schedule</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-4">
                      <div>
                        <h5 className="font-semibold mb-2">Weekly/Before Each Ride</h5>
                        <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                          <li>• Check tire pressure and condition</li>
                          <li>• Test all lights and horn</li>
                          <li>• Check for fluid leaks</li>
                          <li>• Inspect chain tension and lubrication</li>
                          <li>• Test brakes (front and rear)</li>
                        </ul>
                      </div>
                      <div>
                        <h5 className="font-semibold mb-2">Every 3,000-6,000 Miles (or Annually)</h5>
                        <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                          <li>• Oil and filter change</li>
                          <li>• Chain clean and lubrication</li>
                          <li>• Brake fluid inspection/replacement</li>
                          <li>• Air filter check/clean</li>
                          <li>• Coolant level and condition</li>
                          <li>• Spark plugs (as needed)</li>
                        </ul>
                      </div>
                      <div>
                        <h5 className="font-semibold mb-2">Major Service (Every 12,000-15,000 Miles)</h5>
                        <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                          <li>• Valve clearance check/adjustment</li>
                          <li>• Fork oil replacement</li>
                          <li>• Complete brake system service</li>
                          <li>• Throttle body synchronization</li>
                        </ul>
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="accessories">
                  <AccordionTrigger>Essential Accessories & Upgrades</AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li>• Disc lock with alarm (anti-theft)</li>
                      <li>• Chain and padlock or covered storage</li>
                      <li>• Tank bag or tail bag for storage</li>
                      <li>• Phone mount and USB charger</li>
                      <li>• Frame sliders (crash protection)</li>
                      <li>• Tire pressure monitoring system</li>
                      <li>• Chain maintenance kit (cleaner, lube, brush)</li>
                      <li>• Basic tool kit and tire repair kit</li>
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
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to Find Your Perfect Motorcycle?</h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            Browse our complete inventory of motorcycles from trusted dealers nationwide, or reach out for personalized guidance.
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
