"use client";

import { useState } from "react";
import Link from "next/link";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import DynamicMainHero from "@/components/DynamicMainHero";
import {
  MessageCircle,
  Phone,
  Mail,
  Flag,
  Building2,
  Search,
  ShoppingCart,
  Tag,
  CreditCard,
  User,
  Settings,
  HelpCircle,
  Clock,
  ChevronRight,
  FileText,
  Camera,
  DollarSign,
  Users,
  Shield,
  Truck,
} from "lucide-react";

const quickAssistance = [
  {
    icon: Mail,
    title: "Contact Support",
    description: "Send us a message and we'll respond within 24 hours",
    action: "/contact",
    actionText: "Get in Touch",
    testId: "quick-contact-support",
  },
  {
    icon: MessageCircle,
    title: "Live Chat",
    description: "Chat with our AI assistant for instant help",
    action: "#chat",
    actionText: "Start Chat",
    testId: "quick-live-chat",
  },
  {
    icon: Flag,
    title: "Report a Listing",
    description: "Flag suspicious or fraudulent listings",
    action: "/contact?subject=report",
    actionText: "Report Issue",
    testId: "quick-report-listing",
  },
  {
    icon: Building2,
    title: "Dealer Support",
    description: "Dedicated help for dealer partners",
    action: "/for-dealers",
    actionText: "Dealer Resources",
    testId: "quick-dealer-support",
  },
];

const buyerGuides = [
  {
    icon: Search,
    title: "Searching for Vehicles",
    description: "Learn how to use filters, save searches, and find the perfect vehicle",
    slug: "searching-for-vehicles",
  },
  {
    icon: ShoppingCart,
    title: "Contacting Dealers",
    description: "How to reach out to dealers, request quotes, and schedule viewings",
    slug: "contacting-dealers",
  },
  {
    icon: CreditCard,
    title: "Financing Options",
    description: "Understand payment calculators and financing through dealers",
    slug: "financing-options",
  },
  {
    icon: Shield,
    title: "Buying Safely",
    description: "Tips for avoiding scams and verifying legitimate listings",
    slug: "buying-safely",
  },
];

const sellerGuides = [
  {
    icon: FileText,
    title: "Creating a Listing",
    description: "Step-by-step guide to listing your vehicle for sale",
    slug: "creating-a-listing",
  },
  {
    icon: Camera,
    title: "Photo Tips",
    description: "Take great photos that attract more buyers",
    slug: "photo-tips",
  },
  {
    icon: DollarSign,
    title: "Pricing Your Vehicle",
    description: "Research market values and set competitive prices",
    slug: "pricing-your-vehicle",
  },
  {
    icon: Users,
    title: "Managing Inquiries",
    description: "Respond to buyers and negotiate effectively",
    slug: "managing-inquiries",
  },
];

const dealerGuides = [
  {
    icon: Truck,
    title: "Inventory Management",
    description: "Upload, update, and manage your vehicle listings",
    slug: "inventory-management",
  },
  {
    icon: Users,
    title: "Lead Management",
    description: "Track and respond to customer inquiries efficiently",
    slug: "lead-management",
  },
  {
    icon: Tag,
    title: "Subscription Plans",
    description: "Understand dealer packages and features",
    slug: "subscription-plans",
  },
  {
    icon: Settings,
    title: "Account Settings",
    description: "Manage your dealership profile and preferences",
    slug: "account-settings",
  },
];

