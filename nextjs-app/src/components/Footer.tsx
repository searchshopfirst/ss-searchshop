"use client";

import { useState } from "react";
import { Facebook, Instagram, Youtube, Linkedin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { FooterPopularSearches } from "@/components/PopularSearches";

export default function Footer() {
  const [email, setEmail] = useState("");
  const { toast } = useToast();

  // Newsletter subscription mutation
  const subscribeNewsletter = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/contact-submissions", {
        name: "Newsletter Subscriber",
        email,
        subject: "Newsletter Subscription",
        message: "User subscribed to newsletter",
        inquiryType: "newsletter",
      });
    },
    onSuccess: () => {
      toast({
        title: "Subscribed!",
        description: "Thank you for subscribing to our newsletter.",
      });
      setEmail("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to subscribe. Please try again later.",
        variant: "destructive",
      });
    },
  });

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email || !email.includes('@')) {
      toast({
        title: "Invalid Email",
        description: "Please enter a valid email address.",
        variant: "destructive",
      });
      return;
    }

    subscribeNewsletter.mutate();
  };

  return (
    <footer className="bg-card pb-20 md:pb-0" style={{ borderTop: '3px solid hsl(206, 80%, 39%)' }}>
      {/* Newsletter Section */}
      <div 
        style={{
          borderBottom: '1px solid #e8ecef',
          background: 'linear-gradient(to bottom, hsl(206 80% 39% / 0.08), hsl(210 12% 91% / 0.04), hsl(var(--card)))'
        }}
      >
        <div className="mx-auto px-4 md:px-[10%] py-8" style={{ maxWidth: '1800px' }}>
          <div className="max-w-2xl mx-auto text-center">
            <h3 className="font-bold text-xl mb-2" style={{ color: 'hsl(206, 80%, 39%)' }}>Subscribe to Our Newsletter</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Get the latest vehicle listings, buying tips, and exclusive deals delivered to your inbox.
            </p>
            <form onSubmit={handleNewsletterSubmit} className="flex gap-2 max-w-md mx-auto">
              <Input 
                type="email" 
                placeholder="Enter your email" 
                className="flex-1"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                data-testid="input-newsletter-email"
              />
              <Button type="submit" disabled={subscribeNewsletter.isPending} data-testid="button-newsletter-subscribe">
                {subscribeNewsletter.isPending ? "Subscribing..." : "Subscribe"}
              </Button>
            </form>
          </div>
        </div>
      </div>

      <div 
        className="w-full"
        style={{
          background: 'linear-gradient(to bottom, hsl(var(--card)), hsl(210 8% 90% / 0.2))'
        }}
      >
        <div className="mx-auto px-4 md:px-[10%] py-12" style={{ maxWidth: '1800px' }}>
        {/* About Searchshop */}
        <div className="mb-12 max-w-4xl mx-auto text-center">
          <h3 className="font-bold text-lg mb-4" style={{ color: 'hsl(206, 80%, 39%)' }}>About Searchshop</h3>
          <p className="text-sm text-muted-foreground mb-6">
            Searchshop is committed to improving the vehicle buying experience for everyone, by offering a large selection of new and used vehicles with transparency to help consumers make the right choices. Use our tools to analyze prices, read reviews, research pricing history, and search thousand of listings.
          </p>
          <div className="flex gap-1 justify-center">
            <h4 className="font-semibold text-sm mb-3 mr-3">Connect With Us:</h4>
            <div className="flex gap-3">
              <a href="https://www.facebook.com/officialsearchshop/" target="_blank" rel="noopener noreferrer" className="hover-elevate p-2 rounded-md" data-testid="link-facebook">
                <Facebook className="w-5 h-5" />
              </a>
              <a href="https://www.youtube.com/@officialsearchshop" target="_blank" rel="noopener noreferrer" className="hover-elevate p-2 rounded-md" data-testid="link-youtube">
                <Youtube className="w-5 h-5" />
              </a>
              <a href="https://www.linkedin.com/company/searchshop/" target="_blank" rel="noopener noreferrer" className="hover-elevate p-2 rounded-md" data-testid="link-linkedin">
                <Linkedin className="w-5 h-5" />
              </a>
              <a href="https://www.instagram.com/searchshopofficial/" target="_blank" rel="noopener noreferrer" className="hover-elevate p-2 rounded-md" data-testid="link-instagram">
                <Instagram className="w-5 h-5" />
              </a>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 border-t pt-8 px-4 md:px-0">
          <div>
            <h4 className="font-semibold mb-4 text-sm" style={{ color: 'hsl(206, 80%, 39%)' }}>Browse Vehicles</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <a href="/atv" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-atv">
                  ATVs & UTVs
                </a>
              </li>
              <li>
                <a href="/auto" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-auto">
                  Autos
                </a>
              </li>
              <li>
                <a href="/boat" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-boat">
                  Boats & PWCs
                </a>
              </li>
              <li>
                <a href="/cycle" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-cycle">
                  Motorcycles
                </a>
              </li>
              <li>
                <a href="/rv" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-rv">
                  RVs
                </a>
              </li>
              <li>
                <a href="/snowmobile" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-snowmobile">
                  Snowmobiles
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold mb-4 text-sm" style={{ color: 'hsl(206, 80%, 39%)' }}>Resources</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <a href="/how-it-works" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-how-it-works">
                  How It Works
                </a>
              </li>
              <li>
                <a href="/for-dealers" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-for-dealers">
                  Dealers
                </a>
              </li>
              <li>
                <a href="/for-dealers" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-become-dealer">
                  Become a Dealer
                </a>
              </li>
              <li>
                <a href="/resources" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-resources">
                  All Resources
                </a>
              </li>
              <li>
                <a href="/vehiscore" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-vehiscore">
                  Vehiscore™
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold mb-4 text-sm" style={{ color: 'hsl(206, 80%, 39%)' }}>Company</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <a href="/about" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-about">
                  About Us
                </a>
              </li>
              <li>
                <a href="/contact" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-contact">
                  Contact
                </a>
              </li>
              <li>
                <a href="/for-dealers" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-advertise">
                  Advertise With Us
                </a>
              </li>
              <li>
                <a href="/privacy" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-privacy">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="/terms" className="text-muted-foreground hover:text-foreground" data-testid="link-footer-terms">
                  Terms of Service
                </a>
              </li>
            </ul>
          </div>

          <FooterPopularSearches />
        </div>

        <div className="border-t mt-8 pt-8 px-4 md:px-0">
          <div className="flex items-center justify-center">
            <p className="text-sm text-muted-foreground">
              &copy; {new Date().getFullYear()} Searchshop. All rights reserved.
            </p>
          </div>
        </div>
        </div>
      </div>
    </footer>
  );
}
