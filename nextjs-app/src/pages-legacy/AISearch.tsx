import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Sparkles, MapPin, ArrowRight, Loader2, MessageSquare, Zap, Brain, TrendingUp, Building2, Car } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import SEOHead from "@/components/SEOHead";
import { useZipcode } from "@/hooks/use-zipcode";
import Footer from "@/components/Footer";
import DynamicMainHero from "@/components/DynamicMainHero";

const examplePrompts = [
  {
    text: "Class A motorhomes under $100k with slide-outs",
    vertical: "rv"
  },
  {
    text: "Travel trailers from Jayco or Forest River under $40k",
    vertical: "rv"
  },
  {
    text: "Yamaha center console boats for fishing",
    vertical: "boat"
  },
  {
    text: "Kawasaki sport bikes for daily riding",
    vertical: "cycle"
  },
  {
    text: "Can-Am side-by-sides for off-road trails",
    vertical: "atv"
  },
  {
    text: "Chevrolet trucks for towing",
    vertical: "auto"
  },
  {
    text: "Ford vehicles with 4x4",
    vertical: "auto"
  },
  {
    text: "Grand Design fifth wheels with bunkhouse floorplans",
    vertical: "rv"
  }
];

const loadingMessages = [
  { icon: "🤔", text: "Reading your request..." },
  { icon: "🧠", text: "Understanding what you want..." },
  { icon: "🔍", text: "Searching through thousands of listings..." },
  { icon: "🎯", text: "Finding the perfect matches..." },
  { icon: "📊", text: "Analyzing prices and features..." },
  { icon: "✨", text: "Polishing your results..." },
  { icon: "🚀", text: "Almost there..." },
];

const trendingBrands = [
  { name: "Forest River", vertical: "rv", searches: "5.1k", trend: "+12%", searchUrl: "/rv/search?q=Forest+River" },
  { name: "Keystone", vertical: "rv", searches: "2.1k", trend: "+8%", searchUrl: "/rv/search?q=Keystone" },
  { name: "Grand Design", vertical: "rv", searches: "1.4k", trend: "+18%", searchUrl: "/rv/search?q=Grand+Design" },
  { name: "Yamaha", vertical: "cycle", searches: "1.2k", trend: "+15%", searchUrl: "/cycle/search?q=Yamaha" },
  { name: "Chevrolet", vertical: "auto", searches: "1.1k", trend: "+10%", searchUrl: "/auto/search?q=Chevrolet" },
  { name: "Can-Am", vertical: "atv", searches: "980", trend: "+22%", searchUrl: "/atv/search?q=Can-Am" },
];

const trendingVehicles = [
  { name: "Forest River RVs", vertical: "rv", type: "Travel Trailer", searches: "890", searchUrl: "/rv/search?q=Forest+River" },
  { name: "Keystone Travel Trailers", vertical: "rv", type: "Travel Trailer", searches: "760", searchUrl: "/rv/search?q=Keystone" },
  { name: "Kawasaki Sport Bikes", vertical: "cycle", type: "Sport Bike", searches: "680", searchUrl: "/cycle/search?cycleType=sport-bike" },
  { name: "Yamaha Center Consoles", vertical: "boat", type: "Center Console", searches: "540", searchUrl: "/boat/search?q=Yamaha" },
  { name: "Can-Am Side-by-Sides", vertical: "atv", type: "Side-by-Side", searches: "520", searchUrl: "/atv/search?atvType=side-by-side" },
  { name: "Ford Trucks", vertical: "auto", type: "Truck", searches: "490", searchUrl: "/auto/search?q=Ford" },
];