const faqCategories = [
  {
    category: "Account & Login",
    icon: User,
    questions: [
      {
        q: "How do I create an account?",
        a: "Click the 'Sign Up' button in the top right corner. You can register with your email address or sign in with Google for faster access.",
      },
      {
        q: "I forgot my password. How do I reset it?",
        a: "Click 'Login', then select 'Forgot Password'. Enter your email address and we'll send you a link to reset your password.",
      },
      {
        q: "How do I update my profile information?",
        a: "After logging in, click on your profile icon and select 'Account Settings'. From there you can update your name, email, phone number, and notification preferences.",
      },
      {
        q: "Can I delete my account?",
        a: "Yes. Go to Account Settings and scroll to the bottom to find the 'Delete Account' option. Please note this action is permanent and will remove all your saved vehicles and messages.",
      },
    ],
  },
  {
    category: "Buying a Vehicle",
    icon: ShoppingCart,
    questions: [
      {
        q: "How do I contact a dealer about a vehicle?",
        a: "On any vehicle listing page, click the 'Contact Dealer' or 'Request Info' button. You can send a message, request a quote, or ask to schedule a viewing.",
      },
      {
        q: "Are the prices listed final?",
        a: "Prices shown are set by individual dealers and may be negotiable. Additional fees such as taxes, registration, and dealer fees may apply. Contact the dealer directly for the final out-the-door price.",
      },
      {
        q: "How do I save vehicles I'm interested in?",
        a: "Click the heart icon on any vehicle card to save it to your favorites. You can access your saved vehicles anytime from the 'Saved' page when logged in.",
      },
      {
        q: "Can I get financing through SearchShop?",
        a: "SearchShop connects you with dealers who offer financing options. Use our payment calculator to estimate monthly payments, then work directly with the dealer to arrange financing.",
      },
    ],
  },
  {
    category: "Selling a Vehicle",
    icon: Tag,
    questions: [
      {
        q: "How do I list my vehicle for sale?",
        a: "Click 'Sell' in the navigation menu, select your vehicle type, choose a listing package, and follow the step-by-step process to create your listing with photos and details.",
      },
      {
        q: "What are the listing fees?",
        a: "We offer several packages starting at $49 for a Starter listing. Premium packages include more photos, longer listing duration, and featured placement. Visit our Sell page for current pricing.",
      },
      {
        q: "How long does my listing stay active?",
        a: "Listing duration depends on your package: Starter (30 days), Premium (60 days), Pro (180 days), or Elite (until sold). You can renew or upgrade at any time.",
      },
      {
        q: "How do I edit or remove my listing?",
        a: "Log into your account and go to 'My Listings' in your dashboard. From there you can edit details, add photos, or deactivate your listing.",
      },
    ],
  },
  {
    category: "Payments & Pricing",
    icon: CreditCard,
    questions: [
      {
        q: "What payment methods do you accept?",
        a: "We accept all major credit cards (Visa, Mastercard, American Express, Discover) through our secure payment processor, Stripe.",
      },
      {
        q: "Is my payment information secure?",
        a: "Yes. All payments are processed through Stripe, a PCI-compliant payment processor. We never store your full credit card details on our servers.",
      },
      {
        q: "Can I get a refund on my listing?",
        a: "Refund policies vary by listing type and duration. Please contact our support team within 24 hours of purchase if you need assistance with a refund request.",
      },
      {
        q: "Do you charge buyers any fees?",
        a: "No. SearchShop is completely free for buyers. We only charge sellers and dealers for listing services.",
      },
    ],
  },
  {
    category: "Technical Issues",
    icon: Settings,
    questions: [
      {
        q: "The website isn't loading properly. What should I do?",
        a: "Try clearing your browser cache and cookies, then refresh the page. If the issue persists, try using a different browser or device. Contact support if problems continue.",
      },
      {
        q: "My photos aren't uploading. How can I fix this?",
        a: "Ensure your photos are in JPG, PNG, or WebP format and under 10MB each. Check your internet connection and try uploading one photo at a time if you're having issues.",
      },
      {
        q: "I'm not receiving email notifications.",
        a: "Check your spam/junk folder first. Add support@searchshop.com to your contacts. You can also verify your email settings in Account Settings under Notifications.",
      },
      {
        q: "How do I report a bug or technical issue?",
        a: "Use our Contact page and select 'Technical Issue' as the subject. Please include details about what happened, what device/browser you're using, and screenshots if possible.",
      },
    ],
  },
];

