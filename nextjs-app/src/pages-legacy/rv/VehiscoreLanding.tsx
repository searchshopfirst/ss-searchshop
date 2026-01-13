import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DISTANCE_OPTIONS } from "@shared/vehiscore-config";
import { Sparkles, ArrowRight, Target, TrendingUp, Star, MapPin, Loader2 } from "lucide-react";
import Footer from "@/components/Footer";
import { AdZone } from "@/components/AdZone";
import { HeroAdSection } from "@/components/layout/HeroAdSection";
import DynamicMainHero from "@/components/DynamicMainHero";
import { useZipcode } from "@/hooks/use-zipcode";
import { useLocationDetection } from "@/hooks/use-location-detection";
import { useToast } from "@/hooks/use-toast";

export default function VehiscoreLanding() {
  const [, setLocation] = useLocation();
  const { savedZipcode } = useZipcode();
  const { toast } = useToast();
  const [zipCode, setZipCode] = useState("");
  const [distance, setDistance] = useState("250"); // Default to 250 miles
  const [detectingLocation, setDetectingLocation] = useState(false);

  // Initialize zipcode from saved value
  useEffect(() => {
    if (savedZipcode) {
      setZipCode(savedZipcode);
    }
  }, [savedZipcode]);

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  const { data: locationData } = useLocationDetection();

  const handleUseCurrentLocation = () => {
    setDetectingLocation(true);
    try {
      if (locationData?.postal) {
        setZipCode(locationData.postal);
        toast({
          title: "Location detected",
          description: `Using ZIP code: ${locationData.postal}${locationData.city ? ` (${locationData.city}, ${locationData.regionCode})` : ''}`,
        });
      } else {
        toast({
          title: "Location not found",
          description: "Please enter your ZIP code manually.",
          variant: "destructive",
        });
      }
    } finally {
      setDetectingLocation(false);
    }
  };

  const handleStartQuiz = () => {
    if (!zipCode.trim()) {
      return;
    }
    // Don't pass shopType - it will be asked as the first question in the quiz
    setLocation(`/vehiscore/quiz?zipCode=${zipCode}&distance=${distance}`);
  };

  return (
    <>
      <div className="min-h-screen bg-white dark:bg-background">
        <DynamicMainHero
          pageSlug="vehiscore"
          fallbackTitle="Let Scout Find Your Perfect Match"
          fallbackSubtitle="Answer a few simple questions and Scout will discover vehicles tailored to your needs."
          fallbackBadgeText="Vehiscore"
          fallbackBadgeVariant="scout"
        />

        <div 
          className="mx-auto pt-6" 
          style={{ 
            maxWidth: '1800px', 
            background: 'hsl(var(--background))'
          }}
        >
          <section className="py-6">
            <div className="px-4 md:px-[10%]">
              <Card className="max-w-2xl mx-auto">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="w-5 h-5 text-primary" />
                  Start Your Vehicle Search
                </CardTitle>
                <CardDescription>
                  Tell us what you're looking for and where you're located
                </CardDescription>
              </CardHeader>
              
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="zip-code" data-testid="label-zip-code">
                    Your ZIP Code
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="zip-code"
                      data-testid="input-zip-code"
                      type="text"
                      placeholder="Enter ZIP code"
                      value={zipCode}
                      onChange={(e) => setZipCode(e.target.value)}
                      maxLength={5}
                      className="h-10 flex-1"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleUseCurrentLocation}
                      disabled={detectingLocation}
                      className="h-10 gap-2"
                      data-testid="button-use-location"
                    >
                      {detectingLocation ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Detecting...
                        </>
                      ) : (
                        <>
                          <MapPin className="w-4 h-4" />
                          Use Current Location
                        </>
                      )}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    We'll find vehicles near your location
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="distance" data-testid="label-distance">
                    Search Radius
                  </Label>
                  <Select value={distance} onValueChange={setDistance}>
                    <SelectTrigger id="distance" data-testid="select-distance" className="h-10">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DISTANCE_OPTIONS.map((dist) => (
                        <SelectItem 
                          key={dist.value} 
                          value={dist.value.toString()} 
                          data-testid={`option-distance-${dist.value}`}
                        >
                          {dist.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex justify-center">
                  <Button
                    size="lg"
                    className="w-full max-w-md bg-gradient-to-r from-[#5B89FF] via-[#A770EF] to-[#FF6EFF] hover:opacity-90 text-white border-0 shadow-lg hover:shadow-xl transition-all duration-200 no-default-hover-elevate disabled:opacity-50 disabled:cursor-not-allowed"
                    onClick={handleStartQuiz}
                    disabled={!zipCode.trim()}
                    data-testid="button-start-quiz"
                  >
                    Start Vehiscore Quiz
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
              </Card>
            </div>
          </section>

          <section className="py-6 px-4 bg-card/50">
          <div className="max-w-screen-2xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-3xl font-bold mb-4 text-foreground">How Vehiscore Works</h2>
              <p className="text-muted-foreground max-w-2xl mx-auto">
                Our intelligent matching algorithm analyzes your preferences to find the best vehicles for you
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
              <Card>
                <CardHeader>
                  <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                    <Target className="w-6 h-6 text-primary" />
                  </div>
                  <CardTitle className="text-xl">Answer Questions</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">
                    Tell us about your needs, budget, and preferences through our smart questionnaire
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                    <TrendingUp className="w-6 h-6 text-primary" />
                  </div>
                  <CardTitle className="text-xl">AI Analysis</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">
                    Our algorithm scores each vehicle based on how well it matches your requirements
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                    <Star className="w-6 h-6 text-primary" />
                  </div>
                  <CardTitle className="text-xl">Get Results</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">
                    View your personalized matches ranked by compatibility with detailed reasoning
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

          {/* Ad Zone - Vehiscore Bottom */}
          <div className="py-6 flex justify-center">
            <AdZone zoneKey="vehiscore-bottom" />
          </div>
        </div>

        <Footer />
      </div>
    </>
  );
}
