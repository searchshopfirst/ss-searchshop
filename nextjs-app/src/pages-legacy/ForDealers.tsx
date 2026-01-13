import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useState, useEffect } from "react";
import { TrendingUp, Users, Globe, BarChart3, Zap, Shield } from "lucide-react";
import DynamicMainHero from "@/components/DynamicMainHero";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function ForDealers() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [dealership, setDealership] = useState("");
  const [message, setMessage] = useState("");
  const { toast } = useToast();

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  // Contact form submission mutation
  const submitContactMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/contact-submissions", {
        name,
        email,
        company: dealership,
        subject: `Dealer Inquiry: ${dealership}`,
        message,
        inquiryType: "partnership",
      });
    },
    onSuccess: () => {
      toast({
        title: "Message Sent",
        description: "Thank you for your interest! Our team will contact you within 24-48 hours.",
      });
      setName("");
      setEmail("");
      setDealership("");
      setMessage("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to send message. Please try again or email us directly.",
        variant: "destructive",
      });
    },
  });

  const benefits = [
    {
      icon: Users,
      title: "Massive Reach",
      description: "Get your inventory in front of millions of qualified buyers actively searching for vehicles.",
    },
    {
      icon: TrendingUp,
      title: "Increase Sales",
      description: "Our platform generates high-quality leads that convert. Dealers report 40% more inquiries on average.",
    },
    {
      icon: Globe,
      title: "Multi-Vertical Exposure",
      description: "List across all 6 vehicle categories with one platform - RVs, boats, autos, motorcycles, ATVs, and snowmobiles.",
    },
    {
      icon: BarChart3,
      title: "Analytics Dashboard",
      description: "Track views, leads, and performance metrics with our comprehensive dealer dashboard.",
    },
    {
      icon: Zap,
      title: "Easy Inventory Management",
      description: "Bulk upload, automated feeds, and real-time updates keep your listings fresh and accurate.",
    },
    {
      icon: Shield,
      title: "Verified Badge",
      description: "Stand out with our trusted dealer verification badge, building confidence with buyers.",
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !dealership || !message) {
      toast({
        title: "Missing Fields",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }
    submitContactMutation.mutate();
  };

  return (
    <>
      <div className="min-h-screen bg-white dark:bg-background">
        <DynamicMainHero
          pageSlug="for-dealers"
          fallbackTitle="Grow Your Dealership with Searchshop"
          fallbackSubtitle="Join 500+ trusted dealers reaching millions of qualified buyers across RVs, boats, motorcycles, ATVs, autos, and snowmobiles."
          fallbackButtonText="Get Started Today"
          fallbackButtonAction="#contact-form"
        />

        {/* Benefits Section */}
        <section className="py-6 border-b">
          <div className="max-w-screen-2xl mx-auto px-4 md:px-[10%]">
            <h2 className="text-3xl font-bold text-center mb-12">
              Why Dealers Choose Searchshop
            </h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {benefits.map((benefit, index) => (
                <Card key={index}>
                  <CardContent className="p-6">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                      <benefit.icon className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-bold mb-3">{benefit.title}</h3>
                    <p className="text-muted-foreground">{benefit.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Contact Form Section */}
        <section className="py-6" id="contact-form">
          <div className="max-w-2xl mx-auto px-4 md:px-[10%]">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold mb-4">Ready to Partner with Us?</h2>
              <p className="text-lg text-muted-foreground">
                Fill out the form below and our dealer success team will contact you within 24 hours.
              </p>
            </div>
            <Card>
              <CardContent className="p-6">
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <label htmlFor="name" className="block text-sm font-medium mb-2">
                      Full Name *
                    </label>
                    <Input
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="John Smith"
                      required
                      data-testid="input-dealer-name"
                    />
                  </div>
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium mb-2">
                      Email Address *
                    </label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="john@dealership.com"
                      required
                      data-testid="input-dealer-email"
                    />
                  </div>
                  <div>
                    <label htmlFor="dealership" className="block text-sm font-medium mb-2">
                      Dealership Name *
                    </label>
                    <Input
                      id="dealership"
                      value={dealership}
                      onChange={(e) => setDealership(e.target.value)}
                      placeholder="Your Dealership Name"
                      required
                      data-testid="input-dealership-name"
                    />
                  </div>
                  <div>
                    <label htmlFor="message" className="block text-sm font-medium mb-2">
                      Message
                    </label>
                    <Textarea
                      id="message"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell us about your dealership and inventory..."
                      rows={4}
                      data-testid="textarea-dealer-message"
                    />
                  </div>
                  <Button type="submit" size="lg" className="w-full" data-testid="button-dealer-submit">
                    Request Information
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </section>
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}
