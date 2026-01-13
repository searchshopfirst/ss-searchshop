import { useEffect } from "react";
import BackToTop from "@/components/BackToTop";
import Footer from "@/components/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Target, Users, TrendingUp, Heart, ArrowRight } from "lucide-react";
import BreadcrumbNav from "@/components/BreadcrumbNav";
import { Link } from "wouter";
import heroImage from "@assets/stock_images/happy_family_enjoyin_4b810b78.jpg";
import storyImage from "@assets/stock_images/scenic_road_trip_adv_bdac3320.jpg";
import boatingImage from "@assets/stock_images/people_boating_on_la_d7d21476.jpg";
import communityImage from "@assets/stock_images/diverse_people_commu_3b62bfa9.jpg";
import adventureImage from "@assets/stock_images/happy_family_enjoyin_f23b183d.jpg";

export default function AboutUs() {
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
        <div className="max-w-screen-2xl mx-auto px-4 md:px-[10%] pt-6">
          <BreadcrumbNav 
            items={[
              { label: "Home", href: "/" },
              { label: "About Us" }
            ]} 
            className="mb-6"
          />
        </div>

        {/* Hero Section with Image */}
        <div className="relative mb-12 overflow-hidden">
          <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${typeof heroImage === 'string' ? heroImage : heroImage.src})` }}></div>
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/50 to-black/30"></div>
          <div className="relative container mx-auto px-4 py-12 md:py-20 max-w-screen-xl">
            <div className="max-w-3xl">
              <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold uppercase tracking-wide text-white mb-4" data-testid="heading-about-us">
                About Searchshop
              </h1>
              <p className="text-lg md:text-xl text-white/90">
                We're on a mission to transform the way people buy and sell vehicles, making the process transparent, efficient, and enjoyable for everyone.
              </p>
            </div>
          </div>
        </div>

        <div className="container mx-auto px-4 py-12 max-w-screen-xl">
          <div className="max-w-6xl mx-auto">

            {/* Our Story Section with Image */}
            <div className="mb-16">
              <h2 className="text-3xl font-bold mb-8 text-center">Our Story</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                <div className="space-y-4 text-muted-foreground">
                  <p>
                    Searchshop was born from a simple observation: buying a vehicle shouldn't be complicated, 
                    stressful, or full of uncertainty. Whether you're looking for an RV for your next adventure, 
                    a boat for weekend getaways, or any other vehicle, the process should be straightforward 
                    and transparent.
                  </p>
                  <p>
                    We started with RVs because we saw an opportunity to bring modern technology and 
                    transparency to a market that desperately needed it. Our platform combines powerful 
                    search tools, comprehensive listings, intelligent recommendations, and market insights 
                    to help you make confident decisions.
                  </p>
                  <p>
                    Today, we're proud to serve thousands of buyers and dealers, and we're just getting started. 
                    Our expansion into ATVs, autos, boats, motorcycles, and snowmobiles reflects our commitment 
                    to becoming your trusted partner for all vehicle purchases.
                  </p>
                </div>
                <div className="rounded-lg overflow-hidden">
                  <img 
                    src={typeof storyImage === 'string' ? storyImage : storyImage.src} 
                    alt="Scenic road trip adventure" 
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
              <Card>
                <CardContent className="p-6">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                    <Target className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="text-xl font-bold mb-3">Our Mission</h3>
                  <p className="text-muted-foreground">
                    To empower buyers with the information, tools, and confidence they need to find 
                    their perfect vehicle while helping dealers reach the right customers efficiently.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                    <TrendingUp className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="text-xl font-bold mb-3">Our Vision</h3>
                  <p className="text-muted-foreground">
                    To become the most trusted and comprehensive multi-vertical vehicle marketplace, 
                    where transparency and technology create the best buying experience possible.
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Lifestyle Images Showcase */}
            <div className="mb-16">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="rounded-lg overflow-hidden h-64">
                  <img 
                    src={typeof boatingImage === 'string' ? boatingImage : boatingImage.src} 
                    alt="People enjoying boating lifestyle" 
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="rounded-lg overflow-hidden h-64">
                  <img 
                    src={typeof adventureImage === 'string' ? adventureImage : adventureImage.src} 
                    alt="Family enjoying outdoor adventure" 
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="mb-16">
              <h2 className="text-3xl font-bold mb-8 text-center">What Sets Us Apart</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card>
                  <CardContent className="p-6 text-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <Users className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-lg font-bold mb-2">Transparency First</h3>
                    <p className="text-sm text-muted-foreground">
                      We believe in honest pricing, detailed information, and market insights 
                      that help you understand true value.
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6 text-center">
                    <div className="w-16 h-16 rounded-full bg-gradient-to-br from-amber-100 to-orange-100 flex items-center justify-center mx-auto mb-4">
                      <Target className="w-8 h-8 text-amber-600" />
                    </div>
                    <h3 className="text-lg font-bold mb-2">Scout Technology</h3>
                    <p className="text-sm text-muted-foreground">
                      Scout, your personal vehicle guide, helps you find exactly what 
                      you're looking for with intelligent matching.
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-6 text-center">
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                      <Heart className="w-8 h-8 text-primary" />
                    </div>
                    <h3 className="text-lg font-bold mb-2">Customer Focused</h3>
                    <p className="text-sm text-muted-foreground">
                      Every feature we build starts with understanding your needs and 
                      making your experience better.
                    </p>
                  </CardContent>
                </Card>
              </div>
            </div>

            {/* Community Section with Image */}
            <div className="mb-16">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
                <div className="rounded-lg overflow-hidden order-2 md:order-1">
                  <img 
                    src={typeof communityImage === 'string' ? communityImage : communityImage.src} 
                    alt="Our diverse community" 
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="order-1 md:order-2">
                  <h2 className="text-3xl font-bold mb-4">Join Our Community</h2>
                  <p className="text-muted-foreground mb-4">
                    We're building more than a marketplace—we're creating a community of vehicle enthusiasts, 
                    adventurers, and dealers who share a passion for quality vehicles and transparent transactions.
                  </p>
                  <p className="text-muted-foreground">
                    Whether you're a weekend warrior, full-time traveler, or trusted dealer, 
                    you're part of the Searchshop family.
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-muted/20 rounded-lg p-8 text-center">
              <h2 className="text-2xl font-bold mb-4">Ready to Find Your Perfect Vehicle?</h2>
              <p className="text-muted-foreground mb-6 max-w-2xl mx-auto">
                Join thousands of buyers who trust Searchshop to help them make informed decisions.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href="/">
                  <Button data-testid="button-browse-vehicles">
                    Browse Vehicles
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
                <Link href="/contact">
                  <Button variant="outline" data-testid="button-contact-us">
                    Contact Us
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Footer />
      <BackToTop />
    </>
  );
}
