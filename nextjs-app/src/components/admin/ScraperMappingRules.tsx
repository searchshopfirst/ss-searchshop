import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Trash2, Edit, Settings2, AlertCircle, Check, ChevronsUpDown, ArrowUpRight, Play, CheckCircle, Loader2, Sparkles, Building2, MapPin, Phone, Mail, Globe, X, Search, ExternalLink, RefreshCw, ImageIcon, DollarSign, Package, EyeOff, AlertTriangle } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const mappingRuleFormSchema = z.object({
  ruleName: z.string().min(1, "Rule name is required"),
  sourceField: z.string().min(1, "Source field is required"),
  matchType: z.enum(["contains", "equals"]),
  matchValue: z.string().min(1, "Match value is required"),
  dealerId: z.string().min(1, "Dealer is required"),
  priority: z.coerce.number().int().min(1).max(999),
  isActive: z.boolean(),
  notes: z.string().optional(),
});

type MappingRuleFormData = z.infer<typeof mappingRuleFormSchema>;

interface DealerLookupResult {
  name: string;
  address: string;
  city: string;
  state: string;
  zipcode: string;
  phone: string;
  email: string;
  website: string | null;
  mainPhone: string | null;
  mainEmail: string | null;
  latitude: string | null;
  longitude: string | null;
  shopTypes: string[];
  description: string | null;
  confidence: "high" | "medium" | "low";
  source: string;
  
  // Extended contact information
  salesPhone: string | null;
  servicePhone: string | null;
  partsPhone: string | null;
  customerServicePhone: string | null;
  salesEmail: string | null;
  serviceEmail: string | null;
  partsEmail: string | null;
  customerServiceEmail: string | null;
  
  // Operating hours (JSON string)
  operatingHours: string | null;
  
  // Review site URLs (20 platforms)
  reviewUrlGoogle: string | null;
  reviewUrlYelp: string | null;
  reviewUrlFacebook: string | null;
  reviewUrlBbb: string | null;
  reviewUrlTrustpilot: string | null;
  reviewUrlBirdeye: string | null;
  reviewUrlConsumeraffairs: string | null;
  reviewUrlYellowpages: string | null;
  reviewUrlFoursquare: string | null;
  reviewUrlAppleMaps: string | null;
  reviewUrlBingMaps: string | null;
  reviewUrlDealerrater: string | null;
  reviewUrlEdmunds: string | null;
  reviewUrlRepairpal: string | null;
  reviewUrlSurecritic: string | null;
  reviewUrlCarfax: string | null;
  reviewUrlKbb: string | null;
  reviewUrlAaa: string | null;
  reviewUrlRvServiceReviews: string | null;
  reviewUrlRvRepairDirect: string | null;
  
  // Legacy fields (keeping for compatibility)
  reviewUrlCarsCom?: string | null;
  reviewUrlCargurus?: string | null;
  reviewUrlRvTrader?: string | null;
  reviewUrlBoatTrader?: string | null;
  reviewUrlMapquest?: string | null;
  
  // Logo URL
  logoUrl: string | null;
}

