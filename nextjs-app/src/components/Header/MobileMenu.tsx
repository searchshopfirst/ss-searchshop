"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, User, Heart, Bell, Settings, LogOut, Sparkles, Search, Tag, DollarSign, MapPin, BookOpen, Calculator, Compass, ShoppingBag, CreditCard, HelpCircle, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { AutocompleteSearchInput } from "@/components/AutocompleteSearchInput";
import { getAllVerticals } from "@/config/verticals";
import logoUrl from "@assets/2024newlogo@2x_1761498247150.png";
import {
  rvNavImage,
  boatNavImage,
  cycleNavImage,
  atvNavImage,
  autoNavImage,
  snowmobileNavImage,
} from "./types";

interface MobileMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentVertical: string;
  user: any;
  isLoading: boolean;
  hasSavedVehicles: boolean;
  savedVehiclesCount: number;
  onOpenAuth: () => void;
  onLogout: () => void;
  isLoggingOut: boolean;
}

export function MobileMenu({
  open,
  onOpenChange,
  currentVertical,
  user,
  isLoading,
  hasSavedVehicles,
  savedVehiclesCount,
  onOpenAuth,
  onLogout,
  isLoggingOut,
}: MobileMenuProps) {
  const router = useRouter();
  const [mobileSearchQuery, setMobileSearchQuery] = useState("");
  const [researchOpen, setResearchOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent 
        side="left" 
        className="w-full sm:w-[400px] sm:max-w-[400px] overflow-y-auto"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <SheetHeader className="border-b pb-4">
          <SheetTitle className="flex items-center gap-2">
            <img src={typeof logoUrl === 'string' ? logoUrl : logoUrl.src} alt="Searchshop" className="h-[1.1rem] w-auto" width={224} height={18} />
          </SheetTitle>
        </SheetHeader>

        <div className="mt-6">
          <form 
            onSubmit={(e) => {
              e.preventDefault();
              if (mobileSearchQuery.trim()) {
                const searchVertical = currentVertical || "rv";
                router.push(`/${searchVertical}/search?q=${encodeURIComponent(mobileSearchQuery.trim())}`);
                onOpenChange(false);
              }
            }}
            className="relative"
          >
            <AutocompleteSearchInput
              value={mobileSearchQuery}
              onChange={setMobileSearchQuery}
              onSuggestionSelect={(suggestion) => {
                setMobileSearchQuery(suggestion.value);
                const targetVertical = suggestion.vertical || currentVertical || "rv";
                router.push(`/${targetVertical}/search?q=${encodeURIComponent(suggestion.value)}`);
                onOpenChange(false);
              }}
              placeholder="Search all vehicles..."
              data-testid="input-mobile-search"
              vertical="all"
              autoFocus={false}
            />
          </form>
        </div>

        <div className="mt-6">
          <div className="px-3 mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: 'hsl(206, 80%, 39%)' }}>Shop by Type</h3>
            <a href="/categories" className="text-xs font-medium text-primary hover:underline" onClick={() => onOpenChange(false)}>View All</a>
          </div>
          <div className="grid grid-cols-3 gap-3 px-3">
            {[
              { id: 'rv', href: '/rv/', image: rvNavImage, label: 'RVs' },
              { id: 'boat', href: '/boat/', image: boatNavImage, label: 'Boats' },
              { id: 'auto', href: '/auto/', image: autoNavImage, label: 'Autos' },
              { id: 'cycle', href: '/cycle/', image: cycleNavImage, label: 'Cycles' },
              { id: 'atv', href: '/atv/', image: atvNavImage, label: 'ATVs' },
              { id: 'snowmobile', href: '/snowmobile/', image: snowmobileNavImage, label: 'Sleds' },
            ].map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={() => onOpenChange(false)}
                data-testid={`link-mobile-${item.id}`}
              >
                <Card 
                  style={{ backgroundColor: '#FFFFFF', borderColor: currentVertical === item.id ? 'hsl(206, 80%, 39%)' : '#E8ECF0' }}
                  className={`hover-elevate active-elevate-2 cursor-pointer aspect-square hover:border-primary/50 hover:shadow-[0_0_0_1px_hsl(206,80%,39%,0.2)] transition-all p-0 ${currentVertical === item.id ? 'ring-2 ring-primary/20' : ''}`}
                >
                  <CardContent className="p-0 h-full flex flex-col">
                    <div className="flex items-center justify-center overflow-hidden flex-1 rounded-t-lg" style={{ backgroundColor: '#FFFFFF' }}>
                      <img src={item.image} alt={item.label} className="w-full h-full object-contain" />
                    </div>
                    <div className="text-center py-2">
                      <span className="text-sm font-bold">{item.label}</span>
                    </div>
                  </CardContent>
                </Card>
              </a>
            ))}
          </div>
        </div>

        <nav className="flex flex-col mt-6">
          <div className="px-3 mb-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Marketplace</h3>
          </div>
          <div className="flex flex-col gap-1">
            <a 
              href="/categories" 
              className="flex items-center gap-3 text-sm font-medium hover-elevate px-3 py-2.5 rounded-md" 
              onClick={() => onOpenChange(false)}
              data-testid="link-mobile-shop"
            >
              <Search className="w-4 h-4 text-muted-foreground" />
              Shop All Vehicles
            </a>

            <a 
              href="/sell" 
              className="flex items-center gap-3 text-sm font-medium hover-elevate px-3 py-2.5 rounded-md" 
              onClick={() => onOpenChange(false)}
              data-testid="link-mobile-sell"
            >
              <Tag className="w-4 h-4 text-muted-foreground" />
              Sell/Trade Your Vehicle
            </a>

            <a 
              href="/dealers" 
              className="flex items-center gap-3 text-sm font-medium hover-elevate px-3 py-2.5 rounded-md" 
              onClick={() => onOpenChange(false)}
              data-testid="link-mobile-find-dealer"
            >
              <MapPin className="w-4 h-4 text-muted-foreground" />
              Find a Dealer
            </a>

            <a 
              href="/financing"
              className="flex items-center gap-3 text-sm font-medium hover-elevate px-3 py-2.5 rounded-md" 
              onClick={() => onOpenChange(false)}
              data-testid="link-mobile-financing"
            >
              <CreditCard className="w-4 h-4 text-muted-foreground" />
              Financing
            </a>

            <a 
              href="/accessories" 
              className="flex items-center gap-3 text-sm font-medium hover-elevate px-3 py-2.5 rounded-md" 
              onClick={() => onOpenChange(false)}
              data-testid="link-mobile-accessories"
            >
              <ShoppingBag className="w-4 h-4 text-muted-foreground" />
              Accessories
            </a>
          </div>

          <Separator className="my-4 mx-3" />

          <div className="px-3 mb-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Research & Tools</h3>
          </div>
          <div className="flex flex-col gap-1">
            <a 
              href="/discover" 
              className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium hover-elevate rounded-md"
              style={{ color: 'hsl(206, 80%, 39%)' }}
              onClick={() => onOpenChange(false)}
              data-testid="link-mobile-discover"
            >
              <Sparkles className="w-4 h-4" style={{ color: 'hsl(206, 80%, 39%)' }} />
              Discover
            </a>

            <a
              href="/buyers-guide"
              className="flex items-center gap-3 text-sm font-medium px-3 py-2.5 rounded-md hover-elevate"
              onClick={() => onOpenChange(false)}
              data-testid="link-mobile-buyers-guide-root"
            >
              <BookOpen className="w-4 h-4 text-muted-foreground" />
              Buyer's Guides
            </a>

            <a
              href="/pricing-tools"
              className="flex items-center gap-3 text-sm font-medium px-3 py-2.5 rounded-md hover-elevate"
              onClick={() => onOpenChange(false)}
              data-testid="link-mobile-pricing-tools-root"
            >
              <Calculator className="w-4 h-4 text-muted-foreground" />
              Pricing Tools
            </a>

            <a
              href="/vehiscore"
              className="flex items-center gap-3 text-sm font-medium px-3 py-2.5 rounded-md hover-elevate"
              onClick={() => onOpenChange(false)}
              data-testid="link-mobile-vehiscore"
            >
              <Compass className="w-4 h-4 text-muted-foreground" />
              Vehiscore
            </a>

            <a
              href="/articles"
              className="flex items-center gap-3 text-sm font-medium px-3 py-2.5 rounded-md hover-elevate"
              onClick={() => onOpenChange(false)}
              data-testid="link-mobile-articles-root"
            >
              <BookOpen className="w-4 h-4 text-muted-foreground" />
              Articles
            </a>

            <a
              href="/resources"
              className="flex items-center gap-3 text-sm px-3 py-2.5 rounded-md hover-elevate text-muted-foreground"
              onClick={() => onOpenChange(false)}
              data-testid="link-mobile-all-resources"
            >
              View All Resources
            </a>
          </div>

          <Separator className="my-4 mx-3" />

          <div className="px-3 mb-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Support</h3>
          </div>
          <div className="flex flex-col gap-1">
            <a 
              href="/help" 
              className="flex items-center gap-3 text-sm font-medium hover-elevate px-3 py-2.5 rounded-md" 
              onClick={() => onOpenChange(false)}
              data-testid="link-mobile-help"
            >
              <HelpCircle className="w-4 h-4 text-muted-foreground" />
              Help Center
            </a>

            <a 
              href="/contact" 
              className="flex items-center gap-3 text-sm font-medium hover-elevate px-3 py-2.5 rounded-md" 
              onClick={() => onOpenChange(false)}
              data-testid="link-mobile-contact"
            >
              <MessageCircle className="w-4 h-4 text-muted-foreground" />
              Contact Us
            </a>
          </div>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
