import { useEffect } from "react";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { BookOpen, Calculator, FileText, TrendingUp } from "lucide-react";
import DynamicMainHero from "@/components/DynamicMainHero";

export default function Resources() {
  const [, setLocation] = useLocation();

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  const resourceCategories = [
    {
      icon: BookOpen,
      title: "Buyer's Guides",
      description: "Comprehensive guides to help you choose the right vehicle for your needs and budget.",
      link: "/rv/buyers-guide",
      linkText: "View RV Buyer's Guide",
    },
    {
      icon: Calculator,
      title: "Pricing Tools",
      description: "Calculate payments, compare prices, and understand the true cost of ownership.",
      link: "/pricing-tools",
      linkText: "Try Pricing Calculator",
    },
    {
      icon: TrendingUp,
      title: "Vehiscore",
      description: "Personalized vehicle matching based on your unique preferences and lifestyle.",
      link: "/vehiscore",
      linkText: "Try Vehiscore",
    },
    {
      icon: FileText,
      title: "Articles",
      description: "Expert insights, tips, and news to help you make the most of your vehicle ownership journey.",
      link: "/articles",
      linkText: "Browse Articles",
    },
  ];

  return (
    <>
      <div className="min-h-screen bg-white dark:bg-background">
        <DynamicMainHero
          pageSlug="resources"
          fallbackTitle="Resources & Tools"
          fallbackSubtitle="Everything you need to make informed decisions about your vehicle purchase."
        />

        {/* Resources Grid */}
        <section className="py-6">
          <div className="max-w-screen-2xl mx-auto px-4 md:px-[10%]">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
              {resourceCategories.map((resource, index) => (
                <Card key={index} className="hover-elevate cursor-pointer">
                  <CardContent className="p-4 lg:p-5">
                    <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-3">
                      <resource.icon className="w-6 h-6 text-primary" />
                    </div>
                    <h3 className="text-lg lg:text-xl font-bold mb-2">{resource.title}</h3>
                    <p className="text-sm text-muted-foreground mb-4 line-clamp-3">{resource.description}</p>
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="w-full"
                      onClick={() => setLocation(resource.link)}
                    >
                      {resource.linkText}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-6 bg-muted/20">
          <div className="max-w-screen-2xl mx-auto px-4 md:px-[10%] text-center">
            <h2 className="text-3xl font-bold mb-6">Still Have Questions?</h2>
            <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
              Our team is here to help you find the perfect vehicle. Contact us or start browsing our inventory.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <Button onClick={() => setLocation("/contact")}>
                Contact Us
              </Button>
              <Button variant="outline" onClick={() => setLocation("/")}>
                Browse Vehicles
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