interface MappingRule {
  id: string;
  ruleName: string;
  sourceField: string;
  matchType: "contains" | "equals";
  matchValue: string;
  dealerId: string;
  dealerName: string | null;
  priority: number;
  isActive: boolean;
  notes: string | null;
  lastAppliedAt: Date | null;
  vehicleCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

interface ApiDealerStat {
  apiDealerName: string;
  totalVehicles: number;
  mappedVehicles: number;
  unmappedVehicles: number;
  activeVehicles: number;
  pendingVehicles: number;
  liveVehicles: number;
  sampleSourceUrl: string | null;
  websiteDomain: string | null;
  mappedToDealerId: string | null;
  mappedToDealerName: string | null;
  mappingRuleName: string | null;
  hasMappingRule: boolean;
  suggestedDealerId?: string | null;
  suggestedDealerName?: string | null;
}

interface DealerBreakdownData {
  dealers: ApiDealerStat[];
  mappedDealers: ApiDealerStat[];
  unmappedDealers: ApiDealerStat[];
  suggestedDealers?: ApiDealerStat[];
  summary: {
    totalApiDealers: number;
    mappedDealers: number;
    unmappedDealers: number;
    dealersWithSuggestions?: number;
    mappedVehicles: number;
    unmappedVehicles: number;
    totalUnmappedInDb?: number;
  };
}

interface ScraperMappingRulesProps {
  onNavigateToInventory?: (dealerId: string) => void;
  prefillApiDealerName?: string;
  onPrefillUsed?: () => void;
}

export function ScraperMappingRules({ onNavigateToInventory, prefillApiDealerName, onPrefillUsed }: ScraperMappingRulesProps = {}) {
  const { toast } = useToast();
  const { data: session, status: sessionStatus } = useSession();
  // Only enable queries when session is loaded AND user is authenticated as admin
  const sessionLoaded = sessionStatus !== "loading";
  const isAdmin = sessionStatus === "authenticated" && (session?.user as any)?.role === "admin";
  const queriesEnabled = sessionLoaded && isAdmin;
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<MappingRule | null>(null);
  const [dealerSearch, setDealerSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dealerPopoverOpen, setDealerPopoverOpen] = useState(false);
  const [selectedDealerName, setSelectedDealerName] = useState<string>("");
  const [matchValuePopoverOpen, setMatchValuePopoverOpen] = useState(false);
  const [matchValueSearch, setMatchValueSearch] = useState("");
  const [dealerBreakdownFilter, setDealerBreakdownFilter] = useState<string>("all");
  const [selectedDealerSourceUrl, setSelectedDealerSourceUrl] = useState<string | null>(null);
  
  // Listen for external filter change events (from Alerts page)
  useEffect(() => {
    const handleFilterChange = (event: CustomEvent) => {
      if (event.detail) {
        setDealerBreakdownFilter(event.detail);
      }
    };
    window.addEventListener('setDealerBreakdownFilter', handleFilterChange as EventListener);
    return () => {
      window.removeEventListener('setDealerBreakdownFilter', handleFilterChange as EventListener);
    };
  }, []);
  const [gapAnalysisDealer, setGapAnalysisDealer] = useState<string | null>(null);
  const [gapAnalysisData, setGapAnalysisData] = useState<any>(null);
  const [gapAnalysisLoading, setGapAnalysisLoading] = useState(false);
  
  const [createDealerDialogOpen, setCreateDealerDialogOpen] = useState(false);
  const [aiLookupLoading, setAiLookupLoading] = useState(false);
  const [newDealerData, setNewDealerData] = useState<DealerLookupResult | null>(null);
  const [savingDealer, setSavingDealer] = useState(false);
  const [aiPreviewDialogOpen, setAiPreviewDialogOpen] = useState(false);
  const [aiPreviewData, setAiPreviewData] = useState<DealerLookupResult | null>(null);
  const [enrichLoading, setEnrichLoading] = useState(false);
  const [serpApiConfigured, setSerpApiConfigured] = useState(false);
  const [createDealerWebsite, setCreateDealerWebsite] = useState("");
  const [geocodingLoading, setGeocodingLoading] = useState(false);

  // Fetch mapping rules using direct fetch (bypassing TanStack Query for reliability)
  const [rules, setRules] = useState<MappingRule[]>([]);
  const [rulesLoading, setRulesLoading] = useState(true);
  const [rulesRefreshTrigger, setRulesRefreshTrigger] = useState(0);
  
  useEffect(() => {
    const fetchRules = async () => {
      if (!queriesEnabled) return;
      
      try {
        setRulesLoading(true);
        const response = await fetch('/api/admin/scraper/mapping-rules', {
          credentials: 'include',
        });
        if (response.ok) {
          const data = await response.json();
          setRules(data.rules || []);
        } else {
          console.error('[ScraperMappingRules] Failed to fetch rules:', response.status);
        }
      } catch (error) {
        console.error('[ScraperMappingRules] Error fetching rules:', error);
      } finally {
        setRulesLoading(false);
      }
    };
    
    fetchRules();
  }, [queriesEnabled, rulesRefreshTrigger]);
  
  const refreshRules = () => setRulesRefreshTrigger(prev => prev + 1);

  // Fetch dealer breakdown data using direct fetch (bypassing TanStack Query for reliability)
  const [dealerBreakdown, setDealerBreakdown] = useState<DealerBreakdownData | null>(null);
  const [breakdownLoading, setBreakdownLoading] = useState(true);
  const [breakdownRefreshTrigger, setBreakdownRefreshTrigger] = useState(0);
  
  useEffect(() => {
    const fetchBreakdown = async () => {
      if (!queriesEnabled) {
        setBreakdownLoading(false);
        return;
      }
      
      try {
        setBreakdownLoading(true);
        const response = await fetch('/api/admin/scraper/dealer-breakdown', {
          credentials: 'include',
        });
        if (response.ok) {
          const data = await response.json();
          setDealerBreakdown(data);
        } else {
          console.error('[ScraperMappingRules] Failed to fetch dealer breakdown:', response.status);
          setBreakdownLoading(false);
        }
      } catch (error) {
        console.error('[ScraperMappingRules] Error fetching dealer breakdown:', error);
      } finally {
        setBreakdownLoading(false);
      }
    };
    
    fetchBreakdown();
  }, [queriesEnabled, breakdownRefreshTrigger]);
  
  const refreshBreakdown = () => setBreakdownRefreshTrigger(prev => prev + 1);

  // Fetch marketplace-ready scraper vehicle count (fully normalized, 2+ images, has price)
  const { data: marketplaceStats } = useQuery<{ 
    marketplaceReady: number; 
    totalScraper: number;
    byVertical: Record<string, { ready: number; total: number }>;
  }>({
    queryKey: ["/api/admin/scraper/marketplace-stats"],
    staleTime: 60 * 1000,
    enabled: queriesEnabled,
  });

  // Fetch marketplace gap analysis (why active vehicles are not live)
  const [marketplaceGap, setMarketplaceGap] = useState<{
    totalActive: number;
    marketplaceReady: number;
    gap: number;
    reasons: {
      missingImages: number;
      placeholderImages: number;
      missingPrice: number;
      missingType: number;
      missingFloorplan: number;
      notInStock: number;
    };
  } | null>(null);
  
  useEffect(() => {
    const fetchGap = async () => {
      if (!queriesEnabled) return;
      try {
        const response = await fetch('/api/admin/scraper/marketplace-gap', {
          credentials: 'include',
        });
        if (response.ok) {
          const data = await response.json();
          setMarketplaceGap(data);
        }
      } catch (error) {
        console.error('[ScraperMappingRules] Error fetching marketplace gap:', error);
      }
    };
    fetchGap();
  }, [queriesEnabled]);

  // Fetch gap analysis for a specific dealer
  useEffect(() => {
    const fetchGapAnalysis = async () => {
      if (!gapAnalysisDealer) {
        setGapAnalysisData(null);
        return;
      }
      try {
        setGapAnalysisLoading(true);
        const response = await fetch(`/api/admin/scraper/gap-analysis?apiDealerName=${encodeURIComponent(gapAnalysisDealer)}`, {
          credentials: 'include',
        });
        if (response.ok) {
          const data = await response.json();
          setGapAnalysisData(data);
        } else {
          console.error('[ScraperMappingRules] Failed to fetch gap analysis:', response.status);
        }
      } catch (error) {
        console.error('[ScraperMappingRules] Error fetching gap analysis:', error);
      } finally {
        setGapAnalysisLoading(false);
      }
    };
    fetchGapAnalysis();
  }, [gapAnalysisDealer]);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(dealerSearch);
    }, 300);
    return () => clearTimeout(timer);
  }, [dealerSearch]);

  // Fetch dealers using direct fetch (bypassing TanStack Query for reliability)
  const [dealers, setDealers] = useState<any[]>([]);
  const [dealersLoading, setDealersLoading] = useState(false);
  
  // Fetch dealers when popover opens or search changes
  useEffect(() => {
    const fetchDealers = async () => {
      // Only fetch when popover is open
      if (!dealerPopoverOpen) {
        return;
      }
      
      try {
        setDealersLoading(true);
        const url = debouncedSearch 
          ? `/api/dealers?search=${encodeURIComponent(debouncedSearch)}&limit=100`
          : `/api/dealers?limit=100`;
        
        const response = await fetch(url, {
          credentials: 'include',
        });
        if (response.ok) {
          const data = await response.json();
          setDealers(data.dealers || []);
        } else {
          console.error('[ScraperMappingRules] Failed to fetch dealers:', response.status);
        }
      } catch (error) {
        console.error('[ScraperMappingRules] Error fetching dealers:', error);
      } finally {
        setDealersLoading(false);
      }
    };
    
    fetchDealers();
  }, [dealerPopoverOpen, debouncedSearch]);

  // Fetch dealer names using direct fetch (bypassing TanStack Query for reliability)
  const [scraperDealerNames, setScraperDealerNames] = useState<string[]>([]);
  const [scraperDealerNamesLoading, setScraperDealerNamesLoading] = useState(true);
  
  useEffect(() => {
    const fetchDealerNames = async () => {
      try {
        setScraperDealerNamesLoading(true);
        const response = await fetch('/api/admin/scraper/dealer-names', {
          credentials: 'include',
        });
        if (response.ok) {
          const data = await response.json();
          // API returns {name, count} objects, extract just the names
          const names = (data.dealerNames || []).map((d: any) => typeof d === 'string' ? d : d.name);
          setScraperDealerNames(names);
        } else {
          console.error('[ScraperMappingRules] Failed to fetch dealer names:', response.status);
        }
      } catch (error) {
        console.error('[ScraperMappingRules] Error fetching dealer names:', error);
      } finally {
        setScraperDealerNamesLoading(false);
      }
    };
    
    // Fetch immediately on component mount
    fetchDealerNames();
  }, []);

  // Fetch pending vehicles to get context for AI lookup (Source_URL, location, etc.)
  const { data: pendingVehiclesData } = useQuery<{ vehicles: any[] }>({
    queryKey: ["/api/admin/scraper/vehicles/pending"],
    enabled: dialogOpen,
  });

  const form = useForm<MappingRuleFormData>({
    resolver: zodResolver(mappingRuleFormSchema),
    defaultValues: {
      ruleName: "",
      sourceField: "Dealer_Name",
      matchType: "equals",
      matchValue: "",
      dealerId: "",
      priority: 10,
      isActive: true,
      notes: "",
    },
  });

  // Handle prefill from Review Dashboard - opens dialog with API dealer name pre-filled
  useEffect(() => {
    if (prefillApiDealerName && !dialogOpen) {
      form.reset({
        ruleName: `Map ${prefillApiDealerName}`,
        sourceField: "Dealer_Name",
        matchType: "equals",
        matchValue: prefillApiDealerName,
        dealerId: "",
        priority: 10,
        isActive: true,
        notes: "",
      });
      setDialogOpen(true);
      onPrefillUsed?.();
    }
  }, [prefillApiDealerName]);

  const createMutation = useMutation({
    mutationFn: (data: MappingRuleFormData) =>
      apiRequest("POST", "/api/admin/scraper/mapping-rules", data),
    onSuccess: async () => {
      toast({
        title: "Mapping Rule Created",
        description: "Dealer mapping rule has been created successfully",
      });
      refreshRules();
      // Force server-side cache refresh and refetch immediately
      try {
        const response = await fetch("/api/admin/scraper/dealer-breakdown?refresh=true", {
          credentials: 'include',
        });
        if (response.ok) {
          const data = await response.json();
          setDealerBreakdown(data);
        }
      } catch {
      }
      await queryClient.refetchQueries({ queryKey: ["/api/admin/scraper/dealer-mappings"] });
      setDialogOpen(false);
      form.reset();
      setEditingRule(null);
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Creation Failed",
        description: error.message || "Failed to create mapping rule",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<MappingRuleFormData> }) =>
      apiRequest("PUT", `/api/admin/scraper/mapping-rules/${id}`, data),
    onSuccess: async () => {
      toast({
        title: "Mapping Rule Updated",
        description: "Dealer mapping rule has been updated successfully",
      });
      refreshRules();
      try {
        const response = await fetch("/api/admin/scraper/dealer-breakdown?refresh=true", {
          credentials: 'include',
        });
        if (response.ok) {
          const data = await response.json();
          setDealerBreakdown(data);
        }
      } catch {
      }
      await queryClient.refetchQueries({ queryKey: ["/api/admin/scraper/dealer-mappings"] });
      setDialogOpen(false);
      form.reset();
      setEditingRule(null);
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: error.message || "Failed to update mapping rule",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest("DELETE", `/api/admin/scraper/mapping-rules/${id}`, {}),
    onSuccess: async () => {
      toast({
        title: "Mapping Rule Deleted",
        description: "Dealer mapping rule has been deleted successfully",
      });
      refreshRules();
      try {
        const response = await fetch("/api/admin/scraper/dealer-breakdown?refresh=true", {
          credentials: 'include',
        });
        if (response.ok) {
          const data = await response.json();
          setDealerBreakdown(data);
        }
      } catch {
      }
      await queryClient.refetchQueries({ queryKey: ["/api/admin/scraper/dealer-mappings"] });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Deletion Failed",
        description: error.message || "Failed to delete mapping rule",
      });
    },
  });

  const handleEdit = (rule: MappingRule) => {
    setEditingRule(rule);
    setSelectedDealerName(rule.dealerName || "");
    form.reset({
      ruleName: rule.ruleName,
      sourceField: rule.sourceField,
      matchType: rule.matchType,
      matchValue: rule.matchValue,
      dealerId: rule.dealerId,
      priority: rule.priority,
      isActive: rule.isActive,
      notes: rule.notes || "",
    });
    setDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    if (window.confirm("Are you sure you want to delete this mapping rule?")) {
      deleteMutation.mutate(id);
    }
  };

  const handleDialogOpenChange = (open: boolean) => {
    setDialogOpen(open);
    if (!open) {
      form.reset();
      setEditingRule(null);
      setSelectedDealerName("");
      setMatchValueSearch("");
      setSelectedDealerSourceUrl(null);
    }
  };

  const onSubmit = (data: MappingRuleFormData) => {
    if (editingRule) {
      updateMutation.mutate({ id: editingRule.id, data });
    } else {
      createMutation.mutate(data);
    }
  };


  const availableFields = [
    { value: "vin", label: "VIN" },
    { value: "Make", label: "Make" },
    { value: "Model", label: "Model" },
    { value: "Year", label: "Year" },
    { value: "Price", label: "Price" },
    { value: "Stock_Number", label: "Stock Number" },
    { value: "Source_URL", label: "Source URL" },
    { value: "Images", label: "Images" },
    { value: "Dealer_Name", label: "Dealer Name" },
    { value: "Body_Style", label: "Body Style" },
    { value: "Description", label: "Description" },
    { value: "MSRP", label: "MSRP" },
    { value: "Condition", label: "Condition" },
    { value: "Mileage", label: "Mileage" },
    { value: "Engine", label: "Engine" },
    { value: "Transmission", label: "Transmission" },
    { value: "Exterior_Color", label: "Exterior Color" },
    { value: "Interior_Color", label: "Interior Color" },
    { value: "Fuel_Type", label: "Fuel Type" },
    { value: "Drivetrain", label: "Drivetrain" },
    { value: "Trim", label: "Trim" },
    { value: "Length", label: "Length" },
    { value: "Width", label: "Width" },
    { value: "Height", label: "Height" },
    { value: "Weight", label: "Weight" },
    { value: "Sleeps", label: "Sleeps" },
    { value: "Slideouts", label: "Slideouts" },
    { value: "Hours", label: "Hours" },
    { value: "Location", label: "Location" },
    { value: "City", label: "City" },
    { value: "State", label: "State" },
    { value: "Zip", label: "Zip Code" },
    { value: "Country", label: "Country" },
  ];

  const handleOpenCreateDealer = () => {
    const matchValue = form.getValues("matchValue");
    // Pre-populate website from scraper source URL if available
    const websiteUrl = selectedDealerSourceUrl || "";
    setCreateDealerWebsite(websiteUrl);
    setNewDealerData({
      name: matchValue || "",
      address: "",
      city: "",
      state: "",
      zipcode: "",
      phone: "",
      email: "",
      website: websiteUrl || null,
      mainPhone: null,
      mainEmail: null,
      latitude: null,
      longitude: null,
      shopTypes: ["RV"],
      description: null,
      confidence: "low",
      source: "",
      
      // Extended contact information
      salesPhone: null,
      servicePhone: null,
      partsPhone: null,
      customerServicePhone: null,
      salesEmail: null,
      serviceEmail: null,
      partsEmail: null,
      customerServiceEmail: null,
      
      // Operating hours
      operatingHours: null,
      
      // Review URLs (20 platforms)
      reviewUrlGoogle: null,
      reviewUrlYelp: null,
      reviewUrlFacebook: null,
      reviewUrlBbb: null,
      reviewUrlTrustpilot: null,
      reviewUrlBirdeye: null,
      reviewUrlConsumeraffairs: null,
      reviewUrlYellowpages: null,
      reviewUrlFoursquare: null,
      reviewUrlAppleMaps: null,
      reviewUrlBingMaps: null,
      reviewUrlDealerrater: null,
      reviewUrlEdmunds: null,
      reviewUrlRepairpal: null,
      reviewUrlSurecritic: null,
      reviewUrlCarfax: null,
      reviewUrlKbb: null,
      reviewUrlAaa: null,
      reviewUrlRvServiceReviews: null,
      reviewUrlRvRepairDirect: null,
      
      // Logo
      logoUrl: null,
    });
    setCreateDealerDialogOpen(true);
  };

  const handleAiLookup = async () => {
    // For create dealer dialog, require website
    if (!createDealerWebsite.trim()) {
      toast({
        variant: "destructive",
        title: "Website Required",
        description: "Please enter the dealer's website address first",
      });
      return;
    }

    setAiLookupLoading(true);
    try {
      // Use the website to look up dealer info
      const websiteUrl = createDealerWebsite.trim();
      
      // Extract domain for dealer name suggestion
      let suggestedName = "";
      try {
        const url = new URL(websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`);
        suggestedName = url.hostname.replace("www.", "").split(".")[0];
        // Capitalize first letter
        suggestedName = suggestedName.charAt(0).toUpperCase() + suggestedName.slice(1);
      } catch (e) {
        suggestedName = websiteUrl;
      }
      
      // Build context from the website URL
      const context: {
        sourceUrl?: string;
        city?: string;
        state?: string;
        zip?: string;
        vehicleTypes?: string[];
      } = {
        sourceUrl: websiteUrl,
      };
      
      // Also check if we have a match value or pending vehicles for additional context
      const matchValue = form.getValues("matchValue");
      const pendingVehicles = pendingVehiclesData?.vehicles || [];
      
      // Normalize for matching - remove spaces, punctuation, make lowercase
      const normalizeForMatch = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
      
      if (matchValue) {
        const normalizedMatchValue = normalizeForMatch(matchValue);
        
        // Try to find matching vehicles for additional context
        let dealerVehicles = pendingVehicles.filter(
          (v: any) => normalizeForMatch(v.apiData?.Dealer_Name || '') === normalizedMatchValue
        );
        
        // If no exact match, try contains
        if (dealerVehicles.length === 0) {
          dealerVehicles = pendingVehicles.filter(
            (v: any) => {
              const dealerName = normalizeForMatch(v.apiData?.Dealer_Name || '');
              return dealerName.includes(normalizedMatchValue) || normalizedMatchValue.includes(dealerName);
            }
          );
        }
        
        if (dealerVehicles.length > 0) {
          const sample = dealerVehicles[0].apiData || {};
          if (sample.City) context.city = sample.City;
          if (sample.State) context.state = sample.State;
          if (sample.Zip) context.zip = sample.Zip;
          
          // Infer vehicle types from the data
          const types = new Set<string>();
          dealerVehicles.forEach((v: any) => {
            const bodyStyle = (v.apiData?.Body_Style || "").toLowerCase();
            if (bodyStyle.includes("rv") || bodyStyle.includes("motorhome") || bodyStyle.includes("travel trailer") || bodyStyle.includes("fifth wheel")) {
              types.add("RV");
            }
            if (bodyStyle.includes("boat") || bodyStyle.includes("marine")) {
              types.add("Boat");
            }
          });
          if (types.size > 0) context.vehicleTypes = Array.from(types);
        }
      }
      
      const dealerName = matchValue || suggestedName;
      
      const response = await apiRequest("POST", "/api/admin/dealers/ai-lookup", { 
        dealerName,
        context 
      });
      const result = await response.json() as DealerLookupResult;
      
      // Normalize the result with defaults for any missing fields
      const updatedData: DealerLookupResult = {
        name: result.name || matchValue,
        address: result.address || "",
        city: result.city || "",
        state: result.state || "",
        zipcode: result.zipcode || "",
        phone: result.phone || "",
        email: result.email || "",
        website: result.website || null,
        mainPhone: result.mainPhone || result.phone || null,
        mainEmail: result.mainEmail || result.email || null,
        latitude: result.latitude || null,
        longitude: result.longitude || null,
        shopTypes: result.shopTypes || ["RV"],
        description: result.description || null,
        confidence: result.confidence || "medium",
        source: result.source || "AI inference",
        
        // Extended contact information
        salesPhone: result.salesPhone || null,
        servicePhone: result.servicePhone || null,
        partsPhone: result.partsPhone || null,
        customerServicePhone: result.customerServicePhone || null,
        salesEmail: result.salesEmail || null,
        serviceEmail: result.serviceEmail || null,
        partsEmail: result.partsEmail || null,
        customerServiceEmail: result.customerServiceEmail || null,
        
        // Operating hours
        operatingHours: result.operatingHours || null,
        
        // Review URLs (20 platforms)
        reviewUrlGoogle: result.reviewUrlGoogle || null,
        reviewUrlYelp: result.reviewUrlYelp || null,
        reviewUrlFacebook: result.reviewUrlFacebook || null,
        reviewUrlBbb: result.reviewUrlBbb || null,
        reviewUrlTrustpilot: result.reviewUrlTrustpilot || null,
        reviewUrlBirdeye: (result as any).reviewUrlBirdeye || null,
        reviewUrlConsumeraffairs: (result as any).reviewUrlConsumeraffairs || null,
        reviewUrlYellowpages: result.reviewUrlYellowpages || null,
        reviewUrlFoursquare: (result as any).reviewUrlFoursquare || null,
        reviewUrlAppleMaps: (result as any).reviewUrlAppleMaps || null,
        reviewUrlBingMaps: (result as any).reviewUrlBingMaps || null,
        reviewUrlDealerrater: result.reviewUrlDealerrater || null,
        reviewUrlEdmunds: result.reviewUrlEdmunds || null,
        reviewUrlRepairpal: (result as any).reviewUrlRepairpal || null,
        reviewUrlSurecritic: (result as any).reviewUrlSurecritic || null,
        reviewUrlCarfax: (result as any).reviewUrlCarfax || null,
        reviewUrlKbb: (result as any).reviewUrlKbb || null,
        reviewUrlAaa: (result as any).reviewUrlAaa || null,
        reviewUrlRvServiceReviews: (result as any).reviewUrlRvServiceReviews || null,
        reviewUrlRvRepairDirect: (result as any).reviewUrlRvRepairDirect || null,
        
        // Logo
        logoUrl: result.logoUrl || null,
      };
      
      // Show in preview modal for review before accepting
      setAiPreviewData(updatedData);
      setAiPreviewDialogOpen(true);
      
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "AI Lookup Failed",
        description: error.message || "Failed to lookup dealer information",
      });
    } finally {
      setAiLookupLoading(false);
    }
  };

  const handleAcceptAiResult = () => {
    if (aiPreviewData) {
      setNewDealerData(aiPreviewData);
      setAiPreviewDialogOpen(false);
      setCreateDealerDialogOpen(true);
      toast({
        title: "Information Accepted",
        description: "Dealer information has been populated. Review and save when ready.",
      });
    }
  };

  const handleRejectAiResult = () => {
    setAiPreviewDialogOpen(false);
    setAiPreviewData(null);
    toast({
      title: "Information Rejected",
      description: "You can manually enter the dealer information instead.",
    });
  };

  useEffect(() => {
    fetch("/api/admin/dealers/serpapi-status", { credentials: "include" })
      .then(res => res.json())
      .then(data => setSerpApiConfigured(data.configured))
      .catch(() => setSerpApiConfigured(false));
  }, []);

  const handleEnrichWithSearch = async () => {
    if (!aiPreviewData) return;
    
    setEnrichLoading(true);
    try {
      const response = await apiRequest("POST", "/api/admin/dealers/enrich", {
        dealerName: aiPreviewData.name,
        city: aiPreviewData.city,
        state: aiPreviewData.state,
      });
      
      const enrichment = await response.json();
      
      const enrichedData = {
        ...aiPreviewData,
        reviewUrlGoogle: enrichment.reviewUrlGoogle || aiPreviewData.reviewUrlGoogle,
        reviewUrlYelp: enrichment.reviewUrlYelp || aiPreviewData.reviewUrlYelp,
        reviewUrlFacebook: enrichment.reviewUrlFacebook || aiPreviewData.reviewUrlFacebook,
        reviewUrlBbb: enrichment.reviewUrlBbb || aiPreviewData.reviewUrlBbb,
        reviewUrlTrustpilot: enrichment.reviewUrlTrustpilot || aiPreviewData.reviewUrlTrustpilot,
        reviewUrlBirdeye: enrichment.reviewUrlBirdeye || null,
        reviewUrlConsumeraffairs: enrichment.reviewUrlConsumeraffairs || null,
        reviewUrlYellowpages: enrichment.reviewUrlYellowpages || aiPreviewData.reviewUrlYellowpages,
        reviewUrlFoursquare: enrichment.reviewUrlFoursquare || null,
        reviewUrlAppleMaps: enrichment.reviewUrlAppleMaps || null,
        reviewUrlBingMaps: enrichment.reviewUrlBingMaps || null,
        reviewUrlDealerrater: enrichment.reviewUrlDealerrater || aiPreviewData.reviewUrlDealerrater,
        reviewUrlEdmunds: enrichment.reviewUrlEdmunds || aiPreviewData.reviewUrlEdmunds,
        reviewUrlRepairpal: enrichment.reviewUrlRepairpal || null,
        reviewUrlSurecritic: enrichment.reviewUrlSurecritic || null,
        reviewUrlCarfax: enrichment.reviewUrlCarfax || null,
        reviewUrlKbb: enrichment.reviewUrlKbb || null,
        reviewUrlAaa: enrichment.reviewUrlAaa || null,
        reviewUrlRvServiceReviews: enrichment.reviewUrlRvServiceReviews || null,
        reviewUrlRvRepairDirect: enrichment.reviewUrlRvRepairDirect || null,
        operatingHours: enrichment.operatingHours || aiPreviewData.operatingHours,
        logoUrl: enrichment.logoUrl || aiPreviewData.logoUrl,
      };
      
      setAiPreviewData(enrichedData);
      
      toast({
        title: "Enrichment Complete",
        description: `Found additional data using ${enrichment.searchesUsed} searches`,
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Enrichment Failed",
        description: error.message || "Failed to enrich dealer information",
      });
    } finally {
      setEnrichLoading(false);
    }
  };

  const handleGeocodeFromAddress = async () => {
    if (!newDealerData) return;
    
    const { address, city, state, zipcode } = newDealerData;
    if (!address && !city && !state && !zipcode) {
      toast({
        variant: "destructive",
        title: "Address Required",
        description: "Please enter at least an address, city, state, or zip code first",
      });
      return;
    }

    setGeocodingLoading(true);
    try {
      const response = await fetch("/api/geocode/address", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address, city, state, zipcode }),
        credentials: "include",
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to geocode address");
      }

      const result = await response.json();
      
      setNewDealerData(prev => prev ? {
        ...prev,
        latitude: result.latitude,
        longitude: result.longitude,
      } : null);

      toast({
        title: "Coordinates Found",
        description: `Geocoded with ${result.confidence} confidence`,
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Geocoding Failed",
        description: error.message || "Could not find coordinates for this address",
      });
    } finally {
      setGeocodingLoading(false);
    }
  };

  const handleSaveNewDealer = async () => {
    if (!newDealerData) return;

    if (!newDealerData.name || !newDealerData.address || !newDealerData.city || 
        !newDealerData.state || !newDealerData.zipcode || !newDealerData.latitude || !newDealerData.longitude) {
      toast({
        variant: "destructive",
        title: "Missing Required Fields",
        description: "Please fill in all required fields (name, address, city, state, zip, coordinates)",
      });
      return;
    }

    if (!newDealerData.shopTypes || newDealerData.shopTypes.length === 0) {
      toast({
        variant: "destructive",
        title: "Shop Type Required",
        description: "Please select at least one shop type",
      });
      return;
    }

    setSavingDealer(true);
    try {
      // Latitude/longitude should be strings for Drizzle decimal type
      const lat = String(newDealerData.latitude);
      const lng = String(newDealerData.longitude);
      
      // Stringify operatingHours if it's an object
      let operatingHoursStr: string | undefined = undefined;
      if (newDealerData.operatingHours) {
        operatingHoursStr = typeof newDealerData.operatingHours === 'object' 
          ? JSON.stringify(newDealerData.operatingHours)
          : newDealerData.operatingHours;
      }

      const dealerPayload = {
        name: newDealerData.name,
        address: newDealerData.address,
        city: newDealerData.city,
        state: newDealerData.state,
        zipcode: newDealerData.zipcode,
        phone: newDealerData.phone || newDealerData.mainPhone,
        email: newDealerData.email || newDealerData.mainEmail,
        mainPhone: newDealerData.mainPhone || newDealerData.phone,
        mainEmail: newDealerData.mainEmail || newDealerData.email,
        website: newDealerData.website || undefined,
        latitude: lat,
        longitude: lng,
        shopTypes: newDealerData.shopTypes,
        description: newDealerData.description || undefined,
        status: "active",
        
        // Extended contact information
        salesPhone: newDealerData.salesPhone || undefined,
        servicePhone: newDealerData.servicePhone || undefined,
        partsPhone: newDealerData.partsPhone || undefined,
        customerServicePhone: newDealerData.customerServicePhone || undefined,
        salesEmail: newDealerData.salesEmail || undefined,
        serviceEmail: newDealerData.serviceEmail || undefined,
        partsEmail: newDealerData.partsEmail || undefined,
        customerServiceEmail: newDealerData.customerServiceEmail || undefined,
        
        // Operating hours (as JSON string)
        operatingHours: operatingHoursStr,
        
        // Review URLs
        reviewUrlGoogle: newDealerData.reviewUrlGoogle || undefined,
        reviewUrlYelp: newDealerData.reviewUrlYelp || undefined,
        reviewUrlFacebook: newDealerData.reviewUrlFacebook || undefined,
        reviewUrlBbb: newDealerData.reviewUrlBbb || undefined,
        reviewUrlTrustpilot: newDealerData.reviewUrlTrustpilot || undefined,
        reviewUrlDealerrater: newDealerData.reviewUrlDealerrater || undefined,
        reviewUrlCarsCom: newDealerData.reviewUrlCarsCom || undefined,
        reviewUrlCargurus: newDealerData.reviewUrlCargurus || undefined,
        reviewUrlRvTrader: newDealerData.reviewUrlRvTrader || undefined,
        reviewUrlBoatTrader: newDealerData.reviewUrlBoatTrader || undefined,
        reviewUrlEdmunds: newDealerData.reviewUrlEdmunds || undefined,
        reviewUrlYellowpages: newDealerData.reviewUrlYellowpages || undefined,
        reviewUrlMapquest: newDealerData.reviewUrlMapquest || undefined,
        
        // Logo
        logoUrl: newDealerData.logoUrl || undefined,
      };

      const response = await fetch("/api/dealers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dealerPayload),
        credentials: "include",
      });
      
      const data = await response.json();
      
      // Handle duplicate website error (409 Conflict)
      if (response.status === 409 && data.existingDealer) {
        const existing = data.existingDealer;
        toast({
          variant: "destructive",
          title: "Dealer Already Exists",
          description: `A dealer with this website already exists: ${existing.name} (${existing.city}, ${existing.state})`,
        });
        
        // Offer to use the existing dealer instead
        if (confirm(`Would you like to use the existing dealer "${existing.name}" instead?\n\nClick OK to select this dealer, or Cancel to go back.`)) {
          form.setValue("dealerId", existing.id);
          setSelectedDealerName(existing.name);
          setCreateDealerDialogOpen(false);
          setNewDealerData(null);
          
          toast({
            title: "Existing Dealer Selected",
            description: `Using existing dealer: ${existing.name}`,
          });
        }
        return;
      }
      
      if (!response.ok) {
        throw new Error(data.error || "Failed to create dealer");
      }
      
      const newDealer = data.dealer;

      toast({
        title: "Dealer Created",
        description: `${newDealer.name} has been added to the database`,
      });

      queryClient.invalidateQueries({ queryKey: ["/api/dealers"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/scraper/dealer-breakdown"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/scraper/dealer-mappings"] });

      form.setValue("dealerId", newDealer.id);
      setSelectedDealerName(newDealer.name);

      setCreateDealerDialogOpen(false);
      setNewDealerData(null);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Failed to Create Dealer",
        description: error.message || "An error occurred while creating the dealer",
      });
    } finally {
      setSavingDealer(false);
    }
  };

  const shopTypeOptions = ["RV", "Boat", "Cycle", "ATV", "Auto", "Snowmobile", "PWC"];

  return (
    <div className="space-y-6">
      {/* Summary Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Mapped Dealers */}
        <Card className="text-center">
          <CardContent className="pt-6 pb-4">
            <div className={`text-3xl font-bold ${(dealerBreakdown?.summary?.mappedDealers || 0) === (dealerBreakdown?.summary?.totalApiDealers || 0) ? 'text-green-600' : 'text-amber-600'}`}>
              {dealerBreakdown?.summary?.mappedDealers || 0}/{dealerBreakdown?.summary?.totalApiDealers || 0}
            </div>
            <div className="text-sm font-medium mt-1">Mapped Dealers</div>
            <div className="text-xs text-muted-foreground">
              {(dealerBreakdown?.summary?.totalApiDealers || 0) > 0 
                ? Math.round(((dealerBreakdown?.summary?.mappedDealers || 0) / (dealerBreakdown?.summary?.totalApiDealers || 1)) * 100) 
                : 0}% complete
            </div>
          </CardContent>
        </Card>

        {/* Vehicles Mapped */}
        <Card className="text-center">
          <CardContent className="pt-6 pb-4">
            <div className="text-3xl font-bold text-blue-600">
              {(dealerBreakdown?.summary?.mappedVehicles || 0).toLocaleString()}
            </div>
            <div className="text-sm font-medium mt-1">Vehicles Mapped</div>
            <div className="text-xs text-muted-foreground">
              + {(dealerBreakdown?.summary?.unmappedVehicles || 0).toLocaleString()} pending
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">
              = {((dealerBreakdown?.summary?.mappedVehicles || 0) + (dealerBreakdown?.summary?.unmappedVehicles || 0)).toLocaleString()} total
            </div>
          </CardContent>
        </Card>

        {/* Live in Marketplace */}
        <Card className="text-center border-green-500/30 bg-green-500/5">
          <CardContent className="pt-6 pb-4">
            <div className="text-3xl font-bold text-green-600">
              {(marketplaceStats?.marketplaceReady || 0).toLocaleString()}
            </div>
            <div className="text-sm font-medium mt-1">Live in Marketplace</div>
            <div className="text-xs text-muted-foreground">
              {(dealerBreakdown?.summary?.mappedVehicles || 0) > 0 
                ? Math.round(((marketplaceStats?.marketplaceReady || 0) / (dealerBreakdown?.summary?.mappedVehicles || 1)) * 100) 
                : 0}% of mapped
            </div>
          </CardContent>
        </Card>

        {/* Gap Analysis */}
        <Card className="text-center border-red-500/30 bg-red-500/5">
          <CardContent className="pt-6 pb-4">
            <div className="text-3xl font-bold text-red-600">
              {(marketplaceGap?.gap || 0).toLocaleString()}
            </div>
            <div className="text-sm font-medium mt-1">Marketplace Gap</div>
            <div className="text-xs text-muted-foreground">
              vehicles with issues
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Vertical Breakdown Badges */}
      {marketplaceStats?.byVertical && Object.keys(marketplaceStats.byVertical).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {Object.entries(marketplaceStats.byVertical)
            .filter(([_, data]) => data.total > 0)
            .sort((a, b) => b[1].ready - a[1].ready)
            .map(([vertical, data]) => (
              <Badge key={vertical} variant="outline" className="text-xs">
                {vertical.toUpperCase()}: {data.ready.toLocaleString()} / {data.total.toLocaleString()}
              </Badge>
            ))}
        </div>
      )}

      {/* Mapped Dealers Status Alert */}
      {dealerBreakdown && (
        <div className={cn(
          "flex items-center gap-3 p-3 rounded-lg border",
          (dealerBreakdown.summary?.mappedDealers || 0) === (dealerBreakdown.summary?.totalApiDealers || 0)
            ? "bg-green-500/10 border-green-500/30"
            : "bg-amber-500/10 border-amber-500/30"
        )}>
          <CheckCircle className={cn(
            "w-5 h-5 flex-shrink-0",
            (dealerBreakdown.summary?.mappedDealers || 0) === (dealerBreakdown.summary?.totalApiDealers || 0)
              ? "text-green-600"
              : "text-amber-600"
          )} />
          <div className="flex-1">
            <div className="font-medium text-sm">
              {dealerBreakdown.summary?.mappedDealers || 0} of {dealerBreakdown.summary?.totalApiDealers || 0} dealers mapped
              <span className="ml-2 text-muted-foreground">
                ({(dealerBreakdown.summary?.totalApiDealers || 0) > 0 
                  ? Math.round(((dealerBreakdown.summary?.mappedDealers || 0) / (dealerBreakdown.summary?.totalApiDealers || 1)) * 100) 
                  : 0}%)
              </span>
            </div>
            <div className="text-xs text-muted-foreground">
              {(dealerBreakdown.summary?.mappedVehicles || 0).toLocaleString()} vehicles from mapped dealers
              {(dealerBreakdown.summary?.unmappedDealers || 0) > 0 && (
                <span className="ml-2">
                  • {dealerBreakdown.summary?.unmappedDealers || 0} dealers need mapping
                </span>
              )}
            </div>
          </div>
          {(dealerBreakdown.summary?.unmappedDealers || 0) > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDealerBreakdownFilter("unmapped")}
              className="flex-shrink-0"
            >
              View Unmapped
            </Button>
          )}
        </div>
      )}

      {/* API Dealer Breakdown Table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="space-y-1.5">
              <CardTitle className="text-lg flex items-center gap-2">
                <Building2 className="w-5 h-5" />
                API Dealer Breakdown
                {dealerBreakdown && (
                  <Badge variant="outline" className="ml-2">
                    {dealerBreakdown.dealers.length} dealers
                  </Badge>
                )}
              </CardTitle>
              <CardDescription>
                View all dealers from the scraper API and their mapping status
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="sm"
                onClick={async () => {
                  setBreakdownLoading(true);
                  try {
                    const response = await fetch('/api/admin/scraper/dealer-breakdown?refresh=true', {
                      credentials: 'include',
                    });
                    if (response.ok) {
                      const data = await response.json();
                      setDealerBreakdown(data);
                    }
                  } catch (error) {
                    console.error('Failed to refresh dealer breakdown:', error);
                  } finally {
                    setBreakdownLoading(false);
                  }
                }}
                data-testid="button-refresh-dealer-breakdown"
              >
                <RefreshCw className="w-4 h-4 mr-1" />
                Refresh
              </Button>
              <Select value={dealerBreakdownFilter} onValueChange={setDealerBreakdownFilter}>
                <SelectTrigger className="w-[220px]" data-testid="select-dealer-breakdown-filter">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Dealers ({dealerBreakdown?.summary.totalApiDealers || 0})</SelectItem>
                  <SelectItem value="mapped">Mapped ({dealerBreakdown?.summary.mappedDealers || 0})</SelectItem>
                  <SelectItem value="suggested">Suggested Matches ({dealerBreakdown?.summary.dealersWithSuggestions || 0})</SelectItem>
                  <SelectItem value="unmapped">Unmapped ({dealerBreakdown?.summary.unmappedDealers || 0})</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {breakdownLoading ? (
            <div className="text-center py-4 text-muted-foreground">Loading dealer breakdown...</div>
          ) : dealerBreakdown ? (
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>API Dealer Name</TableHead>
                    <TableHead className="text-center">Vehicles</TableHead>
                    <TableHead className="text-center">Mapped</TableHead>
                    <TableHead className="text-center">Pending</TableHead>
                    <TableHead className="text-center">Live</TableHead>
                    <TableHead className="text-center">Gap</TableHead>
                    <TableHead>Mapped To</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(dealerBreakdownFilter === "all" 
                    ? dealerBreakdown.dealers 
                    : dealerBreakdownFilter === "mapped" 
                      ? dealerBreakdown.mappedDealers 
                      : dealerBreakdownFilter === "suggested"
                        ? dealerBreakdown.suggestedDealers || []
                        : dealerBreakdown.unmappedDealers
                  ).map((dealer) => {
                    const rowBgClass = dealer.hasMappingRule || dealer.mappedToDealerId
                      ? "bg-green-50 dark:bg-green-950/30"
                      : dealer.suggestedDealerId
                        ? "bg-yellow-50 dark:bg-yellow-950/30"
                        : "";
                    return (
                    <TableRow key={dealer.apiDealerName} className={rowBgClass} data-testid={`row-api-dealer-${dealer.apiDealerName}`}>
                      <TableCell className="font-medium">
                        {dealer.websiteDomain ? (
                          <a 
                            href={`https://${dealer.websiteDomain}`} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline flex items-center gap-1"
                          >
                            {dealer.apiDealerName}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span>{dealer.apiDealerName}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">{dealer.totalVehicles}</TableCell>
                      <TableCell className="text-center text-green-600">{dealer.activeVehicles}</TableCell>
                      <TableCell className="text-center text-yellow-600">{dealer.pendingVehicles}</TableCell>
                      <TableCell className="text-center text-blue-600 font-medium">{dealer.liveVehicles || 0}</TableCell>
                      <TableCell className="text-center">
                        {(() => {
                          const gap = dealer.activeVehicles - (dealer.liveVehicles || 0);
                          if (gap > 0) {
                            return (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 font-medium"
                                onClick={() => setGapAnalysisDealer(dealer.apiDealerName)}
                                data-testid={`button-gap-analysis-${dealer.apiDealerName}`}
                              >
                                {gap}
                              </Button>
                            );
                          }
                          return <span className="text-muted-foreground">0</span>;
                        })()}
                      </TableCell>
                      <TableCell>
                        {dealer.hasMappingRule || dealer.mappedToDealerId ? (
                          <div className="flex items-center gap-1">
                            <Check className="w-3 h-3 text-green-500" />
                            <span className="text-sm">{dealer.mappedToDealerName}</span>
                          </div>
                        ) : dealer.suggestedDealerId ? (
                          <div className="flex items-center gap-1">
                            <span className="text-sm text-yellow-700 dark:text-yellow-400">{dealer.suggestedDealerName}</span>
                            <Badge variant="outline" className="text-xs border-yellow-400 text-yellow-700 dark:text-yellow-400">
                              suggested
                            </Badge>
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {dealer.hasMappingRule || dealer.mappedToDealerId ? (
                          <Badge variant="default" className="bg-green-500">
                            <CheckCircle className="w-3 h-3 mr-1" />
                            Mapped
                          </Badge>
                        ) : dealer.suggestedDealerId ? (
                          <Badge variant="outline" className="text-yellow-600 border-yellow-400">
                            <Sparkles className="w-3 h-3 mr-1" />
                            Match Found
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-orange-600 border-orange-300">
                            <AlertCircle className="w-3 h-3 mr-1" />
                            Unmapped
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {dealer.hasMappingRule ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              const existingRule = rules.find(r => r.matchValue === dealer.apiDealerName);
                              if (existingRule) {
                                handleEdit(existingRule);
                              }
                            }}
                            data-testid={`button-edit-mapping-${dealer.apiDealerName}`}
                          >
                            <Edit className="w-3 h-3 mr-1" />
                            Edit
                          </Button>
                        ) : dealer.suggestedDealerId ? (
                          <Button
                            size="sm"
                            variant="default"
                            className="bg-yellow-500 hover:bg-yellow-600"
                            onClick={() => {
                              form.reset({
                                ruleName: `Map ${dealer.apiDealerName}`,
                                sourceField: "Dealer_Name",
                                matchType: "equals",
                                matchValue: dealer.apiDealerName,
                                dealerId: dealer.suggestedDealerId || "",
                                priority: 10,
                                isActive: true,
                                notes: `Auto-matched by domain: ${dealer.websiteDomain}`,
                              });
                              setSelectedDealerName(dealer.suggestedDealerName || "");
                              const websiteUrl = dealer.websiteDomain 
                                ? `https://${dealer.websiteDomain}` 
                                : dealer.sampleSourceUrl;
                              setSelectedDealerSourceUrl(websiteUrl);
                              setDialogOpen(true);
                            }}
                            data-testid={`button-review-match-${dealer.apiDealerName}`}
                          >
                            <CheckCircle className="w-3 h-3 mr-1" />
                            Review Match
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              form.reset({
                                ruleName: `Map ${dealer.apiDealerName}`,
                                sourceField: "Dealer_Name",
                                matchType: "equals",
                                matchValue: dealer.apiDealerName,
                                dealerId: "",
                                priority: 10,
                                isActive: true,
                                notes: "",
                              });
                              const websiteUrl = dealer.websiteDomain 
                                ? `https://${dealer.websiteDomain}` 
                                : dealer.sampleSourceUrl;
                              setSelectedDealerSourceUrl(websiteUrl);
                              setDialogOpen(true);
                            }}
                            data-testid={`button-create-mapping-${dealer.apiDealerName}`}
                          >
                            <Plus className="w-3 h-3 mr-1" />
                            Map
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  )})}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-4 text-muted-foreground">
              No dealer data available. Click Refresh to load.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Mapping Rule Dialog - standalone, triggered from API Breakdown */}
      <Dialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{editingRule ? "Edit" : "Create"} Mapping Rule</DialogTitle>
                  <DialogDescription>
                    Define a rule to automatically map vehicles to a dealer based on field values
                  </DialogDescription>
                </DialogHeader>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <FormField
                      control={form.control}
                      name="ruleName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Rule Name</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="e.g., Map RV World Vehicles" 
                              {...field}
                              data-testid="input-rule-name"
                            />
                          </FormControl>
                          <FormDescription>
                            A descriptive name for this mapping rule
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="matchValue"
                      render={({ field }) => {
                        // Get already-mapped dealer names
                        const alreadyMappedDealerNames = new Set(
                          rules
                            .filter(r => r.sourceField === "Dealer_Name" && r.id !== editingRule?.id)
                            .map(r => r.matchValue)
                        );

                        // Always show dropdown with dealer names from breakdown data
                        return (
                          <FormItem className="flex flex-col">
                            <FormLabel>API Dealer Name</FormLabel>
                            <Popover open={matchValuePopoverOpen} onOpenChange={setMatchValuePopoverOpen}>
                              <PopoverTrigger asChild>
                                <FormControl>
                                  <Button
                                    variant="outline"
                                    role="combobox"
                                    className={cn(
                                      "w-full justify-between",
                                      !field.value && "text-muted-foreground"
                                    )}
                                    data-testid="select-dealer-name-match-value"
                                  >
                                    {field.value || "Select dealer name"}
                                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                  </Button>
                                </FormControl>
                              </PopoverTrigger>
                              <PopoverContent className="w-[500px] p-0" align="start">
                                <Command shouldFilter={false}>
                                  <CommandInput
                                    placeholder="Search dealer names..."
                                    value={matchValueSearch}
                                    onValueChange={setMatchValueSearch}
                                  />
                                  <CommandList>
                                    <CommandEmpty>
                                      {scraperDealerNamesLoading ? "Loading dealer names..." : "No dealer name found."}
                                    </CommandEmpty>
                                    <CommandGroup>
                                      {scraperDealerNames
                                        .filter(name => 
                                          !matchValueSearch || 
                                          name.toLowerCase().includes(matchValueSearch.toLowerCase())
                                        )
                                        .map((dealerName) => {
                                          const isAlreadyMapped = alreadyMappedDealerNames.has(dealerName);
                                          
                                          return (
                                            <CommandItem
                                              key={dealerName}
                                              value={dealerName}
                                              onSelect={() => {
                                                if (!isAlreadyMapped) {
                                                  form.setValue("matchValue", dealerName);
                                                  // Also set the sourceField and matchType automatically
                                                  form.setValue("sourceField", "Dealer_Name");
                                                  form.setValue("matchType", "equals");
                                                  setMatchValuePopoverOpen(false);
                                                  setMatchValueSearch("");
                                                }
                                              }}
                                              disabled={isAlreadyMapped}
                                              className={cn(
                                                isAlreadyMapped && "opacity-50 cursor-not-allowed"
                                              )}
                                            >
                                              <Check
                                                className={cn(
                                                  "mr-2 h-4 w-4",
                                                  dealerName === field.value ? "opacity-100" : "opacity-0"
                                                )}
                                              />
                                              <span>
                                                {dealerName}
                                                {isAlreadyMapped && " (already mapped)"}
                                              </span>
                                            </CommandItem>
                                          );
                                        })}
                                    </CommandGroup>
                                  </CommandList>
                                </Command>
                              </PopoverContent>
                            </Popover>
                            <FormDescription>
                              Select the dealer name from the API inventory
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        );
                      }}
                    />

                    <FormField
                      control={form.control}
                      name="dealerId"
                      render={({ field }) => (
                        <FormItem className="flex flex-col">
                          <FormLabel>Assign to Dealer</FormLabel>
                          <div className="flex gap-2">
                            <Popover open={dealerPopoverOpen} onOpenChange={setDealerPopoverOpen}>
                              <PopoverTrigger asChild>
                                <FormControl>
                                  <Button
                                    variant="outline"
                                    role="combobox"
                                    className={cn(
                                      "flex-1 justify-between",
                                      !field.value && "text-muted-foreground"
                                    )}
                                    data-testid="select-dealer"
                                  >
                                    {field.value && selectedDealerName
                                      ? selectedDealerName
                                      : "Select dealer"}
                                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                  </Button>
                                </FormControl>
                              </PopoverTrigger>
                              <PopoverContent className="w-[400px] p-0">
                                <Command shouldFilter={false}>
                                  <CommandInput
                                    placeholder="Search dealers..."
                                    value={dealerSearch}
                                    onValueChange={setDealerSearch}
                                  />
                                  <CommandList>
                                    <CommandEmpty>
                                      {dealersLoading ? "Loading..." : "No dealer found."}
                                    </CommandEmpty>
                                    <CommandGroup>
                                      {dealers.map((dealer: any) => (
                                        <CommandItem
                                          key={dealer.id}
                                          value={dealer.name}
                                          onSelect={() => {
                                            form.setValue("dealerId", dealer.id);
                                            setSelectedDealerName(dealer.name);
                                            setDealerPopoverOpen(false);
                                            setDealerSearch("");
                                          }}
                                        >
                                          <Check
                                            className={cn(
                                              "mr-2 h-4 w-4",
                                              dealer.id === field.value ? "opacity-100" : "opacity-0"
                                            )}
                                          />
                                          {dealer.name}
                                        </CommandItem>
                                      ))}
                                    </CommandGroup>
                                  </CommandList>
                                </Command>
                              </PopoverContent>
                            </Popover>
                            <Button
                              type="button"
                              variant="outline"
                              size="default"
                              onClick={handleOpenCreateDealer}
                              disabled={aiLookupLoading}
                              data-testid="button-create-new-dealer"
                              title="Create a new dealer"
                            >
                              <Plus className="w-4 h-4 mr-1" />
                              New
                            </Button>
                          </div>
                          <FormDescription>
                            Which dealer to assign matching vehicles to
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <Dialog open={aiPreviewDialogOpen} onOpenChange={setAiPreviewDialogOpen}>
                      <DialogContent className="max-w-5xl w-[95vw] max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle className="flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-primary" />
                            AI Found Dealer Information
                          </DialogTitle>
                          <DialogDescription>
                            Review the information below. Accept to use it, or reject to enter manually.
                          </DialogDescription>
                        </DialogHeader>

                        {aiPreviewData && (
                          <div className="space-y-4 py-4">
                            <div className={cn(
                              "p-3 rounded-lg flex items-center gap-2",
                              aiPreviewData.confidence === "high" ? "bg-green-500/10 border border-green-500/30" :
                              aiPreviewData.confidence === "medium" ? "bg-yellow-500/10 border border-yellow-500/30" :
                              "bg-red-500/10 border border-red-500/30"
                            )}>
                              <AlertCircle className={cn(
                                "w-5 h-5",
                                aiPreviewData.confidence === "high" ? "text-green-600" :
                                aiPreviewData.confidence === "medium" ? "text-yellow-600" :
                                "text-red-600"
                              )} />
                              <div>
                                <p className="font-medium">
                                  {aiPreviewData.confidence === "high" ? "High Confidence" :
                                   aiPreviewData.confidence === "medium" ? "Medium Confidence" :
                                   "Low Confidence"} Match
                                </p>
                                <p className="text-xs text-muted-foreground">{aiPreviewData.source}</p>
                              </div>
                            </div>

                            {/* Basic Information */}
                            <div className="space-y-3">
                              <h4 className="text-sm font-semibold border-b pb-1">Basic Information</h4>
                              <div className="grid gap-2 text-sm">
                                <div className="grid grid-cols-3 gap-2">
                                  <div className="font-medium text-muted-foreground">Business Name</div>
                                  <div className="col-span-2 font-medium">{aiPreviewData.name}</div>
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                  <div className="font-medium text-muted-foreground">Address</div>
                                  <div className="col-span-2">{aiPreviewData.address || "—"}</div>
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                  <div className="font-medium text-muted-foreground">City, State ZIP</div>
                                  <div className="col-span-2">
                                    {[aiPreviewData.city, aiPreviewData.state, aiPreviewData.zipcode].filter(Boolean).join(", ") || "—"}
                                  </div>
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                  <div className="font-medium text-muted-foreground">Website</div>
                                  <div className="col-span-2">
                                    {aiPreviewData.website ? (
                                      <a href={aiPreviewData.website} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                                        {aiPreviewData.website}
                                      </a>
                                    ) : "—"}
                                  </div>
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                  <div className="font-medium text-muted-foreground">Coordinates</div>
                                  <div className="col-span-2">
                                    {aiPreviewData.latitude && aiPreviewData.longitude 
                                      ? `${aiPreviewData.latitude}, ${aiPreviewData.longitude}`
                                      : "—"}
                                  </div>
                                </div>
                                <div className="grid grid-cols-3 gap-2">
                                  <div className="font-medium text-muted-foreground">Vehicle Types</div>
                                  <div className="col-span-2 flex flex-wrap gap-1">
                                    {(aiPreviewData.shopTypes || []).map((type) => (
                                      <Badge key={type} variant="secondary">{type}</Badge>
                                    ))}
                                  </div>
                                </div>
                                {aiPreviewData.description && (
                                  <div className="grid grid-cols-3 gap-2">
                                    <div className="font-medium text-muted-foreground">Description</div>
                                    <div className="col-span-2 text-muted-foreground text-xs">{aiPreviewData.description}</div>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Contact Information */}
                            <div className="space-y-3">
                              <h4 className="text-sm font-semibold border-b pb-1">Contact Information</h4>
                              <div className="grid grid-cols-2 gap-4 text-sm">
                                <div className="space-y-2">
                                  <div className="grid grid-cols-2 gap-2">
                                    <div className="font-medium text-muted-foreground">Main Phone</div>
                                    <div>{aiPreviewData.phone || "—"}</div>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2">
                                    <div className="font-medium text-muted-foreground">Sales Phone</div>
                                    <div>{aiPreviewData.salesPhone || "—"}</div>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2">
                                    <div className="font-medium text-muted-foreground">Service Phone</div>
                                    <div>{aiPreviewData.servicePhone || "—"}</div>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2">
                                    <div className="font-medium text-muted-foreground">Parts Phone</div>
                                    <div>{aiPreviewData.partsPhone || "—"}</div>
                                  </div>
                                </div>
                                <div className="space-y-2">
                                  <div className="grid grid-cols-2 gap-2">
                                    <div className="font-medium text-muted-foreground">Main Email</div>
                                    <div className="truncate">{aiPreviewData.email || "—"}</div>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2">
                                    <div className="font-medium text-muted-foreground">Sales Email</div>
                                    <div className="truncate">{aiPreviewData.salesEmail || "—"}</div>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2">
                                    <div className="font-medium text-muted-foreground">Service Email</div>
                                    <div className="truncate">{aiPreviewData.serviceEmail || "—"}</div>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2">
                                    <div className="font-medium text-muted-foreground">Parts Email</div>
                                    <div className="truncate">{aiPreviewData.partsEmail || "—"}</div>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Operating Hours */}
                            {aiPreviewData.operatingHours && (
                              <div className="space-y-3">
                                <h4 className="text-sm font-semibold border-b pb-1">Operating Hours</h4>
                                <div className="grid grid-cols-2 gap-2 text-sm">
                                  {(() => {
                                    try {
                                      const hours = typeof aiPreviewData.operatingHours === 'object' 
                                        ? aiPreviewData.operatingHours 
                                        : JSON.parse(aiPreviewData.operatingHours);
                                      
                                      const formatTime = (time: any): string => {
                                        if (typeof time === 'string') return time;
                                        if (typeof time === 'object' && time !== null) {
                                          if (time.opens && time.closes) {
                                            return `${time.opens} - ${time.closes}`;
                                          }
                                          if (Array.isArray(time)) {
                                            return time.map((t: any) => formatTime(t)).join(', ');
                                          }
                                          const vals = Object.values(time).filter(v => typeof v === 'string');
                                          return vals.length > 0 ? vals.join(' - ') : 'Hours available';
                                        }
                                        return String(time);
                                      };
                                      
                                      const dayOrder = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
                                      const entries = Object.entries(hours).sort((a, b) => {
                                        const aIdx = dayOrder.indexOf(a[0].toLowerCase());
                                        const bIdx = dayOrder.indexOf(b[0].toLowerCase());
                                        if (aIdx === -1 && bIdx === -1) return 0;
                                        if (aIdx === -1) return 1;
                                        if (bIdx === -1) return -1;
                                        return aIdx - bIdx;
                                      });
                                      
                                      return entries.map(([day, time]) => (
                                        <div key={day} className="flex justify-between gap-2">
                                          <span className="font-medium text-muted-foreground capitalize">
                                            {day.replace(/_/g, ' ')}
                                          </span>
                                          <span>{formatTime(time)}</span>
                                        </div>
                                      ));
                                    } catch {
                                      return <div className="text-muted-foreground">Unable to parse hours</div>;
                                    }
                                  })()}
                                </div>
                              </div>
                            )}

                            {/* Review Site URLs */}
                            {(() => {
                              const reviewSites = [
                                { url: aiPreviewData.reviewUrlGoogle, label: "Google Maps" },
                                { url: aiPreviewData.reviewUrlYelp, label: "Yelp" },
                                { url: aiPreviewData.reviewUrlFacebook, label: "Facebook" },
                                { url: aiPreviewData.reviewUrlBbb, label: "BBB" },
                                { url: aiPreviewData.reviewUrlTrustpilot, label: "Trustpilot" },
                                { url: aiPreviewData.reviewUrlBirdeye, label: "Birdeye" },
                                { url: aiPreviewData.reviewUrlConsumeraffairs, label: "ConsumerAffairs" },
                                { url: aiPreviewData.reviewUrlYellowpages, label: "YellowPages" },
                                { url: aiPreviewData.reviewUrlFoursquare, label: "Foursquare" },
                                { url: aiPreviewData.reviewUrlAppleMaps, label: "Apple Maps" },
                                { url: aiPreviewData.reviewUrlBingMaps, label: "Bing Maps" },
                                { url: aiPreviewData.reviewUrlDealerrater, label: "DealerRater" },
                                { url: aiPreviewData.reviewUrlEdmunds, label: "Edmunds" },
                                { url: aiPreviewData.reviewUrlRepairpal, label: "RepairPal" },
                                { url: aiPreviewData.reviewUrlSurecritic, label: "SureCritic" },
                                { url: aiPreviewData.reviewUrlCarfax, label: "Carfax" },
                                { url: aiPreviewData.reviewUrlKbb, label: "KBB" },
                                { url: aiPreviewData.reviewUrlAaa, label: "AAA" },
                                { url: aiPreviewData.reviewUrlRvServiceReviews, label: "RV Service Reviews" },
                                { url: aiPreviewData.reviewUrlRvRepairDirect, label: "RV Repair Direct" },
                              ].filter(site => site.url);
                              
                              return reviewSites.length > 0 ? (
                                <div className="space-y-3">
                                  <h4 className="text-sm font-semibold border-b pb-1">
                                    Review Sites ({reviewSites.length} found)
                                  </h4>
                                  <div className="flex flex-wrap gap-2">
                                    {reviewSites.map(site => (
                                      <a key={site.label} href={site.url!} target="_blank" rel="noopener noreferrer">
                                        <Badge variant="outline" className="cursor-pointer hover:bg-secondary">
                                          {site.label}
                                        </Badge>
                                      </a>
                                    ))}
                                  </div>
                                </div>
                              ) : null;
                            })()}

                            {/* Logo Preview */}
                            {aiPreviewData.logoUrl && (
                              <div className="space-y-3">
                                <h4 className="text-sm font-semibold border-b pb-1">Logo</h4>
                                <div className="flex items-center gap-3">
                                  <img 
                                    src={aiPreviewData.logoUrl} 
                                    alt="Dealer logo" 
                                    className="h-12 max-w-[200px] object-contain rounded border"
                                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                  />
                                  <span className="text-xs text-muted-foreground truncate max-w-xs">{aiPreviewData.logoUrl}</span>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="flex justify-between items-center gap-2 pt-4 border-t">
                          <div>
                            {serpApiConfigured && (
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={handleEnrichWithSearch}
                                disabled={enrichLoading}
                                data-testid="button-enrich-search"
                                title="Search for review URLs, hours, and more"
                              >
                                {enrichLoading ? (
                                  <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Enriching...
                                  </>
                                ) : (
                                  <>
                                    <Search className="w-4 h-4 mr-2" />
                                    Enrich with Search
                                  </>
                                )}
                              </Button>
                            )}
                          </div>
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              onClick={handleRejectAiResult}
                              data-testid="button-reject-ai"
                            >
                              <X className="w-4 h-4 mr-2" />
                              Reject
                            </Button>
                            <Button
                              type="button"
                              onClick={handleAcceptAiResult}
                              data-testid="button-accept-ai"
                            >
                              <Check className="w-4 h-4 mr-2" />
                              Accept & Create Dealer
                            </Button>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>

                    <Dialog open={createDealerDialogOpen} onOpenChange={setCreateDealerDialogOpen}>
                      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle className="flex items-center gap-2">
                            <Building2 className="w-5 h-5" />
                            Create New Dealer
                          </DialogTitle>
                          <DialogDescription>
                            Review and save the dealer information. Make any corrections if needed.
                          </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-4 py-4">
                          {!newDealerData?.address && (
                            <div className="p-3 bg-primary/5 rounded-lg border border-primary/20 space-y-3">
                              <div className="flex items-center gap-2">
                                <Sparkles className="w-5 h-5 text-primary" />
                                <div className="flex-1">
                                  <p className="text-sm font-medium">AI-Powered Lookup</p>
                                  <p className="text-xs text-muted-foreground">Enter the dealer website to auto-fill all information</p>
                                </div>
                              </div>
                              <div className="flex gap-2">
                                <div className="flex-1">
                                  <Input
                                    value={createDealerWebsite}
                                    onChange={(e) => setCreateDealerWebsite(e.target.value)}
                                    placeholder="https://www.dealer.com"
                                    data-testid="input-create-dealer-website"
                                  />
                                </div>
                                <Button
                                  type="button"
                                  size="default"
                                  onClick={handleAiLookup}
                                  disabled={aiLookupLoading || !createDealerWebsite.trim()}
                                  data-testid="button-ai-lookup"
                                >
                                  {aiLookupLoading ? (
                                    <>
                                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                      Searching...
                                    </>
                                  ) : (
                                    <>
                                      <Sparkles className="w-4 h-4 mr-2" />
                                      Find Dealer Info
                                    </>
                                  )}
                                </Button>
                              </div>
                            </div>
                          )}

                          {newDealerData?.confidence && newDealerData.source && (
                            <div className={cn(
                              "p-2 rounded-lg text-sm flex items-center gap-2",
                              newDealerData.confidence === "high" ? "bg-green-500/10 text-green-700" :
                              newDealerData.confidence === "medium" ? "bg-yellow-500/10 text-yellow-700" :
                              "bg-red-500/10 text-red-700"
                            )}>
                              <AlertCircle className="w-4 h-4" />
                              <span>
                                {newDealerData.confidence.charAt(0).toUpperCase() + newDealerData.confidence.slice(1)} confidence
                                {newDealerData.source && ` - ${newDealerData.source}`}
                              </span>
                            </div>
                          )}

                          <div className="grid gap-4">
                            <div>
                              <label className="text-sm font-medium flex items-center gap-1">
                                <Building2 className="w-4 h-4" /> Dealer Name *
                              </label>
                              <Input
                                value={newDealerData?.name || ""}
                                onChange={(e) => setNewDealerData(prev => prev ? { ...prev, name: e.target.value } : null)}
                                placeholder="e.g., William Family RV"
                                data-testid="input-new-dealer-name"
                              />
                            </div>

                            <div>
                              <label className="text-sm font-medium flex items-center gap-1">
                                <MapPin className="w-4 h-4" /> Street Address *
                              </label>
                              <Input
                                value={newDealerData?.address || ""}
                                onChange={(e) => setNewDealerData(prev => prev ? { ...prev, address: e.target.value } : null)}
                                placeholder="e.g., 123 Main Street"
                                data-testid="input-new-dealer-address"
                              />
                            </div>

                            <div className="grid grid-cols-4 gap-3">
                              <div className="col-span-2">
                                <label className="text-sm font-medium">City *</label>
                                <Input
                                  value={newDealerData?.city || ""}
                                  onChange={(e) => setNewDealerData(prev => prev ? { ...prev, city: e.target.value } : null)}
                                  placeholder="City"
                                  data-testid="input-new-dealer-city"
                                />
                              </div>
                              <div>
                                <label className="text-sm font-medium">State *</label>
                                <Input
                                  value={newDealerData?.state || ""}
                                  onChange={(e) => setNewDealerData(prev => prev ? { ...prev, state: e.target.value.toUpperCase().slice(0, 2) } : null)}
                                  placeholder="TX"
                                  maxLength={2}
                                  data-testid="input-new-dealer-state"
                                />
                              </div>
                              <div>
                                <label className="text-sm font-medium">ZIP *</label>
                                <Input
                                  value={newDealerData?.zipcode || ""}
                                  onChange={(e) => setNewDealerData(prev => prev ? { ...prev, zipcode: e.target.value } : null)}
                                  placeholder="12345"
                                  data-testid="input-new-dealer-zip"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="text-sm font-medium flex items-center gap-1">
                                  <Phone className="w-4 h-4" /> Phone
                                </label>
                                <Input
                                  value={newDealerData?.phone || ""}
                                  onChange={(e) => setNewDealerData(prev => prev ? { ...prev, phone: e.target.value, mainPhone: e.target.value } : null)}
                                  placeholder="(555) 123-4567"
                                  data-testid="input-new-dealer-phone"
                                />
                              </div>
                              <div>
                                <label className="text-sm font-medium flex items-center gap-1">
                                  <Mail className="w-4 h-4" /> Email
                                </label>
                                <Input
                                  value={newDealerData?.email || ""}
                                  onChange={(e) => setNewDealerData(prev => prev ? { ...prev, email: e.target.value, mainEmail: e.target.value } : null)}
                                  placeholder="sales@dealer.com"
                                  data-testid="input-new-dealer-email"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="text-sm font-medium flex items-center gap-1">
                                <Globe className="w-4 h-4" /> Website
                              </label>
                              <Input
                                value={newDealerData?.website || ""}
                                onChange={(e) => setNewDealerData(prev => prev ? { ...prev, website: e.target.value } : null)}
                                placeholder="https://www.dealer.com"
                                data-testid="input-new-dealer-website"
                              />
                            </div>

                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <label className="text-sm font-medium">Coordinates *</label>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={handleGeocodeFromAddress}
                                  disabled={geocodingLoading || (!newDealerData?.address && !newDealerData?.city && !newDealerData?.state && !newDealerData?.zipcode)}
                                  data-testid="button-geocode-address"
                                  className="text-xs h-7"
                                >
                                  {geocodingLoading ? (
                                    <>
                                      <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                                      Finding...
                                    </>
                                  ) : (
                                    <>
                                      <Sparkles className="w-3 h-3 mr-1" />
                                      Get from Address
                                    </>
                                  )}
                                </Button>
                              </div>
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <label className="text-xs text-muted-foreground">Latitude</label>
                                  <Input
                                    value={newDealerData?.latitude || ""}
                                    onChange={(e) => setNewDealerData(prev => prev ? { ...prev, latitude: e.target.value } : null)}
                                    placeholder="35.7796"
                                    data-testid="input-new-dealer-lat"
                                  />
                                </div>
                                <div>
                                  <label className="text-xs text-muted-foreground">Longitude</label>
                                  <Input
                                    value={newDealerData?.longitude || ""}
                                    onChange={(e) => setNewDealerData(prev => prev ? { ...prev, longitude: e.target.value } : null)}
                                    placeholder="-78.6382"
                                    data-testid="input-new-dealer-lng"
                                  />
                                </div>
                              </div>
                            </div>

                            <div>
                              <label className="text-sm font-medium">Shop Types *</label>
                              <div className="flex flex-wrap gap-2 mt-2">
                                {shopTypeOptions.map((type) => (
                                  <Badge
                                    key={type}
                                    variant={(newDealerData?.shopTypes || []).includes(type) ? "default" : "outline"}
                                    className="cursor-pointer"
                                    onClick={() => {
                                      setNewDealerData(prev => {
                                        if (!prev) return null;
                                        const currentTypes = prev.shopTypes || [];
                                        const newTypes = currentTypes.includes(type)
                                          ? currentTypes.filter(t => t !== type)
                                          : [...currentTypes, type];
                                        return { ...prev, shopTypes: newTypes };
                                      });
                                    }}
                                    data-testid={`badge-shop-type-${type.toLowerCase()}`}
                                  >
                                    {type}
                                  </Badge>
                                ))}
                              </div>
                            </div>

                            <div>
                              <label className="text-sm font-medium">Description</label>
                              <Textarea
                                value={newDealerData?.description || ""}
                                onChange={(e) => setNewDealerData(prev => prev ? { ...prev, description: e.target.value } : null)}
                                placeholder="Brief description of the dealership..."
                                rows={2}
                                className="resize-none"
                                data-testid="textarea-new-dealer-description"
                              />
                            </div>

                            {/* Extended Contact Information */}
                            {(newDealerData?.salesPhone || newDealerData?.servicePhone || newDealerData?.partsPhone || 
                              newDealerData?.salesEmail || newDealerData?.serviceEmail || newDealerData?.partsEmail) && (
                              <div className="border-t pt-4 mt-2">
                                <h4 className="text-sm font-semibold mb-3">Extended Contact Information</h4>
                                <div className="grid grid-cols-2 gap-3">
                                  <div>
                                    <label className="text-xs text-muted-foreground">Sales Phone</label>
                                    <Input
                                      value={newDealerData?.salesPhone || ""}
                                      onChange={(e) => setNewDealerData(prev => prev ? { ...prev, salesPhone: e.target.value } : null)}
                                      placeholder="Sales phone"
                                      className="h-8 text-sm"
                                      data-testid="input-sales-phone"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-xs text-muted-foreground">Sales Email</label>
                                    <Input
                                      value={newDealerData?.salesEmail || ""}
                                      onChange={(e) => setNewDealerData(prev => prev ? { ...prev, salesEmail: e.target.value } : null)}
                                      placeholder="Sales email"
                                      className="h-8 text-sm"
                                      data-testid="input-sales-email"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-xs text-muted-foreground">Service Phone</label>
                                    <Input
                                      value={newDealerData?.servicePhone || ""}
                                      onChange={(e) => setNewDealerData(prev => prev ? { ...prev, servicePhone: e.target.value } : null)}
                                      placeholder="Service phone"
                                      className="h-8 text-sm"
                                      data-testid="input-service-phone"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-xs text-muted-foreground">Service Email</label>
                                    <Input
                                      value={newDealerData?.serviceEmail || ""}
                                      onChange={(e) => setNewDealerData(prev => prev ? { ...prev, serviceEmail: e.target.value } : null)}
                                      placeholder="Service email"
                                      className="h-8 text-sm"
                                      data-testid="input-service-email"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-xs text-muted-foreground">Parts Phone</label>
                                    <Input
                                      value={newDealerData?.partsPhone || ""}
                                      onChange={(e) => setNewDealerData(prev => prev ? { ...prev, partsPhone: e.target.value } : null)}
                                      placeholder="Parts phone"
                                      className="h-8 text-sm"
                                      data-testid="input-parts-phone"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-xs text-muted-foreground">Parts Email</label>
                                    <Input
                                      value={newDealerData?.partsEmail || ""}
                                      onChange={(e) => setNewDealerData(prev => prev ? { ...prev, partsEmail: e.target.value } : null)}
                                      placeholder="Parts email"
                                      className="h-8 text-sm"
                                      data-testid="input-parts-email"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-xs text-muted-foreground">Customer Service Phone</label>
                                    <Input
                                      value={newDealerData?.customerServicePhone || ""}
                                      onChange={(e) => setNewDealerData(prev => prev ? { ...prev, customerServicePhone: e.target.value } : null)}
                                      placeholder="Customer service phone"
                                      className="h-8 text-sm"
                                      data-testid="input-customer-service-phone"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-xs text-muted-foreground">Customer Service Email</label>
                                    <Input
                                      value={newDealerData?.customerServiceEmail || ""}
                                      onChange={(e) => setNewDealerData(prev => prev ? { ...prev, customerServiceEmail: e.target.value } : null)}
                                      placeholder="Customer service email"
                                      className="h-8 text-sm"
                                      data-testid="input-customer-service-email"
                                    />
                                  </div>
                                </div>
                              </div>
                            )}

                            {/* Operating Hours */}
                            {newDealerData?.operatingHours && (
                              <div className="border-t pt-4 mt-2">
                                <h4 className="text-sm font-semibold mb-3">Operating Hours</h4>
                                <div className="grid grid-cols-2 gap-2 text-sm bg-muted/30 p-3 rounded-lg">
                                  {(() => {
                                    try {
                                      const hours = typeof newDealerData.operatingHours === 'object' 
                                        ? newDealerData.operatingHours 
                                        : JSON.parse(newDealerData.operatingHours);
                                      return Object.entries(hours).map(([day, time]) => (
                                        <div key={day} className="flex justify-between gap-2">
                                          <span className="font-medium text-muted-foreground capitalize">{day}</span>
                                          <span>{String(time)}</span>
                                        </div>
                                      ));
                                    } catch {
                                      return <div className="text-muted-foreground col-span-2">Hours data available</div>;
                                    }
                                  })()}
                                </div>
                              </div>
                            )}

                            {/* Review Site URLs */}
                            {(newDealerData?.reviewUrlGoogle || newDealerData?.reviewUrlYelp || newDealerData?.reviewUrlFacebook || 
                              newDealerData?.reviewUrlBbb || newDealerData?.reviewUrlDealerrater) && (
                              <div className="border-t pt-4 mt-2">
                                <h4 className="text-sm font-semibold mb-3">Review Sites</h4>
                                <div className="space-y-2">
                                  {newDealerData?.reviewUrlGoogle && (
                                    <div>
                                      <label className="text-xs text-muted-foreground">Google Reviews</label>
                                      <Input
                                        value={newDealerData.reviewUrlGoogle}
                                        onChange={(e) => setNewDealerData(prev => prev ? { ...prev, reviewUrlGoogle: e.target.value } : null)}
                                        className="h-8 text-xs"
                                        data-testid="input-review-google"
                                      />
                                    </div>
                                  )}
                                  {newDealerData?.reviewUrlYelp && (
                                    <div>
                                      <label className="text-xs text-muted-foreground">Yelp</label>
                                      <Input
                                        value={newDealerData.reviewUrlYelp}
                                        onChange={(e) => setNewDealerData(prev => prev ? { ...prev, reviewUrlYelp: e.target.value } : null)}
                                        className="h-8 text-xs"
                                        data-testid="input-review-yelp"
                                      />
                                    </div>
                                  )}
                                  {newDealerData?.reviewUrlFacebook && (
                                    <div>
                                      <label className="text-xs text-muted-foreground">Facebook</label>
                                      <Input
                                        value={newDealerData.reviewUrlFacebook}
                                        onChange={(e) => setNewDealerData(prev => prev ? { ...prev, reviewUrlFacebook: e.target.value } : null)}
                                        className="h-8 text-xs"
                                        data-testid="input-review-facebook"
                                      />
                                    </div>
                                  )}
                                  {newDealerData?.reviewUrlBbb && (
                                    <div>
                                      <label className="text-xs text-muted-foreground">BBB</label>
                                      <Input
                                        value={newDealerData.reviewUrlBbb}
                                        onChange={(e) => setNewDealerData(prev => prev ? { ...prev, reviewUrlBbb: e.target.value } : null)}
                                        className="h-8 text-xs"
                                        data-testid="input-review-bbb"
                                      />
                                    </div>
                                  )}
                                  {newDealerData?.reviewUrlDealerrater && (
                                    <div>
                                      <label className="text-xs text-muted-foreground">DealerRater</label>
                                      <Input
                                        value={newDealerData.reviewUrlDealerrater}
                                        onChange={(e) => setNewDealerData(prev => prev ? { ...prev, reviewUrlDealerrater: e.target.value } : null)}
                                        className="h-8 text-xs"
                                        data-testid="input-review-dealerrater"
                                      />
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Logo */}
                            {newDealerData?.logoUrl && (
                              <div className="border-t pt-4 mt-2">
                                <h4 className="text-sm font-semibold mb-3">Logo</h4>
                                <div className="flex items-center gap-3">
                                  <img 
                                    src={newDealerData.logoUrl} 
                                    alt="Dealer logo" 
                                    className="h-10 max-w-[150px] object-contain rounded border"
                                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                  />
                                  <Input
                                    value={newDealerData.logoUrl}
                                    onChange={(e) => setNewDealerData(prev => prev ? { ...prev, logoUrl: e.target.value } : null)}
                                    className="h-8 text-xs flex-1"
                                    placeholder="Logo URL"
                                    data-testid="input-logo-url"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-4 border-t">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              setCreateDealerDialogOpen(false);
                              setNewDealerData(null);
                            }}
                            data-testid="button-cancel-create-dealer"
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            onClick={handleSaveNewDealer}
                            disabled={savingDealer}
                            data-testid="button-save-new-dealer"
                          >
                            {savingDealer ? (
                              <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                Creating...
                              </>
                            ) : (
                              <>
                                <Plus className="w-4 h-4 mr-2" />
                                Create Dealer
                              </>
                            )}
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>

                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="priority"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Priority</FormLabel>
                            <FormControl>
                              <Input 
                                type="number" 
                                min="1" 
                                max="999" 
                                {...field}
                                data-testid="input-priority"
                              />
                            </FormControl>
                            <FormDescription>
                              Higher priority rules apply first
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="isActive"
                        render={({ field }) => (
                          <FormItem className="flex flex-col justify-between">
                            <FormLabel>Active</FormLabel>
                            <FormControl>
                              <Switch
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                data-testid="switch-is-active"
                              />
                            </FormControl>
                            <FormDescription>
                              Enable/disable this rule
                            </FormDescription>
                          </FormItem>
                        )}
                      />
                    </div>

                    <FormField
                      control={form.control}
                      name="notes"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Notes (Optional)</FormLabel>
                          <FormControl>
                            <Textarea 
                              placeholder="Additional notes about this rule..."
                              className="resize-none"
                              rows={3}
                              {...field}
                              data-testid="textarea-notes"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="flex justify-end gap-2 pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleDialogOpenChange(false)}
                        data-testid="button-cancel"
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={createMutation.isPending || updateMutation.isPending}
                        data-testid="button-save-rule"
                      >
                        {editingRule ? "Update" : "Create"} Rule
                      </Button>
                    </div>
                  </form>
                </Form>
        </DialogContent>
      </Dialog>

      {/* Gap Analysis Dialog */}
      <Dialog open={!!gapAnalysisDealer} onOpenChange={(open) => !open && setGapAnalysisDealer(null)}>
        <DialogContent className="sm:max-w-[90vw] max-h-[90vh] overflow-y-auto" style={{ maxWidth: '1200px', width: '90vw' }}>
          <DialogHeader>
            <DialogTitle>Gap Analysis: {gapAnalysisDealer}</DialogTitle>
            <DialogDescription>
              Breakdown of mapped vehicles not meeting marketplace requirements
            </DialogDescription>
          </DialogHeader>
          {gapAnalysisLoading ? (
            <div className="text-center py-8 text-muted-foreground">Loading gap analysis...</div>
          ) : gapAnalysisData ? (
            <div className="space-y-6">
              {/* Summary */}
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-green-50 dark:bg-green-950/30 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-green-600">{gapAnalysisData.summary.totalMapped}</div>
                  <div className="text-sm text-muted-foreground">Total Mapped</div>
                </div>
                <div className="bg-blue-50 dark:bg-blue-950/30 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-blue-600">{gapAnalysisData.summary.totalLive}</div>
                  <div className="text-sm text-muted-foreground">Live in Marketplace</div>
                </div>
                <div className="bg-red-50 dark:bg-red-950/30 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-red-600">{gapAnalysisData.summary.totalWithIssues}</div>
                  <div className="text-sm text-muted-foreground">With Issues</div>
                </div>
              </div>

              {/* Issue Breakdown */}
              <div className="space-y-4">
                <h4 className="font-semibold">Issue Breakdown</h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {gapAnalysisData.summary.issueBreakdown.noImages > 0 && (
                    <div className="border rounded-lg p-3">
                      <div className="flex items-center gap-2">
                        <ImageIcon className="w-4 h-4 text-red-500" />
                        <span className="font-medium">No Images</span>
                      </div>
                      <div className="text-2xl font-bold text-red-600">{gapAnalysisData.summary.issueBreakdown.noImages}</div>
                    </div>
                  )}
                  {gapAnalysisData.summary.issueBreakdown.singleImage > 0 && (
                    <div className="border rounded-lg p-3">
                      <div className="flex items-center gap-2">
                        <ImageIcon className="w-4 h-4 text-orange-500" />
                        <span className="font-medium">Only 1 Image</span>
                      </div>
                      <div className="text-2xl font-bold text-orange-600">{gapAnalysisData.summary.issueBreakdown.singleImage}</div>
                    </div>
                  )}
                  {gapAnalysisData.summary.issueBreakdown.noPrice > 0 && (
                    <div className="border rounded-lg p-3">
                      <div className="flex items-center gap-2">
                        <DollarSign className="w-4 h-4 text-red-500" />
                        <span className="font-medium">No Price</span>
                      </div>
                      <div className="text-2xl font-bold text-red-600">{gapAnalysisData.summary.issueBreakdown.noPrice}</div>
                    </div>
                  )}
                  {gapAnalysisData.summary.issueBreakdown.notInStock > 0 && (
                    <div className="border rounded-lg p-3">
                      <div className="flex items-center gap-2">
                        <Package className="w-4 h-4 text-yellow-500" />
                        <span className="font-medium">Not In Stock</span>
                      </div>
                      <div className="text-2xl font-bold text-yellow-600">{gapAnalysisData.summary.issueBreakdown.notInStock}</div>
                    </div>
                  )}
                  {gapAnalysisData.summary.issueBreakdown.notActive > 0 && (
                    <div className="border rounded-lg p-3">
                      <div className="flex items-center gap-2">
                        <EyeOff className="w-4 h-4 text-gray-500" />
                        <span className="font-medium">Not Active</span>
                      </div>
                      <div className="text-2xl font-bold text-gray-600">{gapAnalysisData.summary.issueBreakdown.notActive}</div>
                    </div>
                  )}
                  {gapAnalysisData.summary.issueBreakdown.noTypeId > 0 && (
                    <div className="border rounded-lg p-3">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-purple-500" />
                        <span className="font-medium">Missing Type</span>
                      </div>
                      <div className="text-2xl font-bold text-purple-600">{gapAnalysisData.summary.issueBreakdown.noTypeId}</div>
                    </div>
                  )}
                </div>
              </div>

              {/* Sample Vehicles with Issues */}
              <div className="space-y-4">
                <h4 className="font-semibold">Sample Vehicles (up to 100 per category)</h4>
                <Tabs defaultValue={
                  gapAnalysisData.issues.singleImage?.length ? "singleImage" :
                  gapAnalysisData.issues.noImages?.length ? "noImages" :
                  gapAnalysisData.issues.noPrice?.length ? "noPrice" :
                  gapAnalysisData.issues.noTypeId?.length ? "noTypeId" :
                  gapAnalysisData.issues.notInStock?.length ? "notInStock" :
                  "notActive"
                } className="w-full">
                  <TabsList className="flex flex-wrap h-auto gap-1 bg-muted/50 p-1">
                    {gapAnalysisData.summary.issueBreakdown.noImages > 0 && (
                      <TabsTrigger value="noImages" className="text-xs px-2 py-1">
                        No Img ({gapAnalysisData.summary.issueBreakdown.noImages})
                      </TabsTrigger>
                    )}
                    {gapAnalysisData.summary.issueBreakdown.singleImage > 0 && (
                      <TabsTrigger value="singleImage" className="text-xs px-2 py-1">
                        1 Img ({gapAnalysisData.summary.issueBreakdown.singleImage})
                      </TabsTrigger>
                    )}
                    {gapAnalysisData.summary.issueBreakdown.noPrice > 0 && (
                      <TabsTrigger value="noPrice" className="text-xs px-2 py-1">
                        No $ ({gapAnalysisData.summary.issueBreakdown.noPrice})
                      </TabsTrigger>
                    )}
                    {gapAnalysisData.summary.issueBreakdown.notInStock > 0 && (
                      <TabsTrigger value="notInStock" className="text-xs px-2 py-1">
                        Sold ({gapAnalysisData.summary.issueBreakdown.notInStock})
                      </TabsTrigger>
                    )}
                    {gapAnalysisData.summary.issueBreakdown.notActive > 0 && (
                      <TabsTrigger value="notActive" className="text-xs px-2 py-1">
                        Inactive ({gapAnalysisData.summary.issueBreakdown.notActive})
                      </TabsTrigger>
                    )}
                    {gapAnalysisData.summary.issueBreakdown.noTypeId > 0 && (
                      <TabsTrigger value="noTypeId" className="text-xs px-2 py-1">
                        No Type ({gapAnalysisData.summary.issueBreakdown.noTypeId})
                      </TabsTrigger>
                    )}
                  </TabsList>
                  {Object.entries(gapAnalysisData.issues).map(([key, vehicles]: [string, any]) => (
                    <TabsContent key={key} value={key} className="mt-4">
                      {vehicles && vehicles.length > 0 ? (
                        <div className="border rounded-lg overflow-hidden max-h-[300px] overflow-y-auto">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead>Year</TableHead>
                                <TableHead>Make</TableHead>
                                <TableHead>Model</TableHead>
                                <TableHead>VIN</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Images</TableHead>
                                <TableHead>Price</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {vehicles.map((v: any) => (
                                <TableRow key={v.id}>
                                  <TableCell>{v.year}</TableCell>
                                  <TableCell>{v.make}</TableCell>
                                  <TableCell>{v.model}</TableCell>
                                  <TableCell className="font-mono text-xs">{v.vin || '-'}</TableCell>
                                  <TableCell>
                                    <Badge variant={v.status === 'In Stock' ? 'default' : 'secondary'}>
                                      {v.status}
                                    </Badge>
                                  </TableCell>
                                  <TableCell>{v.imageCount}</TableCell>
                                  <TableCell>{v.price ? `$${v.price.toLocaleString()}` : '-'}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      ) : (
                        <div className="text-center py-4 text-muted-foreground">No vehicles in this category</div>
                      )}
                    </TabsContent>
                  ))}
                </Tabs>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

    </div>
  );
}

