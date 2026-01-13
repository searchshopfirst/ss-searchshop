import { useEffect } from "react";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { Search, Shield, CheckCircle, TrendingUp, MessageSquare, DollarSign } from "lucide-react";
import DynamicMainHero from "@/components/DynamicMainHero";

export default function HowItWorks() {
  const [, setLocation] = useLocation();

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  const steps = [
    {
      icon: Search,
      title: "1. Search & Discover",
      description: "Browse our extensive inventory across 6 vehicle types. Use advanced filters or try Scout for personalized recommendations.",
    },
    {
      icon: CheckCircle,
      title: "2. Compare & Research",
      description: "Compare up to 4 vehicles side-by-side. Read detailed specs, view photos, and check pricing from multiple dealers.",
    },
    {
      icon: MessageSquare,
      title: "3. Connect with Dealers",
      description: "Contact verified dealers directly through our platform. Get quotes, ask questions, and schedule viewings.",
    },
    {
      icon: DollarSign,
      title: "4. Finalize Your Purchase",
      description: "Work with the dealer to arrange financing, trade-ins, and delivery. We connect you with trusted dealers nationwide.",
    },
  ];

  const features = [
    {
      icon: Shield,
      title: "Verified Dealers Only",
      description: "All inventory comes from 500+ trusted, verified dealers across the United States.",
    },
    {
      icon: TrendingUp,
      title: "Real-Time Pricing",
      description: "See current market prices and availability. No games, no hidden fees from our platform.",
    },
    {
      icon: Search,
      title: "Advanced Search Tools",
      description: "Filter by location, price, features, and more. Find exactly what you're looking for.",
    },
  ];

  return (
    <>
      <div className="min-h-screen bg-white dark:bg-background">
        <DynamicMainHero
          pageSlug="how-it-works"
          fallbackTitle="How Searchshop Works"
          fallbackSubtitle="America's largest multi-vehicle marketplace connects you with trusted dealers to find your perfect vehicle."
        />

        {/* Steps Section */}
        <section className="py-6 border-b">
          <div className="max-w-screen-2xl mx-auto px-4 md:px-[10%]">
            <h2 className="text-3xl font-bold text-center mb-12">
              Your Journey to the Perfect Vehicle
            </h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
              {steps.map((step, index) => (
                <Card key={index}>
                  <CardContent className="p-6 text-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <step.icon className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-bold mb-3">{step.title}</h3>
                    <p className="text-muted-foreground">{step.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="py-6 border-b">
          <div className="max-w-screen-2xl mx-auto px-4 md:px-[10%]">
            <h2 className="text-3xl font-bold text-center mb-4">
              Why Choose Searchshop?
            </h2>
            <p className="text-lg text-muted-foreground text-center mb-12 max-w-3xl mx-auto">
              We've built the most comprehensive vehicle marketplace to make your search easier and more efficient.
            </p>
            <div className="grid md:grid-cols-3 gap-8">
              {features.map((feature, index) => (
                <div key={index} className="text-center">
                  <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <feature.icon className="w-8 h-8 text-primary" />
                  </div>
                  <h3 className="text-xl font-bold mb-3">{feature.title}</h3>
                  <p className="text-muted-foreground">{feature.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-6">
          <div className="max-w-screen-2xl mx-auto px-4 md:px-[10%] text-center">
            <h2 className="text-3xl font-bold mb-6">Ready to Get Started?</h2>
            <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
              Join thousands of happy customers who found their perfect vehicle on Searchshop.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <Button onClick={() => setLocation("/")}>
                Browse All Vehicles
              </Button>
              <Button 
                onClick={() => setLocation("/vehiscore")}
                className="bg-gradient-to-r from-[#5B89FF] via-[#A770EF] to-[#FF6EFF] hover:opacity-90 text-white border-0 shadow-lg hover:shadow-xl transition-all duration-200 no-default-hover-elevate"
              >
                Try Vehiscore™
              </Button>
            </div>
          </div>
        </section>
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}
