"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { notFound } from "next/navigation";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import BreadcrumbNav from "@/components/BreadcrumbNav";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  ShoppingCart,
  CreditCard,
  Shield,
  FileText,
  Camera,
  DollarSign,
  Users,
  Truck,
  Tag,
  Settings,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  type LucideIcon,
} from "lucide-react";

interface GuideSection {
  title: string;
  content: string[];
  tips?: string[];
  warnings?: string[];
}

interface GuideData {
  slug: string;
  title: string;
  category: "buyer" | "seller" | "dealer";
  icon: LucideIcon;
  description: string;
  sections: GuideSection[];
  relatedGuides: string[];
}

const guides: Record<string, GuideData> = {
  "searching-for-vehicles": {
    slug: "searching-for-vehicles",
    title: "Searching for Vehicles",
    category: "buyer",
    icon: Search,
    description: "Learn how to use filters, save searches, and find the perfect vehicle on SearchShop.",
    sections: [
      {
        title: "Using the Search Bar",
        content: [
          "The search bar at the top of every page is your starting point. Simply type what you're looking for - whether it's a specific make, model, or vehicle type.",
          "Our intelligent search understands natural language. Try searches like 'Class A motorhome under $100,000' or 'bass boat with trailer' to get targeted results.",
          "Recent searches are saved automatically so you can quickly return to previous queries.",
        ],
      },
      {
        title: "Filtering Your Results",
        content: [
          "Use the filter sidebar to narrow down results by price range, year, mileage, location, and many more criteria.",
          "Each vehicle category has specialized filters. For RVs, you can filter by sleeping capacity and slide-outs. For boats, filter by hull type and engine hours.",
          "Combine multiple filters to find exactly what you need. Your filter selections are saved as you browse.",
        ],
        tips: [
          "Set a realistic price range to see more relevant results",
          "Use the location filter to find vehicles near you and save on transportation costs",
          "Don't over-filter initially - you might miss great options",
        ],
      },
      {
        title: "Saving Your Searches",
        content: [
          "Found a search combination you like? Save it to get notified when new matching vehicles are listed.",
          "Click the 'Save Search' button on any search results page. You'll receive email alerts for new listings.",
          "Manage your saved searches from your account dashboard. You can pause or delete them anytime.",
        ],
      },
      {
        title: "Comparing Vehicles",
        content: [
          "Save vehicles to your favorites by clicking the heart icon on any listing.",
          "Access your saved vehicles from the 'Saved' page to compare specs side by side.",
          "Take notes on each vehicle to remember important details during your search.",
        ],
      },
    ],
    relatedGuides: ["contacting-dealers", "financing-options", "buying-safely"],
  },
  "contacting-dealers": {
    slug: "contacting-dealers",
    title: "Contacting Dealers",
    category: "buyer",
    icon: ShoppingCart,
    description: "How to reach out to dealers, request quotes, and schedule viewings.",
    sections: [
      {
        title: "Making Initial Contact",
        content: [
          "Every listing includes a 'Contact Dealer' button that opens a simple contact form.",
          "Be specific about the vehicle you're interested in - include the stock number if available.",
          "Mention your timeline for purchasing and any trade-in you might have.",
        ],
        tips: [
          "Include your phone number for faster responses",
          "Ask specific questions about the vehicle's condition and history",
          "Mention if you're pre-approved for financing",
        ],
      },
      {
        title: "Requesting a Quote",
        content: [
          "Use the 'Request Quote' feature to get an official price quote from the dealer.",
          "Quotes typically include the vehicle price, applicable fees, and available incentives.",
          "Compare quotes from multiple dealers to ensure you're getting the best deal.",
        ],
      },
      {
        title: "Scheduling a Viewing",
        content: [
          "Many dealers offer online appointment scheduling directly through the listing.",
          "When scheduling, be flexible with your availability to get an appointment sooner.",
          "Prepare a list of questions and things to inspect before your visit.",
        ],
        warnings: [
          "Never send money or deposits before seeing the vehicle in person",
          "Be wary of dealers who won't let you inspect the vehicle thoroughly",
        ],
      },
      {
        title: "Following Up",
        content: [
          "If you don't hear back within 24-48 hours, follow up with a phone call.",
          "Keep records of all communications with dealers for reference.",
          "Don't be afraid to negotiate - prices are often flexible, especially on older inventory.",
        ],
      },
    ],
    relatedGuides: ["searching-for-vehicles", "financing-options", "buying-safely"],
  },
  "financing-options": {
    slug: "financing-options",
    title: "Financing Options",
    category: "buyer",
    icon: CreditCard,
    description: "Understand payment calculators and financing through dealers.",
    sections: [
      {
        title: "Using the Payment Calculator",
        content: [
          "Every listing includes a payment calculator to estimate your monthly payments.",
          "Adjust the down payment, loan term, and interest rate to see different scenarios.",
          "The calculator provides estimates - actual terms depend on your credit and the lender.",
        ],
      },
      {
        title: "Dealer Financing",
        content: [
          "Most dealers offer financing through partnerships with banks and credit unions.",
          "Dealer financing is convenient - you can often complete everything at the dealership.",
          "Ask about special promotions like 0% APR or reduced rates for qualified buyers.",
        ],
        tips: [
          "Get pre-approved before shopping to know your budget",
          "Compare dealer financing to bank and credit union rates",
          "A larger down payment usually means lower monthly payments and better terms",
        ],
      },
      {
        title: "Credit Considerations",
        content: [
          "Your credit score significantly impacts the interest rate you'll receive.",
          "Scores above 700 typically qualify for the best rates.",
          "If your credit is less than perfect, consider a co-signer or larger down payment.",
        ],
      },
      {
        title: "Understanding Loan Terms",
        content: [
          "RV and boat loans can extend to 15-20 years for larger purchases.",
          "Longer terms mean lower monthly payments but more interest paid overall.",
          "Consider your total cost, not just the monthly payment, when choosing terms.",
        ],
        warnings: [
          "Watch out for prepayment penalties that charge fees for paying off early",
          "Understand all fees included in the financing agreement before signing",
        ],
      },
    ],
    relatedGuides: ["contacting-dealers", "buying-safely", "searching-for-vehicles"],
  },
  "buying-safely": {
    slug: "buying-safely",
    title: "Buying Safely",
    category: "buyer",
    icon: Shield,
    description: "Tips for avoiding scams and verifying legitimate listings.",
    sections: [
      {
        title: "Spotting Red Flags",
        content: [
          "Be cautious of prices that seem too good to be true - they usually are.",
          "Legitimate sellers welcome questions and inspections.",
          "Watch out for sellers who create urgency or pressure you to act quickly.",
        ],
        warnings: [
          "Never wire money or use gift cards as payment",
          "Don't pay deposits before seeing the vehicle in person",
          "Be suspicious of sellers who can't meet in person or show the vehicle",
        ],
      },
      {
        title: "Verifying the Seller",
        content: [
          "Dealers on SearchShop are verified, but always confirm their physical location.",
          "For private sellers, meet at a safe, public location.",
          "Research the dealer's reviews and reputation before visiting.",
        ],
      },
      {
        title: "Inspecting the Vehicle",
        content: [
          "Always inspect the vehicle in person before purchasing.",
          "Consider hiring a professional inspector for expensive purchases.",
          "Request maintenance records and verify the VIN matches all documents.",
        ],
        tips: [
          "Test drive the vehicle thoroughly in various conditions",
          "Check for signs of water damage, especially on RVs and boats",
          "Verify the title is clean with no liens against it",
        ],
      },
      {
        title: "Safe Payment Practices",
        content: [
          "Use secure payment methods like cashier's checks or escrow services.",
          "Complete paperwork at the dealership or a neutral location like a bank.",
          "Get all promises and agreements in writing before paying.",
        ],
      },
    ],
    relatedGuides: ["contacting-dealers", "searching-for-vehicles", "financing-options"],
  },
  "creating-a-listing": {
    slug: "creating-a-listing",
    title: "Creating a Listing",
    category: "seller",
    icon: FileText,
    description: "Step-by-step guide to listing your vehicle for sale.",
    sections: [
      {
        title: "Getting Started",
        content: [
          "Click 'Sell' in the navigation menu to begin the listing process.",
          "Select your vehicle category (RV, boat, auto, etc.) to access specialized fields.",
          "Have your vehicle information ready: VIN, registration, title, and specifications.",
        ],
      },
      {
        title: "Choosing a Package",
        content: [
          "We offer several listing packages to fit your needs and budget.",
          "Starter ($49): Basic listing with essential features for 30 days.",
          "Premium ($99): Enhanced visibility, more photos, and 60-day duration.",
          "Pro ($199): Featured placement and 180-day listing.",
          "Elite ($299): Maximum exposure until your vehicle sells.",
        ],
        tips: [
          "Premium and higher packages get significantly more views",
          "Consider the selling season - boats sell better in spring, RVs in summer",
        ],
      },
      {
        title: "Writing Your Description",
        content: [
          "Be honest and detailed about your vehicle's condition and history.",
          "Highlight unique features, upgrades, and recent maintenance.",
          "Include relevant specifications: length, weight, sleeping capacity, etc.",
          "Mention any accessories or extras included in the sale.",
        ],
      },
      {
        title: "Setting Your Price",
        content: [
          "Research similar listings to set a competitive price.",
          "Consider your vehicle's condition, mileage, and local market.",
          "Leave some room for negotiation - most buyers expect to haggle.",
        ],
      },
    ],
    relatedGuides: ["photo-tips", "pricing-your-vehicle", "managing-inquiries"],
  },
  "photo-tips": {
    slug: "photo-tips",
    title: "Photo Tips",
    category: "seller",
    icon: Camera,
    description: "Take great photos that attract more buyers.",
    sections: [
      {
        title: "Planning Your Photo Shoot",
        content: [
          "Choose a clean, uncluttered location for your photos.",
          "Shoot during the 'golden hour' - early morning or late afternoon for best lighting.",
          "Clean your vehicle thoroughly inside and out before photographing.",
        ],
      },
      {
        title: "Essential Exterior Shots",
        content: [
          "Front, rear, and both sides at a 45-degree angle.",
          "Close-ups of wheels, tires, and any unique features.",
          "Wide shots showing the entire vehicle from a distance.",
        ],
        tips: [
          "Use landscape orientation for most shots",
          "Avoid harsh shadows - overcast days work well",
          "Capture any damage honestly to avoid surprises later",
        ],
      },
      {
        title: "Interior Photography",
        content: [
          "Open blinds and turn on all lights for bright interior shots.",
          "Capture the dashboard, seats, sleeping areas, and kitchen (for RVs).",
          "Show storage spaces with doors and cabinets open.",
        ],
      },
      {
        title: "Technical Quality",
        content: [
          "Use at least 8 megapixels for clear, detailed images.",
          "Hold the camera steady or use a tripod to avoid blur.",
          "Upload images in the highest quality format available.",
        ],
        warnings: [
          "Don't over-edit photos - buyers want to see the real condition",
          "Avoid using stock photos or images from other listings",
        ],
      },
    ],
    relatedGuides: ["creating-a-listing", "pricing-your-vehicle", "managing-inquiries"],
  },
  "pricing-your-vehicle": {
    slug: "pricing-your-vehicle",
    title: "Pricing Your Vehicle",
    category: "seller",
    icon: DollarSign,
    description: "Research market values and set competitive prices.",
    sections: [
      {
        title: "Researching Market Value",
        content: [
          "Browse similar listings on SearchShop to see current asking prices.",
          "Check NADA Guides and other valuation tools for baseline values.",
          "Consider regional differences - prices vary by location and demand.",
        ],
      },
      {
        title: "Factors Affecting Value",
        content: [
          "Age and mileage are the primary factors in most vehicle values.",
          "Condition matters significantly - a well-maintained vehicle commands premium prices.",
          "Popular makes and models hold value better than obscure ones.",
          "Upgrades and accessories can add value, but rarely dollar-for-dollar.",
        ],
        tips: [
          "Recent maintenance and repairs can justify a higher asking price",
          "Clean titles are worth more than salvage or rebuilt titles",
          "Extended warranties that transfer to the buyer add value",
        ],
      },
      {
        title: "Pricing Strategies",
        content: [
          "Price slightly above your target to leave room for negotiation.",
          "Consider 'priced to sell' if you need a quick sale.",
          "Round numbers ($49,995) often perform better than odd prices.",
        ],
      },
      {
        title: "When to Adjust Your Price",
        content: [
          "If you're not getting inquiries after 2 weeks, consider a price reduction.",
          "Monitor competitor listings - adjust if similar vehicles are priced lower.",
          "Seasonal adjustments may be needed based on buying patterns.",
        ],
      },
    ],
    relatedGuides: ["creating-a-listing", "photo-tips", "managing-inquiries"],
  },
  "managing-inquiries": {
    slug: "managing-inquiries",
    title: "Managing Inquiries",
    category: "seller",
    icon: Users,
    description: "Respond to buyers and negotiate effectively.",
    sections: [
      {
        title: "Responding Promptly",
        content: [
          "Reply to inquiries within a few hours whenever possible.",
          "Quick responses significantly increase your chances of a sale.",
          "Set up email notifications so you don't miss messages.",
        ],
        tips: [
          "Use templates for common questions to save time",
          "Be friendly and professional in all communications",
          "Provide your phone number for serious buyers",
        ],
      },
      {
        title: "Answering Questions",
        content: [
          "Be honest about your vehicle's condition and any issues.",
          "Provide detailed answers - vague responses raise red flags.",
          "Have maintenance records and documentation ready to share.",
        ],
      },
      {
        title: "Scheduling Viewings",
        content: [
          "Be flexible with your availability to accommodate buyers' schedules.",
          "Meet at a safe, public location if not at your home.",
          "Have the vehicle clean and ready for inspection.",
        ],
      },
      {
        title: "Negotiating the Sale",
        content: [
          "Know your bottom price before negotiations begin.",
          "Be willing to compromise on minor points to close the deal.",
          "Get all agreements in writing before accepting payment.",
        ],
        warnings: [
          "Don't accept personal checks - use cashier's checks or cash",
          "Complete the sale at a bank or DMV for security",
          "Transfer title properly to avoid liability issues",
        ],
      },
    ],
    relatedGuides: ["creating-a-listing", "photo-tips", "pricing-your-vehicle"],
  },
  "inventory-management": {
    slug: "inventory-management",
    title: "Inventory Management",
    category: "dealer",
    icon: Truck,
    description: "Upload, update, and manage your vehicle listings efficiently.",
    sections: [
      {
        title: "Adding New Inventory",
        content: [
          "Access the Dealer Dashboard and select 'Add Vehicle' to create new listings.",
          "Enter vehicle details including VIN, specifications, pricing, and description.",
          "Upload high-quality photos to make your listings stand out.",
        ],
      },
      {
        title: "Bulk Upload Options",
        content: [
          "For large inventories, use our bulk upload feature with CSV or XML files.",
          "Integrate your DMS system for automatic inventory synchronization.",
          "Our team can help configure automated feeds from your existing systems.",
        ],
        tips: [
          "Keep your feed updated daily for best results",
          "Use consistent naming and pricing in your data files",
          "Contact support for help with feed integration",
        ],
      },
      {
        title: "Updating Listings",
        content: [
          "Edit listings anytime from your dashboard - changes appear immediately.",
          "Update prices regularly to stay competitive in the market.",
          "Add or replace photos as needed to keep listings fresh.",
        ],
      },
      {
        title: "Managing Sold Vehicles",
        content: [
          "Mark vehicles as sold promptly to maintain accurate listings.",
          "Sold vehicles are automatically archived for your records.",
          "Keep sold listings available for similar vehicle searches.",
        ],
      },
    ],
    relatedGuides: ["lead-management", "subscription-plans", "account-settings"],
  },
  "lead-management": {
    slug: "lead-management",
    title: "Lead Management",
    category: "dealer",
    icon: Users,
    description: "Track and respond to customer inquiries efficiently.",
    sections: [
      {
        title: "Lead Dashboard Overview",
        content: [
          "Your Lead Dashboard centralizes all customer inquiries in one place.",
          "Leads are organized by date, vehicle, and status for easy management.",
          "Set up instant notifications so you never miss a new inquiry.",
        ],
      },
      {
        title: "Responding to Leads",
        content: [
          "Quick response times dramatically improve conversion rates.",
          "Use our built-in messaging to keep all communications in one place.",
          "Create response templates for common questions to save time.",
        ],
        tips: [
          "Aim to respond within 15 minutes during business hours",
          "Personalize your responses with the customer's name and specific vehicle",
          "Include next steps like scheduling a visit or providing a quote",
        ],
      },
      {
        title: "Lead Status Tracking",
        content: [
          "Update lead status as you progress through the sales process.",
          "Common statuses: New, Contacted, Appointment Set, Sold, Closed.",
          "Track lead sources to understand which channels perform best.",
        ],
      },
      {
        title: "Follow-Up Best Practices",
        content: [
          "Set reminders for follow-up calls and emails.",
          "Leads that don't convert immediately may come back later.",
          "Keep notes on each lead for personalized future communication.",
        ],
      },
    ],
    relatedGuides: ["inventory-management", "subscription-plans", "account-settings"],
  },
  "subscription-plans": {
    slug: "subscription-plans",
    title: "Subscription Plans",
    category: "dealer",
    icon: Tag,
    description: "Understand dealer packages and features.",
    sections: [
      {
        title: "Plan Overview",
        content: [
          "SearchShop offers flexible dealer plans based on your inventory size and needs.",
          "All plans include basic listing features, lead management, and analytics.",
          "Higher tiers unlock premium placement, enhanced features, and dedicated support.",
        ],
      },
      {
        title: "Plan Features Comparison",
        content: [
          "Starter: Up to 25 listings, basic analytics, email support.",
          "Professional: Up to 100 listings, advanced analytics, phone support.",
          "Enterprise: Unlimited listings, premium placement, dedicated account manager.",
          "Custom plans available for large dealer groups and franchises.",
        ],
      },
      {
        title: "Billing and Payment",
        content: [
          "Plans are billed monthly or annually (save 20% with annual billing).",
          "Upgrade or downgrade your plan anytime from Account Settings.",
          "All major credit cards accepted. ACH available for Enterprise plans.",
        ],
        tips: [
          "Start with a lower tier and upgrade as you see results",
          "Annual plans offer significant savings for committed dealers",
          "Contact sales for custom pricing on large inventories",
        ],
      },
      {
        title: "Getting the Most Value",
        content: [
          "Use all included features to maximize your subscription value.",
          "Attend dealer webinars to learn best practices.",
          "Work with your account manager to optimize your listings.",
        ],
      },
    ],
    relatedGuides: ["inventory-management", "lead-management", "account-settings"],
  },
  "account-settings": {
    slug: "account-settings",
    title: "Account Settings",
    category: "dealer",
    icon: Settings,
    description: "Manage your dealership profile and preferences.",
    sections: [
      {
        title: "Dealership Profile",
        content: [
          "Keep your dealership information current for customer trust.",
          "Add your logo, photos, and a compelling description.",
          "Include your business hours, location, and contact information.",
        ],
      },
      {
        title: "User Management",
        content: [
          "Add team members with appropriate access levels.",
          "Assign roles: Admin, Sales Manager, Sales Rep, or Custom.",
          "Each user gets their own login for activity tracking.",
        ],
        tips: [
          "Use role-based access to protect sensitive information",
          "Review user access regularly and remove inactive accounts",
          "Train new team members on platform features",
        ],
      },
      {
        title: "Notification Preferences",
        content: [
          "Configure how and when you receive lead notifications.",
          "Set up notifications for individual team members.",
          "Choose email, SMS, or both for different alert types.",
        ],
      },
      {
        title: "Integration Settings",
        content: [
          "Connect your CRM for seamless lead transfer.",
          "Set up inventory feed synchronization from your DMS.",
          "Configure API access for custom integrations.",
        ],
      },
    ],
    relatedGuides: ["inventory-management", "lead-management", "subscription-plans"],
  },
};

