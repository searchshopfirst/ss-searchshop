import { useEffect } from "react";
import { useLocation } from "wouter";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Rocket, ArrowLeft, Bell } from "lucide-react";
import { VerticalIcon, VERTICAL_ICONS, type VerticalSlug } from "@/components/VerticalIcons";

interface ComingSoonProps {
  vertical: "atv" | "auto" | "boat" | "cycle" | "snowmobile";
}

const verticalInfo = {
  atv: {
    title: "ATVs & UTVs",
    description: "All-terrain vehicles and utility task vehicles for work and recreation",
  },
  auto: {
    title: "Autos",
    description: "Cars, trucks, and SUVs for every lifestyle and budget",
  },
  boat: {
    title: "Boats & PWCs",
    description: "Boats, yachts, and personal watercraft for water adventures",
  },
  cycle: {
    title: "Motorcycles",
    description: "Motorcycles and scooters for the open road",
  },
  snowmobile: {
    title: "Snowmobiles",
    description: "Snowmobiles for winter exploration and fun",
  }
};

export default function ComingSoon({ vertical }: ComingSoonProps) {
  const [, navigate] = useLocation();
  const info = verticalInfo[vertical];

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  return (
    <>
      <div className="min-h-screen bg-white dark:bg-background">
        <div className="container mx-auto px-4 py-6 max-w-screen-xl">
          <div className="max-w-3xl mx-auto text-center">
            <div className="mb-8">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/10 mb-6">
                <Rocket className="w-10 h-10 text-primary" />
              </div>
              <h1 className="text-5xl font-bold mb-4" data-testid="heading-coming-soon">
                {info.title} Coming Soon!
              </h1>
              <p className="text-xl text-muted-foreground mb-8">
                {info.description}
              </p>
            </div>

            <Card className="mb-8">
              <CardContent className="py-12">
                <div className="mb-6 flex justify-center">
                  <VerticalIcon vertical={vertical as VerticalSlug} size="xl" showBackground />
                </div>
                <h2 className="text-2xl font-bold mb-4">
                  We're Working on Something Exciting
                </h2>
                <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
                  Our team is hard at work bringing you the best marketplace for {info.title.toLowerCase()}. 
                  We're building advanced search tools, detailed listings, and expert resources to help you 
                  find your perfect vehicle.
                </p>
                
                <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                  <Button 
                    size="lg"
                    onClick={() => navigate("/")}
                    data-testid="button-back-home"
                  >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Home
                  </Button>
                  <Button 
                    size="lg"
                    variant="outline"
                    onClick={() => navigate("/rv")}
                    data-testid="button-browse-rvs"
                  >
                    Browse RVs Now
                  </Button>
                </div>
              </CardContent>
            </Card>

            <div className="bg-muted/20 rounded-lg p-8">
              <Bell className="w-8 h-8 mx-auto mb-4 text-primary" />
              <h3 className="text-lg font-semibold mb-2">
                Want to be notified when we launch?
              </h3>
              <p className="text-sm text-muted-foreground mb-4">
                While we finish building the {info.title.toLowerCase()} marketplace, check out our 
                comprehensive RV listings and tools.
              </p>
              <Button 
                variant="default"
                onClick={() => navigate("/contact")}
                data-testid="button-contact-us"
              >
                Contact Us
              </Button>
            </div>
          </div>
        </div>
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}
