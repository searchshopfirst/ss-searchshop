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
  const vertical = 'snowmobile';
  const verticalConfig = getVerticalConfig(vertical);
  const pillsContainerRef = useRef<HTMLDivElement>(null);

  // Set white background and document title
  useEffect(() => {
    document.body.style.background = 'white';
    document.title = `Complete ${verticalConfig?.plural || 'Snowmobiles'} Buyers Guide | SearchShop`;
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

  const snowmobileTypes = [
    {
      name: "Trail/Touring",
      best: "Groomed trails, long-distance riding, comfort",
      price: "$10K - $16K",
      link: `/${vertical}/search?snowmobileType=trail`
    },
    {
      name: "Mountain/Backcountry",
      best: "Deep powder, steep terrain, off-trail riding",
      price: "$12K - $18K",
      link: `/${vertical}/search?snowmobileType=mountain`
    },
    {
      name: "Performance/Sport",
      best: "Speed, racing, aggressive riding, agility",
      price: "$11K - $17K",
      link: `/${vertical}/search?snowmobileType=performance`
    },
    {
      name: "Utility",
      best: "Work tasks, hauling, ice fishing, durability",
      price: "$9K - $14K",
      link: `/${vertical}/search?snowmobileType=crossover`
    },
    {
      name: "Crossover",
      best: "Versatile, trail and off-trail, all-around performance",
      price: "$11K - $16K",
      link: `/${vertical}/search?snowmobileType=crossover`
    }
  ];

  const inspectionPoints = [
    { category: "Chassis & Body", items: ["Tunnel condition (cracks, damage)", "Bulkhead integrity", "Running boards (condition, wear)", "Bodywork (cowling, hood, side panels)", "Frame for bends or damage", "A-arms and steering components"] },
    { category: "Engine & Drive", items: ["Engine hours (if available)", "Drive belt condition and wear", "Chaincase oil level and condition", "Primary and secondary clutches", "Engine compression test", "Coolant system (hoses, clamps)"] },
    { category: "Track & Suspension", items: ["Track condition (tears, missing lugs)", "Track studs (if installed)", "Front and rear shocks", "Skis and carbides", "Suspension springs and bushings", "Track tension and alignment"] },
    { category: "Electronics & Controls", items: ["Gauges and display function", "Headlight and taillight", "Heated grips operation", "Heated seat and visor (if equipped)", "Kill switch and tether", "Electric start and battery"] }
  ];

  const commonMistakes = [
    {
      title: "Buying Wrong Type for Your Terrain",
      description: "A trail sled won't handle deep powder well, and a mountain sled is overkill for groomed trails. Match the sled to where you'll actually ride.",
      tip: "Be honest about where you'll ride 80% of the time and buy for that terrain."
    },
    {
      title: "Not Checking Engine Hours & Maintenance",
      description: "High-hour sleds or those with poor maintenance history can have expensive engine, belt, or clutch issues waiting to happen.",
      tip: "Ask for maintenance records and check engine hours. Avoid sleds with unknown history."
    },
    {
      title: "Underestimating Gear Costs",
      description: "Quality winter riding gear (helmet, suit, boots, gloves) can easily cost $1,500-$3,000 on top of the sled purchase.",
      tip: "Budget at least $2,000 for proper safety gear before buying your sled."
    },
    {
      title: "Choosing Wrong Track Type",
      description: "Track length, lug height, and stud pattern dramatically affect performance. Wrong choice = poor handling for your riding style.",
      tip: "Trail riders need shorter tracks; mountain riders need longer, deeper lugs."
    },
    {
      title: "Ignoring Storage Needs",
      description: "Snowmobiles need dry, secure storage when not in use. Outdoor storage leads to rust, rodent damage, and weathering.",
      tip: "Ensure you have proper storage before buying - or factor rental costs into budget."
    },
    {
      title: "Skipping the Test Ride",
      description: "Every sled handles differently. What looks great sitting still might not feel right once you're riding.",
      tip: "Always test ride before buying - check comfort, handling, and throttle response."
    }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background">
      <DynamicMainHero
        pageSlug={`${vertical}-buyers-guide`}
        fallbackTitle={`Complete ${verticalConfig?.plural || 'Snowmobiles'} Buyers Guide`}
        fallbackSubtitle={verticalConfig?.content.buyersGuideIntro || 'Everything you need to know before buying your dream snowmobile. From choosing the right type to finalizing the purchase, we\'ve got you covered.'}
        fallbackBadgeText="Scout Guides"
        fallbackBadgeVariant="scout"
        fallbackButtonText={`Start Your ${verticalConfig?.name || 'Snowmobile'} Search`}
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
                <CardTitle>Determine Your Riding Style</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Trail Rider</h4>
                    <p className="text-sm text-muted-foreground">Groomed trails, comfort-focused, touring, recreational riding with friends and family</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Mountain Rider</h4>
                    <p className="text-sm text-muted-foreground">Deep powder, steep terrain, backcountry exploration, technical riding</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Utility/Work</h4>
                    <p className="text-sm text-muted-foreground">Ice fishing, property maintenance, hauling gear, work-focused applications</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Performance/Racing</h4>
                    <p className="text-sm text-muted-foreground">High-speed riding, racing, aggressive trail riding, maximum performance</p>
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
                        <li>Essential winter riding gear ($1,500-$3,000)</li>
                        <li>Trailer if needed ($1,000-$5,000)</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="ongoing">
                    <AccordionTrigger>Ongoing Costs</AccordionTrigger>
                    <AccordionContent className="space-y-2">
                      <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                        <li>Insurance: $300-$800/year</li>
                        <li>Registration & trail permits: $150-$400/year</li>
                        <li>Maintenance: $300-$800/year</li>
                        <li>Storage (off-season): $50-$200/month</li>
                        <li>Fuel: $40-$100 per riding day</li>
                        <li>Replacement parts (belt, carbides): $200-$500/year</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="financing">
                    <AccordionTrigger>Financing Options</AccordionTrigger>
                    <AccordionContent className="space-y-2">
                      <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                        <li>Powersports loans (3-7 year terms typical)</li>
                        <li>Credit union financing (often best rates)</li>
                        <li>Dealer financing (convenient but compare rates)</li>
                        <li>Personal loans for older or used sleds</li>
                        <li>Get pre-approved before shopping for best rates</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>New vs. Used Snowmobiles</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-semibold mb-3 text-green-600 dark:text-green-400">✓ New Snowmobile Advantages</h4>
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
                    <h4 className="font-semibold mb-3 text-green-600 dark:text-green-400">✓ Used Snowmobile Advantages</h4>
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
              <CardTitle>Popular Snowmobile Types Comparison</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {snowmobileTypes.map((type) => (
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
                  Explore All Snowmobile Types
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
                  <h4 className="font-semibold">Engine & Performance</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• 2-stroke (lighter, more power) vs 4-stroke (quieter, fuel-efficient)</li>
                    <li>• Engine displacement (600cc, 800cc, 850cc+)</li>
                    <li>• Turbo vs naturally aspirated</li>
                    <li>• Fuel type (premium vs regular gas)</li>
                  </ul>
                </div>
                <div className="space-y-3">
                  <h4 className="font-semibold">Track & Terrain</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• Track length (121" trail vs 155"+ mountain)</li>
                    <li>• Lug height (1" trail vs 3" deep snow)</li>
                    <li>• Riding terrain (groomed trails vs powder)</li>
                    <li>• Climate and snow conditions in your area</li>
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
                <CardTitle>Engine Type & Power</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-semibold mb-2">2-Stroke Engines</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Lighter weight for better performance</li>
                    <li>• Higher power-to-weight ratio</li>
                    <li>• Simpler maintenance, fewer parts</li>
                    <li>• Requires oil mixed with fuel</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">4-Stroke Engines</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Quieter operation</li>
                    <li>• Better fuel economy</li>
                    <li>• Lower emissions</li>
                    <li>• Heavier, more complex</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Track Type & Length</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-semibold mb-2">Trail Tracks (121"-137")</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Shorter for agility on trails</li>
                    <li>• 1"-1.25" lug height</li>
                    <li>• Better cornering and handling</li>
                    <li>• Often studded for ice grip</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Mountain Tracks (153"-175")</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Longer for deep snow flotation</li>
                    <li>• 2.5"-3" lug height for powder</li>
                    <li>• Better climbing ability</li>
                    <li>• Narrower for sidehilling</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Suspension System</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Front suspension (dual A-arm vs single keel)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Rear suspension travel (12"-16"+)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Adjustable shocks (compression, rebound)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Ski stance width (adjustable preferred)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Carbide runners on skis</span>
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Heated Features & Comfort</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Heated grips (high/low settings)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Heated seat option</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Heated visor/shield (anti-fog)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Reverse capability (mechanical or electric)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Electric start and pull-start backup</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Windshield height and quality</span>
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
                    <p className="text-sm text-muted-foreground mb-2">Browse online listings, read reviews, and attend snowmobile shows. Consider seasonality - best deals are often spring/summer.</p>
                    <Button variant="outline" size="sm" onClick={() => setLocation(`/${vertical}/search`)}>
                      Search Our Inventory
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">2</div>
                  <div>
                    <h4 className="font-semibold mb-2">Timing Matters - Best Time to Buy</h4>
                    <p className="text-sm text-muted-foreground">Late spring through summer offers best prices (off-season). Fall prices increase as demand rises. Dealers are motivated to clear inventory before new models arrive.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">3</div>
                  <div>
                    <h4 className="font-semibold mb-2">Dealer vs Private Party</h4>
                    <p className="text-sm text-muted-foreground">Dealers offer warranty options and financing but higher prices. Private sales are cheaper but buyer beware - get maintenance records and inspection.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">4</div>
                  <div>
                    <h4 className="font-semibold mb-2">Test Ride is Critical</h4>
                    <p className="text-sm text-muted-foreground mb-2">Never buy without riding. Check throttle response, handling, braking, and comfort. Test in conditions similar to where you'll ride.</p>
                    <Button variant="outline" size="sm" onClick={() => setLocation(`/${vertical}/dealers`)}>
                      Find Dealers Near You
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">5</div>
                  <div>
                    <h4 className="font-semibold mb-2">Inspection Checklist</h4>
                    <p className="text-sm text-muted-foreground">Check engine hours, track/suspension condition, heated features operation, and clutch/belt wear. Look for signs of abuse or poor maintenance.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">6</div>
                  <div>
                    <h4 className="font-semibold mb-2">Negotiate the Price</h4>
                    <p className="text-sm text-muted-foreground">Research market values, check comparable listings, factor in needed repairs or upgrades. Be prepared to walk away.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">7</div>
                  <div>
                    <h4 className="font-semibold mb-2">Complete Paperwork & Registration</h4>
                    <p className="text-sm text-muted-foreground">Review title, bill of sale, warranty documentation. Register with your state and obtain trail permits for your riding areas.</p>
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
                    <li>• Cracked or damaged tunnel or bulkhead</li>
                    <li>• Excessive wear on track (missing lugs, tears)</li>
                    <li>• Worn carbides or damaged skis</li>
                    <li>• Smoking or hard-to-start engine</li>
                    <li>• Leaking coolant or oil</li>
                    <li>• Non-functioning heated grips or gauges</li>
                    <li>• Rusty or corroded chaincase</li>
                    <li>• No maintenance records or unknown history</li>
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
                    <li>• 3-7 year terms typical for snowmobiles</li>
                    <li>• Shorter terms mean less interest paid overall</li>
                    <li>• 10-20% down payment recommended</li>
                    <li>• Older or used sleds may have shorter maximum terms</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Where to Get Financing</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Credit unions (often best rates for powersports)</li>
                    <li>• Banks and online lenders</li>
                    <li>• Dealer financing (convenient, compare rates)</li>
                    <li>• Get pre-approved before shopping</li>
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
                    <li>• Liability coverage (required in most states)</li>
                    <li>• Collision coverage</li>
                    <li>• Comprehensive (theft, weather damage)</li>
                    <li>• Accessory coverage (custom parts, gear)</li>
                    <li>• Trailer coverage if applicable</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Cost Factors</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Snowmobile value and age</li>
                    <li>• Your experience level and age</li>
                    <li>• Where you ride (off-trail increases risk)</li>
                    <li>• Deductible amount chosen</li>
                    <li>• Storage location (secured vs outdoor)</li>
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
                  <AccordionTrigger>Essential Winter Riding Gear</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-3">
                      <p className="text-sm text-muted-foreground mb-3">Don't skimp on safety gear - quality equipment can save your life.</p>
                      <ul className="space-y-2 text-sm text-muted-foreground">
                        <li>• DOT-approved helmet with breath box ($200-$600)</li>
                        <li>• Insulated snowmobile suit or bibs and jacket ($300-$800)</li>
                        <li>• Winter boots rated for -40°F+ ($150-$400)</li>
                        <li>• Insulated gloves or mitts ($50-$200)</li>
                        <li>• Balaclava or face mask</li>
                        <li>• Goggles with anti-fog coating (multiple lenses)</li>
                        <li>• Layered base clothing (moisture-wicking)</li>
                      </ul>
                    </div>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="avalanche">
                  <AccordionTrigger>Avalanche Safety (Backcountry Riders)</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-3">
                      <p className="text-sm font-semibold text-amber-600 dark:text-amber-400 mb-2">Critical for mountain/backcountry riding:</p>
                      <ul className="space-y-2 text-sm text-muted-foreground">
                        <li>• Avalanche beacon/transceiver (and know how to use it)</li>
                        <li>• Probe pole for victim location</li>
                        <li>• Avalanche shovel (metal blade)</li>
                        <li>• Avalanche airbag pack (recommended)</li>
                        <li>• Take an avalanche safety course</li>
                        <li>• Check daily avalanche forecasts</li>
                        <li>• Never ride backcountry alone</li>
                      </ul>
                    </div>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="breakin">
                  <AccordionTrigger>Break-In Procedure (New Sleds)</AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li>• Follow manufacturer's break-in schedule (usually 300-500 miles)</li>
                      <li>• Vary throttle position, avoid sustained high RPM</li>
                      <li>• Check belt alignment and wear frequently</li>
                      <li>• Monitor engine temps closely</li>
                      <li>• Change chaincase oil after break-in</li>
                      <li>• First service typically at 500 miles or 10 hours</li>
                    </ul>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="maintenance">
                  <AccordionTrigger>Maintenance Schedule</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-4">
                      <div>
                        <h5 className="font-semibold mb-2">Before Each Ride</h5>
                        <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                          <li>• Check coolant level</li>
                          <li>• Inspect track and slides</li>
                          <li>• Check ski alignment</li>
                          <li>• Test heated grips and kill switch</li>
                        </ul>
                      </div>
                      <div>
                        <h5 className="font-semibold mb-2">Mid-Season</h5>
                        <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                          <li>• Change chaincase oil</li>
                          <li>• Inspect drive belt for wear</li>
                          <li>• Check carbides and replace if worn</li>
                          <li>• Lubricate suspension components</li>
                        </ul>
                      </div>
                      <div>
                        <h5 className="font-semibold mb-2">End of Season</h5>
                        <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                          <li>• Fog engine (2-stroke) or change oil (4-stroke)</li>
                          <li>• Fill gas tank, add fuel stabilizer</li>
                          <li>• Clean and lubricate chassis</li>
                          <li>• Store on sled dolly or blocks (off track)</li>
                          <li>• Remove battery and store indoors</li>
                        </ul>
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="storage">
                  <AccordionTrigger>Winterization & Storage</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-3">
                      <p className="text-sm text-muted-foreground mb-3">Proper off-season storage prevents costly repairs.</p>
                      <ul className="space-y-2 text-sm text-muted-foreground">
                        <li>• Store in dry, secure location (garage, shed, storage unit)</li>
                        <li>• Use cover to protect from dust and rodents</li>
                        <li>• Place moth balls or rodent deterrent around sled</li>
                        <li>• Block exhaust and air intake to prevent nesting</li>
                        <li>• Spray silicone on rubber components</li>
                        <li>• Consider storage insurance for off-season</li>
                      </ul>
                    </div>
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
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to Find Your Perfect Snowmobile?</h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            Browse our complete inventory of snowmobiles from trusted dealers nationwide, or reach out for personalized guidance.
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