export default function HelpPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  const filteredFaqs = searchQuery
    ? faqCategories.map(cat => ({
        ...cat,
        questions: cat.questions.filter(
          q =>
            q.q.toLowerCase().includes(searchQuery.toLowerCase()) ||
            q.a.toLowerCase().includes(searchQuery.toLowerCase())
        ),
      })).filter(cat => cat.questions.length > 0)
    : faqCategories;

  return (
    <>
      <div className="min-h-screen bg-white dark:bg-background">
        <DynamicMainHero
          pageSlug="help"
          fallbackTitle="Help Center"
          fallbackSubtitle="We're here to help you every step of the way. Find answers, get support, and make the most of SearchShop."
          fallbackBadgeText="Support"
        />

        {/* Quick Assistance Section */}
        <section className="py-12 border-b">
          <div className="max-w-screen-2xl mx-auto px-4 md:px-[10%]">
            <h2 className="text-3xl font-bold text-center mb-4">
              How Can We Help You?
            </h2>
            <p className="text-lg text-muted-foreground text-center mb-10 max-w-2xl mx-auto">
              Choose an option below for quick assistance
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {quickAssistance.map((item, index) => (
                <Card
                  key={index}
                  className="hover-elevate cursor-pointer"
                  data-testid={item.testId}
                >
                  <CardContent className="p-6 text-center">
                    <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <item.icon className="w-7 h-7 text-primary" />
                    </div>
                    <h3 className="text-lg font-bold mb-2">{item.title}</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      {item.description}
                    </p>
                    <Link href={item.action}>
                      <Button variant="outline" className="w-full">
                        {item.actionText}
                        <ChevronRight className="w-4 h-4 ml-1" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Self-Service Guides Section */}
        <section className="py-12 border-b bg-muted/20">
          <div className="max-w-screen-2xl mx-auto px-4 md:px-[10%]">
            <h2 className="text-3xl font-bold text-center mb-4">
              Self-Service Guides
            </h2>
            <p className="text-lg text-muted-foreground text-center mb-10 max-w-2xl mx-auto">
              Find answers and learn how to get the most out of SearchShop
            </p>

            {/* For Buyers */}
            <div className="mb-12">
              <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-primary" />
                For Buyers
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {buyerGuides.map((guide, index) => (
                  <Card key={index} className="hover-elevate" data-testid={`guide-buyer-${index}`}>
                    <CardContent className="p-5">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-3">
                        <guide.icon className="w-5 h-5 text-primary" />
                      </div>
                      <h4 className="font-semibold mb-1">{guide.title}</h4>
                      <p className="text-sm text-muted-foreground">{guide.description}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            {/* For Sellers */}
            <div className="mb-12">
              <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                <Tag className="w-5 h-5 text-primary" />
                For Sellers
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {sellerGuides.map((guide, index) => (
                  <Card key={index} className="hover-elevate" data-testid={`guide-seller-${index}`}>
                    <CardContent className="p-5">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-3">
                        <guide.icon className="w-5 h-5 text-primary" />
                      </div>
                      <h4 className="font-semibold mb-1">{guide.title}</h4>
                      <p className="text-sm text-muted-foreground">{guide.description}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            {/* For Dealers */}
            <div>
              <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-primary" />
                For Dealers
              </h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {dealerGuides.map((guide, index) => (
                  <Card key={index} className="hover-elevate" data-testid={`guide-dealer-${index}`}>
                    <CardContent className="p-5">
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-3">
                        <guide.icon className="w-5 h-5 text-primary" />
                      </div>
                      <h4 className="font-semibold mb-1">{guide.title}</h4>
                      <p className="text-sm text-muted-foreground">{guide.description}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section className="py-12 border-b">
          <div className="max-w-screen-2xl mx-auto px-4 md:px-[10%]">
            <h2 className="text-3xl font-bold text-center mb-4">
              Frequently Asked Questions
            </h2>
            <p className="text-lg text-muted-foreground text-center mb-8 max-w-2xl mx-auto">
              Quick answers to common questions
            </p>

            {/* Search FAQs */}
            <div className="max-w-xl mx-auto mb-10">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  placeholder="Search FAQs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                  data-testid="input-faq-search"
                />
              </div>
            </div>

            {/* FAQ Accordion */}
            <div className="max-w-4xl mx-auto space-y-6">
              {filteredFaqs.map((category, catIndex) => {
                const isExpanded = expandedCategory === category.category || !!searchQuery;
                return (
                  <Card key={catIndex} data-testid={`faq-category-${catIndex}`}>
                    <CardHeader className="p-0">
                      <button
                        type="button"
                        className="w-full p-6 text-left flex items-center gap-3 hover-elevate rounded-t-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                        onClick={() =>
                          setExpandedCategory(
                            expandedCategory === category.category ? null : category.category
                          )
                        }
                        aria-expanded={isExpanded}
                        aria-controls={`faq-content-${catIndex}`}
                        data-testid={`button-faq-category-${catIndex}`}
                      >
                        <category.icon className="w-5 h-5 text-primary flex-shrink-0" />
                        <span className="text-lg font-semibold">{category.category}</span>
                        <span className="ml-auto text-sm font-normal text-muted-foreground">
                          {category.questions.length} questions
                        </span>
                        <ChevronRight
                          className={`w-5 h-5 text-muted-foreground transition-transform ${
                            isExpanded ? "rotate-90" : ""
                          }`}
                        />
                      </button>
                    </CardHeader>
                    {isExpanded && (
                      <CardContent className="pt-0" id={`faq-content-${catIndex}`}>
                        <Accordion type="single" collapsible className="w-full">
                          {category.questions.map((faq, faqIndex) => (
                            <AccordionItem key={faqIndex} value={`${catIndex}-${faqIndex}`}>
                              <AccordionTrigger className="text-left">
                                {faq.q}
                              </AccordionTrigger>
                              <AccordionContent className="text-muted-foreground">
                                {faq.a}
                              </AccordionContent>
                            </AccordionItem>
                          ))}
                        </Accordion>
                      </CardContent>
                    )}
                  </Card>
                );
              })}
              {filteredFaqs.length === 0 && searchQuery && (
                <div className="text-center py-8 text-muted-foreground">
                  <HelpCircle className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No FAQs found matching "{searchQuery}"</p>
                  <p className="text-sm mt-2">Try a different search term or contact support</p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Support Channels Section */}
        <section className="py-12">
          <div className="max-w-screen-2xl mx-auto px-4 md:px-[10%]">
            <h2 className="text-3xl font-bold text-center mb-4">
              Still Need Help?
            </h2>
            <p className="text-lg text-muted-foreground text-center mb-10 max-w-2xl mx-auto">
              Our support team is here for you
            </p>

            <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
              <Card className="text-center" data-testid="support-email">
                <CardContent className="p-6">
                  <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <Mail className="w-7 h-7 text-primary" />
                  </div>
                  <h3 className="text-lg font-bold mb-2">Email Support</h3>
                  <p className="text-muted-foreground mb-4">
                    Get a response within 24 hours
                  </p>
                  <p className="font-medium text-primary">support@searchshop.com</p>
                </CardContent>
              </Card>

              <Card className="text-center" data-testid="support-phone">
                <CardContent className="p-6">
                  <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <Phone className="w-7 h-7 text-primary" />
                  </div>
                  <h3 className="text-lg font-bold mb-2">Phone Support</h3>
                  <p className="text-muted-foreground mb-4">
                    Mon-Fri, 9am-6pm EST
                  </p>
                  <p className="font-medium text-primary">1-800-SEARCH</p>
                </CardContent>
              </Card>

              <Card className="text-center" data-testid="support-hours">
                <CardContent className="p-6">
                  <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <Clock className="w-7 h-7 text-primary" />
                  </div>
                  <h3 className="text-lg font-bold mb-2">Business Hours</h3>
                  <p className="text-muted-foreground mb-2">
                    Monday - Friday: 9am - 6pm EST
                  </p>
                  <p className="text-muted-foreground">
                    Saturday: 10am - 4pm EST
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="text-center mt-10">
              <Link href="/contact">
                <Button size="lg" data-testid="button-contact-us">
                  Contact Us
                  <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}