const categoryLabels = {
  buyer: "For Buyers",
  seller: "For Sellers",
  dealer: "For Dealers",
};

export default function GuidePage() {
  const params = useParams();
  const slug = params.slug as string;
  
  const guide = guides[slug];
  
  if (!guide) {
    notFound();
  }

  const Icon = guide.icon;
  
  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Help Center", href: "/help" },
    { label: categoryLabels[guide.category], href: `/help#${guide.category}-guides` },
    { label: guide.title, href: `/help/guides/${guide.slug}` },
  ];

  const relatedGuideData = guide.relatedGuides
    .map(slug => guides[slug])
    .filter(Boolean);

  return (
    <>
      <div className="min-h-screen bg-background">
        <BreadcrumbNav items={breadcrumbItems} />
        
        <div className="max-w-4xl mx-auto px-4 md:px-8 py-8">
          <Link href="/help" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-6">
            <ChevronLeft className="w-4 h-4 mr-1" />
            Back to Help Center
          </Link>

          <div className="flex items-center gap-4 mb-6">
            <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center">
              <Icon className="w-7 h-7 text-primary" />
            </div>
            <div>
              <span className="text-sm text-muted-foreground">{categoryLabels[guide.category]}</span>
              <h1 className="text-3xl font-bold">{guide.title}</h1>
            </div>
          </div>

          <p className="text-lg text-muted-foreground mb-8">{guide.description}</p>

          <div className="space-y-8">
            {guide.sections.map((section, index) => (
              <Card key={index}>
                <CardContent className="p-6">
                  <h2 className="text-xl font-bold mb-4">{section.title}</h2>
                  <div className="space-y-3">
                    {section.content.map((paragraph, pIndex) => (
                      <p key={pIndex} className="text-muted-foreground">{paragraph}</p>
                    ))}
                  </div>
                  
                  {section.tips && section.tips.length > 0 && (
                    <div className="mt-4 p-4 bg-primary/5 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <Lightbulb className="w-5 h-5 text-primary" />
                        <span className="font-semibold">Tips</span>
                      </div>
                      <ul className="space-y-2">
                        {section.tips.map((tip, tIndex) => (
                          <li key={tIndex} className="flex items-start gap-2 text-sm text-muted-foreground">
                            <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                            <span>{tip}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {section.warnings && section.warnings.length > 0 && (
                    <div className="mt-4 p-4 bg-destructive/5 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertTriangle className="w-5 h-5 text-destructive" />
                        <span className="font-semibold">Important</span>
                      </div>
                      <ul className="space-y-2">
                        {section.warnings.map((warning, wIndex) => (
                          <li key={wIndex} className="flex items-start gap-2 text-sm text-muted-foreground">
                            <AlertTriangle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
                            <span>{warning}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          {relatedGuideData.length > 0 && (
            <div className="mt-12">
              <h2 className="text-xl font-bold mb-4">Related Guides</h2>
              <div className="grid sm:grid-cols-3 gap-4">
                {relatedGuideData.map((related) => {
                  const RelatedIcon = related.icon;
                  return (
                    <Link key={related.slug} href={`/help/guides/${related.slug}`}>
                      <Card className="hover-elevate h-full">
                        <CardContent className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                              <RelatedIcon className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                              <h3 className="font-semibold text-sm">{related.title}</h3>
                              <p className="text-xs text-muted-foreground">{categoryLabels[related.category]}</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-12 text-center">
            <p className="text-muted-foreground mb-4">Still have questions?</p>
            <Link href="/contact">
              <Button>
                Contact Support
                <ChevronRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}
