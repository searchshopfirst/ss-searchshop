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
  const vertical = 'boat';
  const verticalConfig = getVerticalConfig(vertical);
  const pillsContainerRef = useRef<HTMLDivElement>(null);

  // Set white background and document title
  useEffect(() => {
    document.body.style.background = 'white';
    document.title = `Complete ${verticalConfig?.plural || 'Boats'} Buyers Guide | SearchShop`;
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

  const boatTypes = [
    {
      name: "Deck Boats",
      best: "Families, day cruising, watersports",
      price: "$30K - $100K",
      link: `/${vertical}/search?boatType=deck-boat`
    },
    {
      name: "Pontoon Boats",
      best: "Leisure cruising, entertaining, fishing",
      price: "$20K - $80K",
      link: `/${vertical}/search?boatType=pontoon`
    },
    {
      name: "Bowriders",
      best: "Watersports, family fun, versatility",
      price: "$25K - $120K",
      link: `/${vertical}/search?boatType=bowrider`
    },
    {
      name: "Cruisers",
      best: "Extended trips, overnight stays, comfort",
      price: "$50K - $500K+",
      link: `/${vertical}/search?boatType=cruiser`
    },
    {
      name: "Center Consoles",
      best: "Fishing, offshore adventures, speed",
      price: "$40K - $400K+",
      link: `/${vertical}/search?boatType=center-console`
    }
  ];

  const inspectionPoints = [
    { category: "Hull & Structure", items: ["Hull integrity (cracks, blisters, osmosis)", "Gelcoat condition and stress cracks", "Transom soundness (especially outboards)", "Deck hardware and fittings secure", "Through-hull fittings and seacocks", "Keel and rudder condition"] },
    { category: "Engine & Propulsion", items: ["Engine hours and maintenance records", "Compression test results", "Oil condition and leaks", "Cooling system condition", "Propeller damage or wear", "Steering system responsiveness", "Outdrive or lower unit condition"] },
    { category: "Electrical & Electronics", items: ["Battery condition and charging system", "Navigation electronics functionality", "VHF radio operation", "Bilge pump(s) operation", "Shore power and inverter", "Wiring condition and corrosion", "All lights and switches working"] },
    { category: "Safety & Systems", items: ["Bilge cleanliness (signs of leaks)", "Fire suppression system", "Required safety equipment present", "Freshwater system and holding tanks", "Head (toilet) operation", "Fuel system integrity", "Gas detection system (if equipped)"] }
  ];

  const commonMistakes = [
    {
      title: "Ignoring Hull Condition",
      description: "Many buyers focus on cosmetics and overlook critical hull issues. Blisters, soft spots, and stress cracks can cost tens of thousands to repair.",
      tip: "Always hire a certified marine surveyor for used boats, especially fiberglass hulls."
    },
    {
      title: "Not Checking Engine Hours",
      description: "Engine hours are like mileage on a car. High hours without proper maintenance records can mean expensive engine work soon.",
      tip: "Research typical engine life for the model. Request maintenance logs and compression tests."
    },
    {
      title: "Underestimating Ongoing Costs",
      description: "The rule of thumb: budget 10% of boat value annually for maintenance, plus marina fees, insurance, winterization, and fuel.",
      tip: "Factor in all costs before buying: dockage, storage, maintenance, insurance, and fuel."
    },
    {
      title: "Skipping the Sea Trial",
      description: "Boats can look perfect at the dock but have serious issues on the water. Engine problems, steering issues, or leaks may only show under way.",
      tip: "Always insist on a comprehensive sea trial in various conditions before purchasing."
    },
    {
      title: "Buying the Wrong Boat Type",
      description: "Buying a fishing boat when you want to cruise, or an offshore boat for lake use, leads to disappointment and costly changes.",
      tip: "Be honest about your primary use. Rent different types first to understand what you really need."
    },
    {
      title: "Overlooking Trailer Condition",
      description: "For trailerable boats, a damaged or inadequate trailer can be a safety hazard and expensive to replace.",
      tip: "Inspect trailer bearings, tires, lights, and ensure it's rated for the boat's weight."
    }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background">
      <DynamicMainHero
        pageSlug={`${vertical}-buyers-guide`}
        fallbackTitle={`Complete ${verticalConfig?.plural || 'Boats'} Buyers Guide`}
        fallbackSubtitle={verticalConfig?.content.buyersGuideIntro || 'Everything you need to know before buying your dream boat. From choosing the right type to finalizing the purchase, we\'ve got you covered.'}
        fallbackBadgeText="Scout Guides"
        fallbackBadgeVariant="scout"
        fallbackButtonText={`Start Your ${verticalConfig?.name || 'Boat'} Search`}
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
        <section id="before-you-buy" className="mb-16 scroll-mt-40">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
              <BookOpen className="w-6 h-6 text-primary" />
            </div>
            <h2 className="text-3xl md:text-4xl font-bold">Before You Buy</h2>
          </div>
          
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Determine Your Boating Lifestyle</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-3 gap-4">
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Weekend Boater</h4>
                    <p className="text-sm text-muted-foreground">Day trips and weekend outings on local waters</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Seasonal Cruiser</h4>
                    <p className="text-sm text-muted-foreground">Extended trips and coastal cruising during boating season</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Liveaboard</h4>
                    <p className="text-sm text-muted-foreground">Living aboard your boat year-round or seasonally</p>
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
                        <li>Trailer and towing equipment (if applicable)</li>
                        <li>Safety gear and initial accessories</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="ongoing">
                    <AccordionTrigger>Ongoing Costs</AccordionTrigger>
                    <AccordionContent className="space-y-2">
                      <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                        <li>Insurance: $300-$1,500/year (varies by boat size/type)</li>
                        <li>Marina fees/docking: $100-$500+/month</li>
                        <li>Winterization and storage: $500-$3,000/year</li>
                        <li>Maintenance and repairs: 10% of boat value annually</li>
                        <li>Fuel costs (varies by usage and engine type)</li>
                        <li>Registration and licensing: $50-$500/year</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="financing">
                    <AccordionTrigger>Financing Options</AccordionTrigger>
                    <AccordionContent className="space-y-2">
                      <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                        <li>Marine-specific loans (10-20 year terms)</li>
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
                <CardTitle>New vs. Used Boats</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-semibold mb-3 text-green-600 dark:text-green-400">✓ New Boat Advantages</h4>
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
                    <h4 className="font-semibold mb-3 text-green-600 dark:text-green-400">✓ Used Boat Advantages</h4>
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
              <CardTitle>Popular Boat Types Comparison</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {boatTypes.map((type) => (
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
                  Explore All Boat Types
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
                  <h4 className="font-semibold">Size & Capacity</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• Length overall (LOA) for docking and trailering</li>
                    <li>• Beam width (storage and water access)</li>
                    <li>• Draft depth (shallow vs deep water capability)</li>
                    <li>• Passenger capacity and sleeping berths</li>
                  </ul>
                </div>
                <div className="space-y-3">
                  <h4 className="font-semibold">Intended Use</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• Primary activities (fishing, cruising, watersports)</li>
                    <li>• Water type (freshwater, saltwater, offshore)</li>
                    <li>• Trailerable vs keep at marina</li>
                    <li>• Boating experience level required</li>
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
                <CardTitle>Cabin Layout & Deck Plan</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-semibold mb-2">Sleeping Berths</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• V-berth in bow (forward cabin)</li>
                    <li>• Mid-cabin berth configuration</li>
                    <li>• Convertible dinette or salon seating</li>
                    <li>• Number of staterooms for privacy</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Deck & Cockpit</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Helm position and visibility</li>
                    <li>• Cockpit seating and entertainment area</li>
                    <li>• Swim platform and water access</li>
                    <li>• Deck space for moving around safely</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Galley & Head</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-semibold mb-2">Galley (Kitchen)</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Marine refrigerator and/or cooler</li>
                    <li>• Stove/burner configuration (electric, propane, or alcohol)</li>
                    <li>• Sink size and freshwater capacity</li>
                    <li>• Counter and prep space</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Head (Bathroom)</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Marine toilet type (manual, electric, or portable)</li>
                    <li>• Shower with sump pump system</li>
                    <li>• Holding tank capacity</li>
                    <li>• Vanity and wet locker storage</li>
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
                    <span>In-floor fish boxes and rod storage</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Anchor locker in bow</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Below-deck storage compartments</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Dry storage for life jackets and safety gear</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Watersports equipment racks</span>
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Marine Electronics & Power</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>GPS/chartplotter and navigation systems</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>VHF radio and communication equipment</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Fish finder and depth sounder</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Battery system (house and starting batteries)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Shore power hookup and battery charger</span>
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
                    <h4 className="font-semibold mb-2">Research & Compare</h4>
                    <p className="text-sm text-muted-foreground mb-2">Browse online listings, read reviews, and visit boat shows to see models in person.</p>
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
                    <p className="text-sm text-muted-foreground">Know your budget and strengthen your negotiating position.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">3</div>
                  <div>
                    <h4 className="font-semibold mb-2">Visit Dealerships & Sea Trial</h4>
                    <p className="text-sm text-muted-foreground mb-2">Take a sea trial in various conditions. Test handling, engine performance, and all onboard systems.</p>
                    <Button variant="outline" size="sm" onClick={() => setLocation(`/${vertical}/dealers`)}>
                      Find Dealers Near You
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">4</div>
                  <div>
                    <h4 className="font-semibold mb-2">Marine Survey</h4>
                    <p className="text-sm text-muted-foreground">Especially important for used boats. Hire a certified marine surveyor ($500-$1,500) for thorough inspection.</p>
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
                    <li>• Hull blisters or soft spots (osmosis/delamination)</li>
                    <li>• Oil in bilge or persistent fuel smell</li>
                    <li>• Excessive engine hours without maintenance records</li>
                    <li>• Cracked transom or stress cracks around hardware</li>
                    <li>• Corroded wiring or wet electrical components</li>
                    <li>• Missing or expired safety equipment</li>
                    <li>• Seller reluctant to allow sea trial or survey</li>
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
                    <li>• 10-20 year terms available</li>
                    <li>• Longer terms = lower monthly payment, more interest</li>
                    <li>• Consider 20% down payment for best rates</li>
                    <li>• Older boats may have shorter maximum terms</li>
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
                    <li>• Liability (required by most states)</li>
                    <li>• Hull coverage (physical damage)</li>
                    <li>• Personal property coverage</li>
                    <li>• Agreed value vs actual cash value</li>
                    <li>• Towing and assistance</li>
                    <li>• Uninsured boater coverage</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Cost Factors</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Boat value, age, and type</li>
                    <li>• Engine horsepower</li>
                    <li>• Navigation area (coastal vs inland)</li>
                    <li>• Your boating experience and safety course completion</li>
                    <li>• Deductible amount</li>
                    <li>• Storage location and security</li>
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
                  <AccordionTrigger>Registration & Documentation</AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li>• Register with your state within 30 days</li>
                      <li>• Obtain registration numbers and display properly</li>
                      <li>• Coast Guard documentation (for boats 26ft+, optional)</li>
                      <li>• Keep proof of ownership and registration onboard</li>
                      <li>• Transfer title properly</li>
                    </ul>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="storage">
                  <AccordionTrigger>Storage & Winterization</AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li>• Marina wet slip for easy access (most expensive)</li>
                      <li>• Dry stack storage at marina (mid-range)</li>
                      <li>• Trailer storage at home or facility</li>
                      <li>• Winterization required in cold climates</li>
                      <li>• Proper cover to protect from UV and weather</li>
                      <li>• Consider security and insurance requirements</li>
                    </ul>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="maintenance">
                  <AccordionTrigger>Maintenance Schedule</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-4">
                      <div>
                        <h5 className="font-semibold mb-2">After Each Use</h5>
                        <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                          <li>• Rinse hull and engine (especially after saltwater)</li>
                          <li>• Check bilge for water/oil</li>
                          <li>• Clean and dry interior</li>
                          <li>• Check all through-hull fittings</li>
                        </ul>
                      </div>
                      <div>
                        <h5 className="font-semibold mb-2">Seasonally/Annually</h5>
                        <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                          <li>• Engine service (oil, filters, spark plugs)</li>
                          <li>• Inspect and service lower unit/outdrive</li>
                          <li>• Bottom paint (for saltwater boats)</li>
                          <li>• Zincs replacement for corrosion protection</li>
                          <li>• Wax hull and clean upholstery</li>
                          <li>• Winterization (if applicable)</li>
                        </ul>
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="accessories">
                  <AccordionTrigger>Essential Safety & Accessories</AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li>• Life jackets/PFDs (Coast Guard approved, one per person)</li>
                      <li>• Fire extinguisher (Coast Guard approved)</li>
                      <li>• Sound signaling device (horn/whistle)</li>
                      <li>• Visual distress signals (flares for offshore)</li>
                      <li>• Anchor with adequate rode</li>
                      <li>• Dock lines and fenders</li>
                      <li>• First aid kit and tool kit</li>
                      <li>• Bilge pump and backup</li>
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
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to Find Your Perfect Boat?</h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            Browse our complete inventory of boats from trusted dealers nationwide, or reach out for personalized guidance.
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
