import { useState, useMemo, useEffect } from "react";
import { useLocation } from "wouter";
import { useVertical } from "@/hooks/useVertical";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Calculator,
  DollarSign,
  CheckCircle2,
  Clock,
  Shield,
  TrendingDown,
  FileText,
  CreditCard,
  Users,
  ArrowRight,
  Zap,
  Award,
  Info,
  Home,
  Briefcase,
  Phone,
  Mail,
  User,
  BadgeCheck,
  Handshake,
  Target,
  Building2,
  MapPin,
  Star,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export default function Finance() {
  const [, setLocation] = useLocation();
  const { vertical } = useVertical();
  const { toast } = useToast();

  const [vehiclePrice, setVehiclePrice] = useState(75000);
  const [downPayment, setDownPayment] = useState(15000);
  const [loanTerm, setLoanTerm] = useState(180);
  const [tradeInValue, setTradeInValue] = useState(0);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    desiredAmount: "",
    creditScore: "",
    employmentStatus: "",
    zipCode: "",
  });

  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  const downPaymentPercent = useMemo(() => {
    if (vehiclePrice <= 0) return 0;
    return Math.round((downPayment / vehiclePrice) * 100);
  }, [downPayment, vehiclePrice]);

  const loanAmount = useMemo(() => {
    return Math.max(0, vehiclePrice - downPayment - tradeInValue);
  }, [vehiclePrice, downPayment, tradeInValue]);

  const preQualifyMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      return await apiRequest("POST", "/api/leads", {
        name: data.name,
        email: data.email,
        phone: data.phone,
        message: `Financing Inquiry - Connect with Dealer\n\nDesired Loan Amount: $${data.desiredAmount}\nCredit Score Range: ${data.creditScore}\nEmployment Status: ${data.employmentStatus}\nZIP Code: ${data.zipCode}`,
        vehicleId: null,
        vehicleTitle: "Dealer Financing Inquiry",
        dealer: "Searchshop Dealer Network",
        leadType: "financing",
      });
    },
    onSuccess: () => {
      toast({
        title: "Request Submitted!",
        description: "A trusted dealer in our network will contact you within 24 hours to discuss financing options.",
      });
      setFormData({
        name: "",
        email: "",
        phone: "",
        desiredAmount: "",
        creditScore: "",
        employmentStatus: "",
        zipCode: "",
      });
    },
    onError: () => {
      toast({
        title: "Submission Failed",
        description: "Please try again or browse our dealer directory to contact a dealer directly.",
        variant: "destructive",
      });
    },
  });

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    preQualifyMutation.mutate(formData);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const creditScoreRanges = [
    {
      range: "Excellent (750+)",
      approval: "Best Rates Available",
      benefits: "Access to premium financing terms",
      color: "text-green-600 dark:text-green-400",
      bgColor: "bg-green-50 dark:bg-green-950",
      borderColor: "border-green-200 dark:border-green-800",
    },
    {
      range: "Good (700-749)",
      approval: "Competitive Rates",
      benefits: "Multiple financing options",
      color: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-50 dark:bg-blue-950",
      borderColor: "border-blue-200 dark:border-blue-800",
    },
    {
      range: "Fair (650-699)",
      approval: "Options Available",
      benefits: "Dealers work with various lenders",
      color: "text-yellow-600 dark:text-yellow-400",
      bgColor: "bg-yellow-50 dark:bg-yellow-950",
      borderColor: "border-yellow-200 dark:border-yellow-800",
    },
    {
      range: "Building Credit (600-649)",
      approval: "Specialized Programs",
      benefits: "Dealers offer credit-building options",
      color: "text-orange-600 dark:text-orange-400",
      bgColor: "bg-orange-50 dark:bg-orange-950",
      borderColor: "border-orange-200 dark:border-orange-800",
    },
    {
      range: "All Situations",
      approval: "Talk to a Dealer",
      benefits: "Many dealers work with all credit types",
      color: "text-purple-600 dark:text-purple-400",
      bgColor: "bg-purple-50 dark:bg-purple-950",
      borderColor: "border-purple-200 dark:border-purple-800",
    },
  ];

  const requiredDocuments = [
    { icon: FileText, title: "Proof of Income", description: "Recent pay stubs or tax returns" },
    { icon: Home, title: "Proof of Residence", description: "Utility bill or lease agreement" },
    { icon: CreditCard, title: "Valid Driver's License", description: "Government-issued ID" },
    { icon: Shield, title: "Insurance Information", description: "Proof of insurance coverage" },
    { icon: Briefcase, title: "Employment Verification", description: "Employer contact information" },
    { icon: DollarSign, title: "Bank Statements", description: "Last 2-3 months of statements" },
  ];

  const benefits = [
    {
      icon: Building2,
      title: "Trusted Dealer Network",
      description: "Our vetted dealers work with multiple lenders to find options that fit your needs",
    },
    {
      icon: Clock,
      title: "Flexible Terms Available",
      description: "Dealers offer loan terms from 10 to 20 years depending on your situation",
    },
    {
      icon: Shield,
      title: "Expert Guidance",
      description: "Dealers specialize in vehicle financing and understand the unique requirements",
    },
    {
      icon: DollarSign,
      title: "Trade-Ins Welcome",
      description: "Many dealers accept trade-ins to help reduce your financing amount",
    },
    {
      icon: Users,
      title: "All Credit Considered",
      description: "Dealers work with lenders who offer programs for various credit situations",
    },
    {
      icon: Handshake,
      title: "Local Expertise",
      description: "Work directly with dealers in your area who know your market",
    },
  ];

  const faqs = [
    {
      question: "Does Searchshop provide financing directly?",
      answer: "No, Searchshop is a marketplace that connects you with trusted dealers. Our dealers work with various lending partners and can help you find financing options that fit your needs. When you submit a financing inquiry, a dealer from our network will reach out to discuss your options.",
    },
    {
      question: "What credit score do I need to finance a vehicle?",
      answer: "Credit requirements vary by lender, dealer, and vehicle type. Our network dealers work with multiple financing partners who offer programs for various credit situations. We recommend connecting with a dealer to discuss your specific situation and learn what options may be available to you.",
    },
    {
      question: "How much down payment is typically required?",
      answer: "Down payment requirements vary by dealer and lender, but typically range from 10-20% of the purchase price. A larger down payment can help you secure better terms. Many dealers also accept trade-ins as part of your down payment. Speak with a dealer to understand specific requirements.",
    },
    {
      question: "What loan terms are available?",
      answer: "Loan terms typically range from 3 to 20 years depending on the vehicle type, loan amount, and lender. For example, RVs and boats may qualify for longer terms while motorcycles and ATVs typically have shorter terms. Dealers can explain the available options and help you find a term that balances monthly payments with total loan cost.",
    },
    {
      question: "Can I get financing if I have less-than-perfect credit?",
      answer: "Many dealers in our network work with specialized lenders who offer financing for buyers with varying credit histories. Factors like a larger down payment, stable income, or a co-signer can improve your chances. Connect with a dealer to discuss your specific situation.",
    },
    {
      question: "Do dealers accept trade-ins?",
      answer: "Many dealers in our network accept trade-ins including RVs, boats, and other vehicles. Trade-in value can be applied toward your down payment. Contact a dealer directly to discuss trade-in options and get an evaluation.",
    },
    {
      question: "What documents will I need?",
      answer: "Typical financing documents include proof of income, valid ID, proof of residence, and bank statements. Specific requirements vary by lender. The dealer will provide a complete list once you begin the financing process.",
    },
    {
      question: "How do I get started?",
      answer: "Submit a financing inquiry on this page, and a trusted dealer from our network will contact you within 24 hours. You can also browse our dealer directory to find and contact dealers directly in your area.",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <HeroAdSection>
        <AdZone zoneKey="finance-top" className="w-full" />
      </HeroAdSection>

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-8 py-6 w-full">
        <section className="mb-12 sm:mb-16">
          <div className="text-center mb-8 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold mb-4">Why Finance Through Our Dealer Network?</h2>
            <p className="text-base sm:text-lg text-muted-foreground max-w-3xl mx-auto">
              Searchshop connects you with trusted dealers who have established relationships with leading lenders across all vehicle categories
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {benefits.map((benefit, index) => {
              const Icon = benefit.icon;
              return (
                <Card key={index} className="hover-elevate" data-testid={`card-benefit-${index}`}>
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <div className="bg-primary/10 rounded-lg p-3 flex-shrink-0">
                        <Icon className="w-6 h-6 text-primary" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-base sm:text-lg mb-2">{benefit.title}</h3>
                        <p className="text-sm text-muted-foreground">{benefit.description}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        <section className="mb-12 sm:mb-16">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3 mb-2">
                <div className="bg-primary/10 rounded-lg p-2">
                  <Calculator className="w-6 h-6 text-primary" />
                </div>
                <CardTitle className="text-xl sm:text-2xl">Financing Estimator</CardTitle>
              </div>
              <CardDescription>
                Get an idea of your financing amount before talking to a dealer
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8">
                <div className="space-y-6">
                  <div>
                    <div className="flex justify-between mb-2">
                      <Label htmlFor="vehicle-price">Vehicle Price</Label>
                      <span className="text-sm font-semibold">{formatCurrency(vehiclePrice)}</span>
                    </div>
                    <Input
                      id="vehicle-price"
                      type="number"
                      value={vehiclePrice}
                      onChange={(e) => setVehiclePrice(Number(e.target.value))}
                      data-testid="input-vehicle-price"
                    />
                    <Slider
                      value={[vehiclePrice]}
                      onValueChange={([value]) => setVehiclePrice(value)}
                      min={5000}
                      max={500000}
                      step={1000}
                      className="mt-2"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between mb-2">
                      <Label htmlFor="down-payment">Down Payment ({downPaymentPercent}%)</Label>
                      <span className="text-sm font-semibold">{formatCurrency(downPayment)}</span>
                    </div>
                    <Input
                      id="down-payment"
                      type="number"
                      value={downPayment}
                      onChange={(e) => setDownPayment(Number(e.target.value))}
                      data-testid="input-down-payment"
                    />
                    <Slider
                      value={[downPayment]}
                      onValueChange={([value]) => setDownPayment(value)}
                      min={0}
                      max={vehiclePrice}
                      step={500}
                      className="mt-2"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between mb-2">
                      <Label htmlFor="trade-in">Trade-In Value (Optional)</Label>
                      <span className="text-sm font-semibold">{formatCurrency(tradeInValue)}</span>
                    </div>
                    <Input
                      id="trade-in"
                      type="number"
                      value={tradeInValue}
                      onChange={(e) => setTradeInValue(Number(e.target.value))}
                      data-testid="input-trade-in"
                    />
                  </div>

                  <div>
                    <Label htmlFor="loan-term" className="mb-2 block">Preferred Loan Term</Label>
                    <Select
                      value={loanTerm.toString()}
                      onValueChange={(value) => setLoanTerm(Number(value))}
                    >
                      <SelectTrigger id="loan-term" data-testid="select-loan-term">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="120">10 Years (120 months)</SelectItem>
                        <SelectItem value="144">12 Years (144 months)</SelectItem>
                        <SelectItem value="180">15 Years (180 months)</SelectItem>
                        <SelectItem value="192">16 Years (192 months)</SelectItem>
                        <SelectItem value="204">17 Years (204 months)</SelectItem>
                        <SelectItem value="216">18 Years (216 months)</SelectItem>
                        <SelectItem value="240">20 Years (240 months)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-lg p-6 border-2 border-primary/20">
                    <div className="text-center mb-4">
                      <div className="text-sm text-muted-foreground mb-1">Estimated Amount to Finance</div>
                      <div className="text-3xl sm:text-4xl font-bold text-primary" data-testid="text-loan-amount">
                        {formatCurrency(loanAmount)}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">
                        over {loanTerm / 12} years
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-4 bg-muted/20 rounded-lg">
                      <div className="text-xs text-muted-foreground mb-1">Vehicle Price</div>
                      <div className="text-lg font-semibold">
                        {formatCurrency(vehiclePrice)}
                      </div>
                    </div>
                    <div className="text-center p-4 bg-muted/20 rounded-lg">
                      <div className="text-xs text-muted-foreground mb-1">Total Down</div>
                      <div className="text-lg font-semibold text-green-600 dark:text-green-400">
                        {formatCurrency(downPayment + tradeInValue)}
                      </div>
                    </div>
                  </div>

                  <div className="bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                      <div className="text-sm text-blue-800 dark:text-blue-200">
                        <p className="font-medium mb-1">This is an estimate only</p>
                        <p>Actual financing terms, rates, and availability are determined by dealers and their lending partners based on your credit profile and other factors.</p>
                      </div>
                    </div>
                  </div>

                  <Button 
                    className="w-full" 
                    size="lg"
                    onClick={() => document.getElementById('connect-form')?.scrollIntoView({ behavior: 'smooth' })}
                    data-testid="button-connect-dealer"
                  >
                    Connect With a Dealer
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="mb-12 sm:mb-16">
          <div className="text-center mb-8 sm:mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold mb-4">Dealers Work With All Credit Situations</h2>
            <p className="text-base sm:text-lg text-muted-foreground max-w-3xl mx-auto">
              Our network dealers partner with various lenders to provide options for different credit profiles
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {creditScoreRanges.map((tier, index) => (
              <Card key={index} className={`${tier.bgColor} ${tier.borderColor} border`} data-testid={`card-credit-tier-${index}`}>
                <CardContent className="pt-6 text-center">
                  <div className={`text-lg font-bold mb-2 ${tier.color}`}>{tier.range}</div>
                  <div className="text-sm font-medium mb-2">{tier.approval}</div>
                  <div className="text-xs text-muted-foreground">{tier.benefits}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section id="connect-form" className="mb-12 sm:mb-16 scroll-mt-8">
          <Card className="max-w-2xl mx-auto">
            <CardHeader className="text-center">
              <div className="flex justify-center mb-4">
                <div className="bg-primary/10 rounded-full p-4">
                  <Building2 className="w-8 h-8 text-primary" />
                </div>
              </div>
              <CardTitle className="text-xl sm:text-2xl">Connect With a Trusted Dealer</CardTitle>
              <CardDescription>
                Share your information and a dealer from our network will reach out to discuss financing options
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleFormSubmit} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="name">Full Name</Label>
                    <div className="relative mt-1">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        id="name"
                        placeholder="John Smith"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="pl-10"
                        required
                        data-testid="input-form-name"
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="email">Email Address</Label>
                    <div className="relative mt-1">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        id="email"
                        type="email"
                        placeholder="john@example.com"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className="pl-10"
                        required
                        data-testid="input-form-email"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="phone">Phone Number</Label>
                    <div className="relative mt-1">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        id="phone"
                        type="tel"
                        placeholder="(555) 123-4567"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        className="pl-10"
                        required
                        data-testid="input-form-phone"
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="zipCode">ZIP Code</Label>
                    <div className="relative mt-1">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        id="zipCode"
                        placeholder="12345"
                        value={formData.zipCode}
                        onChange={(e) => setFormData({ ...formData, zipCode: e.target.value })}
                        className="pl-10"
                        required
                        data-testid="input-form-zipcode"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <Label htmlFor="desiredAmount">Desired Financing Amount</Label>
                  <div className="relative mt-1">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="desiredAmount"
                      placeholder="50,000"
                      value={formData.desiredAmount}
                      onChange={(e) => setFormData({ ...formData, desiredAmount: e.target.value })}
                      className="pl-10"
                      required
                      data-testid="input-form-amount"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="creditScore">Estimated Credit Score</Label>
                    <Select
                      value={formData.creditScore}
                      onValueChange={(value) => setFormData({ ...formData, creditScore: value })}
                    >
                      <SelectTrigger id="creditScore" className="mt-1" data-testid="select-credit-score">
                        <SelectValue placeholder="Select range" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="excellent">Excellent (750+)</SelectItem>
                        <SelectItem value="good">Good (700-749)</SelectItem>
                        <SelectItem value="fair">Fair (650-699)</SelectItem>
                        <SelectItem value="building">Building (600-649)</SelectItem>
                        <SelectItem value="other">Other / Not Sure</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="employmentStatus">Employment Status</Label>
                    <Select
                      value={formData.employmentStatus}
                      onValueChange={(value) => setFormData({ ...formData, employmentStatus: value })}
                    >
                      <SelectTrigger id="employmentStatus" className="mt-1" data-testid="select-employment">
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="employed">Employed Full-Time</SelectItem>
                        <SelectItem value="part-time">Employed Part-Time</SelectItem>
                        <SelectItem value="self-employed">Self-Employed</SelectItem>
                        <SelectItem value="retired">Retired</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="bg-muted/30 rounded-lg p-4 text-sm text-muted-foreground">
                  <p>By submitting this form, you consent to being contacted by a dealer from the Searchshop network regarding financing options. Searchshop does not provide financing directly; all financing is arranged through our dealer partners and their lending relationships.</p>
                </div>

                <Button 
                  type="submit" 
                  size="lg" 
                  className="w-full"
                  disabled={preQualifyMutation.isPending}
                  data-testid="button-submit-form"
                >
                  {preQualifyMutation.isPending ? (
                    "Submitting..."
                  ) : (
                    <>
                      Submit Request
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </section>

        <section className="mb-12 sm:mb-16">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl sm:text-2xl">Documents Dealers May Request</CardTitle>
              <CardDescription>
                Having these documents ready can help speed up the financing process
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {requiredDocuments.map((doc, index) => {
                  const Icon = doc.icon;
                  return (
                    <div key={index} className="flex items-start gap-3 p-4 bg-muted/20 rounded-lg" data-testid={`doc-item-${index}`}>
                      <div className="bg-primary/10 rounded-lg p-2 flex-shrink-0">
                        <Icon className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <h4 className="font-medium text-sm">{doc.title}</h4>
                        <p className="text-xs text-muted-foreground mt-1">{doc.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="mb-12 sm:mb-16">
          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold mb-4">Frequently Asked Questions</h2>
            <p className="text-base sm:text-lg text-muted-foreground max-w-3xl mx-auto">
              Common questions about financing through our dealer network
            </p>
          </div>
          <Card className="max-w-3xl mx-auto">
            <CardContent className="pt-6">
              <Accordion type="single" collapsible className="w-full">
                {faqs.map((faq, index) => (
                  <AccordionItem key={index} value={`faq-${index}`}>
                    <AccordionTrigger className="text-left text-sm sm:text-base" data-testid={`faq-trigger-${index}`}>
                      {faq.question}
                    </AccordionTrigger>
                    <AccordionContent className="text-sm text-muted-foreground">
                      {faq.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </CardContent>
          </Card>
        </section>

        <section className="mb-12 sm:mb-16">
          <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
            <CardContent className="py-8 sm:py-12 text-center">
              <h2 className="text-xl sm:text-2xl font-bold mb-4">Ready to Explore Your Options?</h2>
              <p className="text-muted-foreground mb-6 max-w-2xl mx-auto">
                Connect with a trusted dealer from our network or browse our dealer directory to find one near you
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Button 
                  size="lg"
                  onClick={() => document.getElementById('connect-form')?.scrollIntoView({ behavior: 'smooth' })}
                  data-testid="button-cta-connect"
                >
                  Connect With a Dealer
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
                <Button 
                  size="lg" 
                  variant="outline"
                  onClick={() => setLocation('/dealers')}
                  data-testid="button-cta-directory"
                >
                  <MapPin className="w-4 h-4 mr-2" />
                  View Dealer Directory
                </Button>
              </div>
            </CardContent>
          </Card>
        </section>

        <AdZone zoneKey="finance-bottom" />
      </main>

      <Footer />
      <BackToTop />
    </div>
  );
}