export default function AISearch() {
  const [, setLocation] = useLocation();
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [currentMessageIndex, setCurrentMessageIndex] = useState(0);
  const { savedZipcode } = useZipcode();

  useEffect(() => {
    if (!isLoading) {
      setCurrentMessageIndex(0);
      return;
    }

    const interval = setInterval(() => {
      setCurrentMessageIndex((prev) => (prev + 1) % loadingMessages.length);
    }, 2000);

    return () => clearInterval(interval);
  }, [isLoading]);

  const handleSearch = async (searchText: string) => {
    if (!searchText.trim()) return;

    setIsLoading(true);
    
    // Navigate to AI search results page with the query
    // The results page will handle parsing and fetching
    const params = new URLSearchParams();
    params.set("q", searchText.trim());
    params.set("vertical", "rv"); // Default vertical, will be detected from query
    
    setLocation(`/ai-search/results?${params.toString()}`);
  };

  const handlePromptClick = (promptText: string) => {
    setQuery(promptText);
    handleSearch(promptText);
  };

  return (
    <>
      <SEOHead
        title="AI Vehicle Search - Find Your Perfect RV, Boat, Motorcycle & More"
        description="Use natural language to find your perfect vehicle. Just describe what you're looking for and our AI will match you with the best listings from thousands of dealers."
        keywords={['ai vehicle search', 'natural language search', 'find vehicles ai', 'smart vehicle search', 'rv search', 'boat search']}
        ogType="website"
      />
      
      {/* AI Loading Overlay */}
      {isLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 backdrop-blur-sm">
          <div className="text-center space-y-6 p-8 animate-in fade-in duration-300">
            <div className="relative inline-flex items-center justify-center">
              <div className="absolute inset-0 bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-500 rounded-full opacity-30 blur-2xl animate-pulse" />
              <div className="relative flex items-center justify-center w-24 h-24 rounded-full bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-600 shadow-2xl">
                <Brain className="w-12 h-12 text-white animate-pulse" />
              </div>
              <Loader2 className="absolute w-32 h-32 text-purple-400 animate-spin" style={{ animationDuration: '3s' }} />
            </div>
            
            <div className="space-y-3 min-h-[80px]">
              <div className="text-5xl animate-bounce" style={{ animationDuration: '1.5s' }}>
                {loadingMessages[currentMessageIndex].icon}
              </div>
              <p className="text-xl md:text-2xl font-semibold text-foreground animate-in fade-in slide-in-from-bottom-2 duration-500">
                {loadingMessages[currentMessageIndex].text}
              </p>
            </div>
            
            <div className="flex items-center justify-center gap-2">
              {loadingMessages.map((_, idx) => (
                <div
                  key={idx}
                  className={`h-2 rounded-full transition-all duration-500 ${
                    idx === currentMessageIndex
                      ? 'w-8 bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-500'
                      : 'w-2 bg-muted'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}
      
      <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white dark:from-gray-900 dark:to-gray-950">
        <DynamicMainHero
          pageSlug="ai-search"
          fallbackTitle="Find Your Perfect Vehicle With AI Search"
          fallbackSubtitle="Describe what you're looking for in plain English. Our AI understands RVs, boats, motorcycles, ATVs, autos, and snowmobiles."
          fallbackBadgeText="Scout AI Search"
          fallbackBadgeVariant="scout"
        />
        
        <div className="mx-auto px-4 py-12 md:py-16" style={{ maxWidth: '800px' }}>
          {/* Main Search Input - Clean card design */}
          <div className="relative mb-8">
            <div className="bg-card rounded-2xl border shadow-lg p-4 md:p-6">
              <div className="flex items-start gap-3 mb-4">
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary flex items-center justify-center">
                  <MessageSquare className="w-5 h-5 text-primary-foreground" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-foreground mb-1">Ask me anything about vehicles</p>
                  <Textarea
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSearch(query);
                      }
                    }}
                    placeholder="e.g., Class A motorhomes under $100k with slide-outs..."
                    className="min-h-[80px] text-base resize-none"
                    disabled={isLoading}
                    data-testid="input-ai-search"
                  />
                </div>
              </div>
              
              <div className="flex items-center justify-between gap-4">
                {savedZipcode ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <MapPin className="w-4 h-4" />
                    <span>Near {savedZipcode}</span>
                  </div>
                ) : (
                  <div />
                )}
                <Button
                  onClick={() => handleSearch(query)}
                  disabled={isLoading || !query.trim()}
                  className="px-6 rounded-full"
                  data-testid="button-ai-search"
                >
                  <Zap className="w-4 h-4 mr-2" />
                  Search with AI
                </Button>
              </div>
            </div>
          </div>

          {/* AI Disclaimer */}
          <p className="text-xs text-center text-muted-foreground mb-10">
            AI can make mistakes. Always verify important details before purchasing.
          </p>

          {/* Example Prompts - Clean card design */}
          <div className="space-y-4">
            <p className="text-sm font-medium text-muted-foreground text-center mb-4">Try one of these searches</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {examplePrompts.map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => handlePromptClick(prompt.text)}
                  className="group text-left p-4 rounded-xl bg-card border hover:border-primary/50 hover:shadow-md transition-all duration-200"
                  data-testid={`button-prompt-${idx}`}
                >
                  <p className="text-sm text-foreground group-hover:text-primary transition-colors">
                    {prompt.text}
                  </p>
                  <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground group-hover:text-primary">
                    <ArrowRight className="w-3 h-3" />
                    <span>Try this search</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Most Searched This Week */}
          <div className="mt-12 space-y-6">
            <div className="flex items-center justify-center gap-2">
              <TrendingUp className="w-5 h-5 text-purple-500" />
              <h2 className="text-lg font-semibold bg-gradient-to-r from-purple-600 to-blue-500 bg-clip-text text-transparent">
                Most Searched This Week
              </h2>
            </div>

            {/* Trending Brands */}
            <div className="bg-card rounded-xl border p-5">
              <div className="flex items-center gap-2 mb-4">
                <Building2 className="w-4 h-4 text-muted-foreground" />
                <h3 className="text-sm font-medium text-foreground">Trending Brands</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {trendingBrands.map((brand, idx) => (
                  <button
                    key={idx}
                    onClick={() => setLocation(brand.searchUrl)}
                    className="group flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 hover:bg-purple-50 dark:hover:bg-purple-950/30 border border-transparent hover:border-purple-200 dark:hover:border-purple-800/50 transition-all duration-200"
                    data-testid={`button-trending-brand-${idx}`}
                  >
                    <span className="text-sm font-medium text-foreground group-hover:text-purple-600 dark:group-hover:text-purple-400">
                      {brand.name}
                    </span>
                    <Badge variant="secondary" className="text-xs px-1.5 py-0 h-5 bg-purple-100 dark:bg-purple-900/50 text-purple-600 dark:text-purple-400 border-0">
                      {brand.searches}
                    </Badge>
                    <span className="text-xs text-green-600 dark:text-green-400 font-medium">
                      {brand.trend}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Trending Vehicles */}
            <div className="bg-card rounded-xl border p-5">
              <div className="flex items-center gap-2 mb-4">
                <Car className="w-4 h-4 text-muted-foreground" />
                <h3 className="text-sm font-medium text-foreground">Popular Vehicles</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {trendingVehicles.map((vehicle, idx) => (
                  <button
                    key={idx}
                    onClick={() => setLocation(vehicle.searchUrl)}
                    className="group flex items-center justify-between p-3 rounded-lg bg-muted/30 hover:bg-purple-50 dark:hover:bg-purple-950/30 border border-transparent hover:border-purple-200 dark:hover:border-purple-800/50 transition-all duration-200"
                    data-testid={`button-trending-vehicle-${idx}`}
                  >
                    <div className="text-left">
                      <p className="text-sm font-medium text-foreground group-hover:text-purple-600 dark:group-hover:text-purple-400">
                        {vehicle.name}
                      </p>
                      <p className="text-xs text-muted-foreground">{vehicle.type}</p>
                    </div>
                    <Badge variant="outline" className="text-xs border-purple-200 dark:border-purple-800 text-purple-600 dark:text-purple-400">
                      {vehicle.searches} searches
                    </Badge>
                  </button>
                ))}
              </div>
            </div>
          </div>
          
          {/* Features highlight */}
          <div className="mt-16 grid grid-cols-3 gap-4 text-center">
            <div className="p-4">
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-primary/10 flex items-center justify-center">
                <Brain className="w-6 h-6 text-primary" />
              </div>
              <p className="text-sm font-medium text-foreground">Smart Understanding</p>
              <p className="text-xs text-muted-foreground mt-1">Understands natural language</p>
            </div>
            <div className="p-4">
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-primary/10 flex items-center justify-center">
                <Zap className="w-6 h-6 text-primary" />
              </div>
              <p className="text-sm font-medium text-foreground">Instant Results</p>
              <p className="text-xs text-muted-foreground mt-1">Searches thousands of listings</p>
            </div>
            <div className="p-4">
              <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-amber-600" />
              </div>
              <p className="text-sm font-medium text-foreground">Scout Insights</p>
              <p className="text-xs text-muted-foreground mt-1">Get deal analysis & tips</p>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
}
