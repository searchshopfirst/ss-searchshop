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
  const vertical = 'atv';
  const verticalConfig = getVerticalConfig(vertical);
  const pillsContainerRef = useRef<HTMLDivElement>(null);

  // Set white background and document title
  useEffect(() => {
    document.body.style.background = 'white';
    document.title = `Complete ${verticalConfig?.plural || 'ATVs'} Buyers Guide | SearchShop`;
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

  const atvTypes = [
    {
      name: "Sport ATVs",
      best: "Performance riding, racing, agility",
      price: "$5K - $12K",
      link: `/${vertical}/search?atvType=sport`
    },
    {
      name: "Utility ATVs",
      best: "Work tasks, hauling, durability",
      price: "$6K - $15K",
      link: `/${vertical}/search?atvType=utility`
    },
    {
      name: "Side-by-Sides (UTVs)",
      best: "Multi-passenger, versatility, comfort",
      price: "$10K - $30K",
      link: `/${vertical}/search?atvType=side-by-side`
    },
    {
      name: "Youth ATVs",
      best: "Beginners, young riders, safety features",
      price: "$2K - $6K",
      link: `/${vertical}/search?atvType=youth`
    },
    {
      name: "Touring/Recreation",
      best: "Trail riding, leisure, comfort",
      price: "$8K - $18K",
      link: `/${vertical}/search?atvType=utility`
    }
  ];

  const inspectionPoints = [
    { category: "Frame & Body", items: ["Frame for cracks or bends", "Plastic bodywork condition", "Skid plates and guards", "Front and rear racks", "Fender cracks or damage", "Overall structural integrity"] },
    { category: "Engine & Drivetrain", items: ["Engine condition and leaks", "CVT belt wear (if applicable)", "Differential and axle seals", "4WD engagement operation", "Transmission shifting", "Exhaust system condition"] },
    { category: "Suspension & Steering", items: ["Shock absorber condition", "A-arms for bends or cracks", "Tie rods and ball joints", "Wheel bearings for play", "Steering alignment", "Suspension travel and response"] },
    { category: "Wheels & Brakes", items: ["Tire tread depth and wear pattern", "Wheel condition and damage", "Brake pad thickness", "Brake fluid level and condition", "Brake line condition", "Parking brake operation"] }
  ];

  const commonMistakes = [
    {
      title: "Buying Wrong Type for Intended Use",
      description: "Sport ATVs aren't ideal for farm work, and utility models sacrifice performance for hauling. Match the ATV type to your primary use case.",
      tip: "Define your main use (work, recreation, racing) before shopping and stick to appropriate categories."
    },
    {
      title: "Ignoring Maintenance History",
      description: "Used ATVs without service records may have hidden mechanical issues or deferred maintenance that will cost you later.",
      tip: "Only buy used ATVs with documented maintenance records or factor in inspection costs."
    },
    {
      title: "Not Test Riding on Varied Terrain",
      description: "Testing only on flat ground won't reveal suspension, drivetrain, or handling issues that appear on trails and hills.",
      tip: "Test ride on hills, rough terrain, and varied conditions similar to where you'll ride."
    },
    {
      title: "Underestimating Safety Gear Costs",
      description: "Quality helmets, boots, gloves, goggles, and protective gear add $500-$1,500 to your budget but are essential for safe riding.",
      tip: "Budget $800-$1,200 for proper safety gear as part of your initial purchase."
    },
    {
      title: "Choosing Wrong Engine Size",
      description: "Too small and you'll lack power for terrain/loads. Too large and it may be hard to handle, especially for beginners.",
      tip: "Match engine size to rider experience: 50-125cc (youth/beginner), 250-500cc (intermediate), 500cc+ (experienced)."
    },
    {
      title: "Skipping Pre-Purchase Inspection",
      description: "Hidden frame damage, engine problems, or worn drivetrain components can cost thousands to repair after purchase.",
      tip: "Invest $150-$300 in a professional ATV inspection for used machines - it's worth it."
    }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background">
      <DynamicMainHero
        pageSlug={`${vertical}-buyers-guide`}
        fallbackTitle={`Complete ${verticalConfig?.plural || 'ATVs'} Buyers Guide`}
        fallbackSubtitle={verticalConfig?.content.buyersGuideIntro || 'Everything you need to know before buying your dream ATV. From choosing the right type to finalizing the purchase, we\'ve got you covered.'}
        fallbackBadgeText="Scout Guides"
        fallbackBadgeVariant="scout"
        fallbackButtonText={`Start Your ${verticalConfig?.name || 'ATV'} Search`}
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
                    <h4 className="font-semibold mb-2">Recreational Rider</h4>
                    <p className="text-sm text-muted-foreground">Weekend trail rides, exploring off-road</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Farm/Work Use</h4>
                    <p className="text-sm text-muted-foreground">Property maintenance, hauling, ranching</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Trail Enthusiast</h4>
                    <p className="text-sm text-muted-foreground">Long rides, varied terrain, adventure</p>
                  </div>
                  <div className="border rounded-lg p-4">
                    <h4 className="font-semibold mb-2">Sport/Racing</h4>
                    <p className="text-sm text-muted-foreground">Performance, speed, competitive riding</p>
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
                        <li>Safety gear (helmet, goggles, gloves, boots)</li>
                        <li>Essential accessories (winch, cargo racks, mirrors)</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="ongoing">
                    <AccordionTrigger>Ongoing Costs</AccordionTrigger>
                    <AccordionContent className="space-y-2">
                      <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                        <li>Insurance: $200-$800/year</li>
                        <li>Helmet & safety gear: $300-$1,000 initial</li>
                        <li>Maintenance: $200-$800/year</li>
                        <li>Registration: $50-$200/year</li>
                        <li>Fuel: $20-$50 per ride day</li>
                        <li>Trail permits (where required)</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                  <AccordionItem value="financing">
                    <AccordionTrigger>Financing Options</AccordionTrigger>
                    <AccordionContent className="space-y-2">
                      <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-4">
                        <li>Powersports loans (3-7 year terms)</li>
                        <li>Credit union financing (often best rates)</li>
                        <li>Dealer financing (convenient but compare rates)</li>
                        <li>Personal loans for used ATVs</li>
                        <li>Get pre-approved before shopping</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>New vs. Used ATVs</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-semibold mb-3 text-green-600 dark:text-green-400">✓ New ATV Advantages</h4>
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
                    <h4 className="font-semibold mb-3 text-green-600 dark:text-green-400">✓ Used ATV Advantages</h4>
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
              <CardTitle>Popular ATV & UTV Types Comparison</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {atvTypes.map((type) => (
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
                  Explore All ATV Types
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
                    <li>• 50-125cc (youth, light trails)</li>
                    <li>• 250-450cc (recreational, moderate work)</li>
                    <li>• 500-700cc (serious trails, heavy work)</li>
                    <li>• 800-1000cc+ (extreme terrain, max hauling)</li>
                  </ul>
                </div>
                <div className="space-y-3">
                  <h4 className="font-semibold">Drivetrain & Terrain</h4>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    <li>• 2WD (flat terrain, racing, cost savings)</li>
                    <li>• 4WD (mud, hills, heavy loads)</li>
                    <li>• Intended terrain (trails, farm, desert)</li>
                    <li>• Load capacity (hauling needs)</li>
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
                <CardTitle>Drivetrain & Performance</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-semibold mb-2">Drive System</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• 2WD vs 4WD capability</li>
                    <li>• Switchable 4WD (on-demand)</li>
                    <li>• Locking differentials</li>
                    <li>• Electronic or manual shift</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Transmission Type</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Automatic CVT (continuous variable)</li>
                    <li>• Semi-automatic</li>
                    <li>• Manual shift</li>
                    <li>• Reverse capability</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Suspension & Handling</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="font-semibold mb-2">Suspension Travel</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Front travel (6-12+ inches)</li>
                    <li>• Rear travel (6-12+ inches)</li>
                    <li>• Adjustable shock preload</li>
                    <li>• Independent vs solid axle</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Steering Features</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Electronic power steering (EPS)</li>
                    <li>• Steering effort adjustment</li>
                    <li>• Turning radius</li>
                    <li>• Handlebar ergonomics</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Cargo & Towing Capacity</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Front rack capacity (50-150 lbs)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Rear rack capacity (100-250 lbs)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Towing capacity (up to 1,500 lbs)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Bed/cargo box (UTV models)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Hitch receiver (2-inch standard)</span>
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Essential Features & Accessories</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Winch (2,000-4,500 lb capacity)</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Skid plates and guards</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>LED lighting package</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Digital instrumentation display</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                    <span>Storage compartments</span>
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
                    <p className="text-sm text-muted-foreground mb-2">Browse online listings, read reviews, and watch video comparisons of different ATV models.</p>
                    <Button variant="outline" size="sm" onClick={() => setLocation(`/${vertical}/search`)}>
                      Search Our Inventory
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">2</div>
                  <div>
                    <h4 className="font-semibold mb-2">Determine Financing Needs</h4>
                    <p className="text-sm text-muted-foreground">Get pre-approved for powersports financing to know your budget and strengthen negotiating position.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">3</div>
                  <div>
                    <h4 className="font-semibold mb-2">Dealer vs. Private Party</h4>
                    <p className="text-sm text-muted-foreground mb-2">Dealers offer warranties and financing, while private sellers may have lower prices. Each has pros and cons.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">4</div>
                  <div>
                    <h4 className="font-semibold mb-2">Test Ride on Varied Terrain</h4>
                    <p className="text-sm text-muted-foreground">Don't just ride around the parking lot. Test on hills, rough terrain, and in turns. Verify 4WD operation if equipped.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">5</div>
                  <div>
                    <h4 className="font-semibold mb-2">Professional Inspection (Used ATVs)</h4>
                    <p className="text-sm text-muted-foreground">For used machines, invest $150-$300 in inspection by a qualified mechanic to check frame, engine, and drivetrain.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">6</div>
                  <div>
                    <h4 className="font-semibold mb-2">Negotiate & Complete Purchase</h4>
                    <p className="text-sm text-muted-foreground">Research market values, negotiate price, and review all paperwork: title, bill of sale, warranty documentation.</p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-10 h-10 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-bold">7</div>
                  <div>
                    <h4 className="font-semibold mb-2">Safety Gear & Initial Setup</h4>
                    <p className="text-sm text-muted-foreground">Purchase essential safety gear (helmet, goggles, gloves, boots) and any needed accessories before your first ride.</p>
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
                    <li>• Frame cracks or visible welds (indicates crash damage)</li>
                    <li>• Excessive oil leaks from engine or axles</li>
                    <li>• Bent A-arms or tie rods</li>
                    <li>• Unusual engine noises (knocking, rattling)</li>
                    <li>• Worn CVT belt or burnt smell</li>
                    <li>• 4WD system not engaging properly</li>
                    <li>• Severely worn or mismatched tires</li>
                    <li>• Missing maintenance records on used machines</li>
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
                    <li>• 3-7 year terms typical for ATVs</li>
                    <li>• Shorter terms = higher payment, less interest</li>
                    <li>• 10-20% down payment standard</li>
                    <li>• Used ATVs may have higher interest rates</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Where to Get Financing</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• Credit unions (often best rates)</li>
                    <li>• Powersports-specific lenders</li>
                    <li>• Dealer financing (convenient)</li>
                    <li>• Personal loans for used models</li>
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
                    <li>• Liability (required in some states)</li>
                    <li>• Collision and comprehensive</li>
                    <li>• Accessory coverage (winch, racks, etc.)</li>
                    <li>• Uninsured motorist coverage</li>
                    <li>• Medical payments coverage</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Cost Factors</h4>
                  <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                    <li>• ATV value and engine size</li>
                    <li>• Your riding record and experience</li>
                    <li>• Where you ride (private vs public land)</li>
                    <li>• Deductible amount selected</li>
                    <li>• Storage location (garage vs outdoor)</li>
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
                <AccordionItem value="safety-gear">
                  <AccordionTrigger>Essential Safety Gear</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-3">
                      <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">Always wear proper safety gear - it can save your life!</p>
                      <ul className="space-y-2 text-sm text-muted-foreground">
                        <li>• DOT-approved helmet (full-face recommended)</li>
                        <li>• Riding goggles or face shield</li>
                        <li>• Gloves (leather or padded riding gloves)</li>
                        <li>• Over-the-ankle boots with good tread</li>
                        <li>• Long pants and long-sleeved shirt</li>
                        <li>• Chest protector for aggressive riding</li>
                        <li>• Knee and elbow pads (optional but recommended)</li>
                      </ul>
                    </div>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="break-in">
                  <AccordionTrigger>Break-In Procedure (New ATVs)</AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li>• Follow manufacturer's break-in guidelines (typically first 10-20 hours)</li>
                      <li>• Avoid wide-open throttle during break-in period</li>
                      <li>• Vary your speed and don't idle excessively</li>
                      <li>• Change oil after initial break-in period</li>
                      <li>• Check all fasteners and tighten as needed</li>
                      <li>• Inspect chain/belt tension regularly</li>
                    </ul>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="trail-etiquette">
                  <AccordionTrigger>Trail Etiquette & Responsible Riding</AccordionTrigger>
                  <AccordionContent>
                    <ul className="space-y-2 text-sm text-muted-foreground">
                      <li>• Stay on marked trails and respect private property</li>
                      <li>• Yield to hikers, horses, and uphill traffic</li>
                      <li>• Pack out what you pack in - leave no trace</li>
                      <li>• Respect noise regulations and other riders</li>
                      <li>• Know and follow local riding laws and regulations</li>
                      <li>• Never ride under the influence of alcohol or drugs</li>
                      <li>• Take an ATV safety course (highly recommended)</li>
                    </ul>
                  </AccordionContent>
                </AccordionItem>

                <AccordionItem value="maintenance">
                  <AccordionTrigger>Regular Maintenance Schedule</AccordionTrigger>
                  <AccordionContent>
                    <div className="space-y-4">
                      <div>
                        <h5 className="font-semibold mb-2">Before Each Ride</h5>
                        <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                          <li>• Check tire pressure and condition</li>
                          <li>• Inspect brakes and brake fluid</li>
                          <li>• Check throttle and controls operation</li>
                          <li>• Verify all lights work properly</li>
                        </ul>
                      </div>
                      <div>
                        <h5 className="font-semibold mb-2">Every 50-100 Hours</h5>
                        <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                          <li>• Change engine oil and filter</li>
                          <li>• Clean/replace air filter</li>
                          <li>• Inspect and lubricate chain/belt</li>
                          <li>• Check/adjust valve clearances</li>
                          <li>• Inspect CV boots and axles</li>
                        </ul>
                      </div>
                      <div>
                        <h5 className="font-semibold mb-2">Annually</h5>
                        <ul className="text-sm text-muted-foreground space-y-1 ml-4">
                          <li>• Full professional service inspection</li>
                          <li>• Replace spark plugs</li>
                          <li>• Change differential and transmission fluids</li>
                          <li>• Inspect suspension and steering components</li>
                          <li>• Replace brake fluid</li>
                        </ul>
                      </div>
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
          <h2 className="text-3xl md:text-4xl font-bold mb-4">Ready to Find Your Perfect ATV?</h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            Browse our complete inventory of ATVs and UTVs from trusted dealers nationwide, or reach out for personalized guidance.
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
