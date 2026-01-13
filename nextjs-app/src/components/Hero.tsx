"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AutocompleteSearchInput } from "@/components/AutocompleteSearchInput";
import { useZipcode } from "@/hooks/use-zipcode";
import { useVertical } from "@/hooks/useVertical";
import heroImage from "@assets/generated_images/RV_hero_banner_image_4cdb1747.png";

export default function Hero() {
  const router = useRouter();
  const { savedZipcode } = useZipcode();
  const { vertical } = useVertical();
  const [searchQuery, setSearchQuery] = useState("");
  const [zipCode, setZipCode] = useState(savedZipcode || "");

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (searchQuery) params.set("q", searchQuery);
    if (zipCode) params.set("zipCode", zipCode);
    router.push(`/${vertical}/search?${params.toString()}`);
  };

  return (
    <div className="relative h-[400px] md:h-[500px] w-full">
      <div 
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${heroImage})` }}
      >
        <div className="absolute inset-0 bg-black/40" />
      </div>
      
      <div className="relative h-full flex items-center justify-center px-4 pt-16">
        <div className="max-w-3xl w-full text-center">
          <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold uppercase tracking-wide text-white mb-4">
            Find Your Perfect Vehicle
          </h1>
          <p className="text-lg md:text-xl text-white/90 max-w-3xl mx-auto mb-8">
            Search thousands of ATVs, Autos, Boats, and RVs
          </p>
          
          <div className="bg-white dark:bg-gray-900 rounded-lg px-4 pt-4 pb-3 md:p-6 shadow-xl relative z-50 overflow-visible">
            <div className="flex flex-col md:flex-row gap-3">
              <AutocompleteSearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                onSuggestionSelect={(suggestion) => {
                  setSearchQuery(suggestion.value);
                  setTimeout(handleSearch, 100);
                }}
                placeholder="Search by make, model, or keyword..."
                data-testid="input-search"
                vertical={vertical}
                autoFocus={false}
              />
              <div className="flex-1 relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  placeholder="ZIP Code"
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  className="pl-10 h-10"
                  data-testid="input-location"
                />
              </div>
              <Button 
                size="default"
                className="md:w-auto md:min-h-10 md:h-10 w-full min-h-[44px]" 
                onClick={handleSearch}
                data-testid="button-search"
              >
                Search RVs
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
