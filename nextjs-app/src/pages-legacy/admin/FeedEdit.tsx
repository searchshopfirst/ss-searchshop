import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Combobox } from "@/components/ui/combobox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { ArrowLeft, Save, Play, CheckCircle, XCircle, Clock, AlertCircle, Trash2, ChevronsUpDown, Check, Maximize2, Settings, Lock } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { FeedConfig, Dealer, ImportJob } from "@/lib/db/schema";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { useMutation } from "@tanstack/react-query";

export default function FeedEdit() {
  const router = useRouter();
  const params = useParams();
  const isNewFeed = params.id === "new";
  const feedId = params.id;
  const { toast } = useToast();

  // Check URL query parameter for default tab
  const urlParams = new URLSearchParams(window.location.search);
  const defaultTab = urlParams.get("tab") || "configuration";
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [isImporting, setIsImporting] = useState(false);
  const [formData, setFormData] = useState({
    dealerId: "",
    vertical: null as string | null, // rv, boat, cycle, atv, auto, snowmobile, or null for mixed-vertical
    feedType: "csv" as "csv" | "xml" | "api" | "ftp" | "manual_upload",
    status: "active" as "active" | "paused" | "error",
    scheduleFrequency: "daily" as "manual" | "hourly" | "every_6_hours" | "daily" | "weekly",
    connectionConfig: "",
    notes: "",
    locationFilterEnabled: false,
    locationFilterField: "",
    locationFilterOperator: "equals" as "equals" | "contains" | "starts_with" | "ends_with",
    locationFilterValue: "",
  });

  // State for manual CSV upload
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>("");
  const fileJustUploadedRef = useRef(false); // Track if file was uploaded in this session

  // FTP-specific form state
  const [ftpConfig, setFtpConfig] = useState({
    host: "",
    username: "",
    password: "",
    folder: "",
    transferMode: "passive",
  });

  // Dealer search state
  const [dealerSearch, setDealerSearch] = useState("");
  const [selectedDealerName, setSelectedDealerName] = useState("");
  
  // Available filter values state
  const [showAvailableValues, setShowAvailableValues] = useState(false);
  const [availableValues, setAvailableValues] = useState<{ value: string; count: number }[]>([]);
  const [loadingValues, setLoadingValues] = useState(false);

  // Group status update dialog state
  const [showGroupStatusDialog, setShowGroupStatusDialog] = useState(false);
  const [pendingStatusChange, setPendingStatusChange] = useState<string | null>(null);
  const [originalStatus, setOriginalStatus] = useState<string | null>(null);

  // Fetch all existing feeds to check which dealers already have feeds
  // Also needed to calculate grouped feeds count
  const { data: allFeedsData } = useQuery<{ feeds: FeedConfig[] }>({
    queryKey: ["/api/admin/feeds"],
    queryFn: async () => {
      const res = await fetch("/api/admin/feeds", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch feeds");
      return res.json();
    },
    enabled: true, // Always fetch to calculate grouped feeds count
  });

  // Get set of dealer IDs that already have feeds (excluding current feed if editing)
  const dealersWithFeeds = new Set(
    (allFeedsData?.feeds || [])
      .filter((feed: FeedConfig) => !feedId || feed.id !== feedId) // Exclude current feed when editing
      .map((feed: FeedConfig) => feed.dealerId)
  );

  // Fetch dealers with server-side search (only fetch when user types)
  const { data: dealersData } = useQuery<{ dealers: Dealer[]; total: number }>({
    queryKey: ["/api/dealers", "search", dealerSearch],
    queryFn: async () => {
      const params = new URLSearchParams({
        status: "active",
        limit: "50", // Limit to 50 results for performance
      });
      if (dealerSearch) {
        params.append("search", dealerSearch);
      }
      const res = await fetch(`/api/dealers?${params}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch dealers");
      return res.json();
    },
    enabled: dealerSearch.length > 0 || formData.dealerId !== "", // Only fetch when searching or when we have a selected dealer
  });

  // Fetch feed if editing
  const { data: feedData, isLoading: feedLoading } = useQuery<{ feed: FeedConfig }>({
    queryKey: ["/api/admin/feeds", feedId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/feeds/${feedId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch feed");
      return res.json();
    },
    enabled: !isNewFeed && !!feedId,
  });

  // Fetch attribute definitions for custom fields
  const { data: attributeDefinitionsData } = useQuery<{ attributeDefinitions: any[] }>({
    queryKey: ["/api/admin/attribute-definitions"],
  });

  // Calculate grouped feeds for current feed (returns array of feed IDs)
  const groupedFeedIds = (() => {
    if (!feedData?.feed || !allFeedsData?.feeds) return [feedId];
    
    const currentFeed = feedData.feed;
    
    // For manual_upload feeds, group by fileName
    if (currentFeed.feedType === 'manual_upload') {
      let currentFileName: string | undefined;
      if (typeof currentFeed.connectionConfig === 'string') {
        try {
          const parsed = JSON.parse(currentFeed.connectionConfig);
          currentFileName = parsed.fileName;
        } catch {
          return [feedId];
        }
      }
      
      if (!currentFileName) return [feedId];
      
      // Get all manual_upload feeds with same fileName (include paused for group count)
      return allFeedsData.feeds.filter(f => {
        if (f.feedType !== 'manual_upload') return false;
        
        let otherFileName: string | undefined;
        if (typeof f.connectionConfig === 'string') {
          try {
            const parsed = JSON.parse(f.connectionConfig);
            otherFileName = parsed.fileName;
          } catch {
            return false;
          }
        }
        
        return otherFileName === currentFileName;
      }).map(f => f.id);
    }
    
    // For other feed types, group by URL
    let feedUrl: string | undefined;
    if (typeof currentFeed.connectionConfig === 'string') {
      try {
        const parsed = JSON.parse(currentFeed.connectionConfig);
        feedUrl = parsed.url;
      } catch {
        feedUrl = currentFeed.connectionConfig;
      }
    }
    
    if (!feedUrl) return [feedId];
    
    // Get all feeds with same URL (include paused for group count)
    return allFeedsData.feeds.filter(f => {
      if (f.feedType !== currentFeed.feedType) return false;
      
      let otherUrl: string | undefined;
      if (typeof f.connectionConfig === 'string') {
        try {
          const parsed = JSON.parse(f.connectionConfig);
          otherUrl = parsed.url;
        } catch {
          otherUrl = f.connectionConfig;
        }
      }
      
      return otherUrl === feedUrl;
    }).map(f => f.id);
  })();
  
  const groupedFeedsCount = groupedFeedIds.length;

  // Fetch column mappings for location filter (only when editing)
  const { data: mappingsData } = useQuery<{ mappings: any[] }>({
    queryKey: ["/api/admin/feeds", feedId, "mappings"],
    queryFn: async () => {
      const res = await fetch(`/api/admin/feeds/${feedId}/mappings`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch column mappings");
      return res.json();
    },
    enabled: !isNewFeed && !!feedId,
  });

  // Filter out dealers that already have feeds (when creating new feed)
  const dealers = isNewFeed 
    ? (dealersData?.dealers || []).filter(dealer => !dealersWithFeeds.has(dealer.id))
    : (dealersData?.dealers || []);

  // Fetch selected dealer details if we have a dealerId but no name
  const { data: selectedDealerData } = useQuery<{ dealer: Dealer }>({
    queryKey: ["/api/dealers", formData.dealerId],
    queryFn: async () => {
      const res = await fetch(`/api/dealers/${formData.dealerId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch dealer");
      return res.json();
    },
    enabled: !!formData.dealerId && !selectedDealerName,
  });

  // Update selected dealer name when dealer data is loaded
  useEffect(() => {
    if (selectedDealerData?.dealer) {
      setSelectedDealerName(selectedDealerData.dealer.name);
    }
  }, [selectedDealerData]);

  // Store source feed ID for cloning mappings after save
  const [sourceFeedIdForClone, setSourceFeedIdForClone] = useState<string | null>(null);
  
  // Track if this is a cloned feed and store cloned mappings
  const [isClonedFeed, setIsClonedFeed] = useState(false);
  const [clonedMappings, setClonedMappings] = useState<any[]>([]);

  // Check for cloned feed data when creating new feed
  useEffect(() => {
    if (isNewFeed) {
      const clonedData = localStorage.getItem('cloneFeedConfig');
      console.log("[FeedEdit] Checking localStorage for clone data:", { hasData: !!clonedData });
      if (clonedData) {
        try {
          const parsed = JSON.parse(clonedData);
          console.log("[FeedEdit] Parsed clone data:", { sourceFeedId: parsed.sourceFeedId, mappingsCount: parsed.columnMappings?.length });
          
          // Mark this as a cloned feed
          setIsClonedFeed(true);
          
          // Store source feed ID for later use
          if (parsed.sourceFeedId) {
            console.log("[FeedEdit] Setting sourceFeedIdForClone:", parsed.sourceFeedId);
            setSourceFeedIdForClone(parsed.sourceFeedId);
          }
          
          // Store cloned column mappings for immediate display
          if (parsed.columnMappings) {
            setClonedMappings(parsed.columnMappings);
          }
          
          // Remove sourceFeedId and columnMappings before setting form data
          const { sourceFeedId, columnMappings, ...feedConfig } = parsed;
          setFormData(prev => ({
            ...prev,
            ...feedConfig,
          }));
          
          // Parse FTP config if feedType is ftp
          if (parsed.feedType === "ftp" && parsed.connectionConfig) {
            try {
              const ftpParsed = JSON.parse(parsed.connectionConfig);
              setFtpConfig({
                host: ftpParsed.host || "",
                username: ftpParsed.username || "",
                password: ftpParsed.password || "",
                folder: ftpParsed.folder || "",
                transferMode: ftpParsed.transferMode || "passive",
              });
            } catch (e) {
              console.error("Failed to parse FTP config:", e);
            }
          }
          
          // Clear the cloned data
          localStorage.removeItem('cloneFeedConfig');
          
          toast({
            title: "Feed Cloned",
            description: "Configuration and column mappings copied. Review and save to complete.",
          });
        } catch (e) {
          console.error("Failed to parse cloned feed data:", e);
          localStorage.removeItem('cloneFeedConfig');
        }
      }
    }
  }, [isNewFeed, toast]);

  // Populate form when editing existing feed
  useEffect(() => {
    if (feedData?.feed) {
      const feedStatus = feedData.feed.status as "active" | "paused" | "error";
      setFormData({
        dealerId: feedData.feed.dealerId,
        vertical: (feedData.feed as any).vertical || null,
        feedType: feedData.feed.feedType as "csv" | "xml" | "api" | "ftp",
        status: feedStatus,
        scheduleFrequency: feedData.feed.scheduleFrequency as any,
        connectionConfig: feedData.feed.connectionConfig || "",
        notes: feedData.feed.notes || "",
        locationFilterEnabled: (feedData.feed as any).locationFilterEnabled || false,
        locationFilterField: (feedData.feed as any).locationFilterField || "",
        locationFilterOperator: (feedData.feed as any).locationFilterOperator || "equals",
        locationFilterValue: (feedData.feed as any).locationFilterValue || "",
      });

      // Capture original status for group status change detection
      if (originalStatus === null) {
        setOriginalStatus(feedStatus);
      }

      // Set dealer name directly from API response if available
      if ((feedData.feed as any).dealerName) {
        setSelectedDealerName((feedData.feed as any).dealerName);
      }

      // Parse FTP config if feedType is ftp
      if (feedData.feed.feedType === "ftp" && feedData.feed.connectionConfig) {
        try {
          const parsed = JSON.parse(feedData.feed.connectionConfig);
          setFtpConfig({
            host: parsed.host || "",
            username: parsed.username || "",
            password: parsed.password || "",
            folder: parsed.folder || "",
            transferMode: parsed.transferMode || "passive",
          });
        } catch (e) {
          console.error("Failed to parse FTP config:", e);
        }
      }
    }
  }, [feedData]);

  // Update URL when active tab changes (so refresh remembers the tab)
  useEffect(() => {
    const currentUrl = new URL(window.location.href);
    currentUrl.searchParams.set("tab", activeTab);
    window.history.replaceState({}, "", currentUrl.toString());
  }, [activeTab]);

  // Update connectionConfig when FTP fields change
  useEffect(() => {
    if (formData.feedType === "ftp") {
      setFormData(prev => ({
        ...prev,
        connectionConfig: JSON.stringify(ftpConfig),
      }));
    }
  }, [ftpConfig, formData.feedType]);

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  const handleSave = async () => {
    // Validate required fields
    if (!formData.dealerId) {
      toast({
        title: "Validation Error",
        description: "Please select a dealer",
        variant: "destructive",
      });
      return;
    }

    // Skip connection config validation for manual upload (file is uploaded separately)
    if (formData.feedType !== "manual_upload") {
      if (!formData.connectionConfig || formData.connectionConfig.trim() === "") {
        toast({
          title: "Validation Error",
          description: "Please provide connection configuration",
          variant: "destructive",
        });
        return;
      }

      // Validate connectionConfig based on feed type
      if (formData.feedType === "csv" || formData.feedType === "xml") {
        // For CSV and XML, allow plain URL (no JSON required)
        const trimmedUrl = formData.connectionConfig.trim();
        if (!trimmedUrl.startsWith('http://') && !trimmedUrl.startsWith('https://')) {
          toast({
            title: "Validation Error",
            description: `${formData.feedType.toUpperCase()} URL must start with http:// or https://`,
            variant: "destructive",
          });
          return;
        }
      } else {
        // For FTP and API, validate JSON format
        try {
          const config = JSON.parse(formData.connectionConfig);
          
          // For FTP feeds, validate required FTP fields
          if (formData.feedType === "ftp") {
            if (!config.host || !config.username || !config.password || !config.folder) {
              toast({
                title: "Validation Error",
                description: "Please fill in all FTP connection fields (host, username, password, folder)",
                variant: "destructive",
              });
              return;
            }
          }
        } catch (e) {
          toast({
            title: "Validation Error",
            description: "Connection configuration must be valid JSON",
            variant: "destructive",
          });
          return;
        }
      }
    } else {
      // For manual upload, check if file was uploaded
      if (!uploadedFileName && !formData.connectionConfig) {
        toast({
          title: "Validation Error",
          description: "Please upload a CSV file",
          variant: "destructive",
        });
        return;
      }
    }

    try {
      if (isNewFeed) {
        // Create new feed
        const response = await apiRequest("POST", "/api/admin/feeds", formData);
        const data: any = await response.json();
        const newFeedId = data.feed?.id;
        
        console.log("[FeedEdit] New feed created:", { newFeedId, sourceFeedIdForClone, isClonedFeed });

        // If this is a cloned feed, copy column mappings from source
        if (sourceFeedIdForClone && newFeedId) {
          try {
            const cloneResponse = await apiRequest(
              "POST", 
              `/api/admin/feeds/${newFeedId}/clone-mappings/${sourceFeedIdForClone}`
            );
            const cloneData: any = await cloneResponse.json();
            
            toast({
              title: "Feed Created Successfully",
              description: `Feed created with ${cloneData.copiedCount || 0} column mappings copied.`,
            });
          } catch (cloneError: any) {
            console.error("Failed to clone mappings:", cloneError);
            toast({
              title: "Feed Created",
              description: "Feed configuration created, but failed to copy column mappings.",
              variant: "default",
            });
          }
        } else {
          toast({
            title: "Feed Created Successfully",
            description: formData.feedType === "manual_upload" 
              ? "Feed configuration created. Now click 'Analyze' to configure column mappings."
              : "Feed configuration created.",
          });
        }
        
        // Auto-refresh feeds list after 8 seconds to show the count
        setTimeout(() => {
          queryClient.invalidateQueries({ queryKey: ["/api/admin/feeds"] });
        }, 8000);
        
        // For new feeds, navigate to edit page so user can analyze/configure
        if (newFeedId) {
          router.push(`/admin/feeds/${newFeedId}`);
          return;
        }
      } else {
        // Update existing feed
        const response = await apiRequest("PATCH", `/api/admin/feeds/${feedId}`, formData);
        
        // Check if response is ok (2xx status)
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Failed to update feed");
        }

        toast({
          title: "Success",
          description: formData.feedType === "manual_upload" && uploadedFileName
            ? "Feed updated. Now click 'Analyze' to configure column mappings."
            : "Feed configuration updated successfully",
        });
      }

      // Invalidate queries immediately
      queryClient.invalidateQueries({ queryKey: ["/api/admin/feeds"] });
      
      // For existing manual_upload feeds, ALWAYS stay on page so user can analyze/configure
      if (!isNewFeed && formData.feedType === "manual_upload") {
        // Don't navigate away - stay on page for manual upload feeds
        queryClient.invalidateQueries({ queryKey: [`/api/admin/feeds/${feedId}`] });
        return;
      }
      
      // Otherwise, navigate back to admin Feeds tab
      router.push("/admin?tab=data&subpage=configurations");
    } catch (error: any) {
      // Handle validation errors from backend (e.g., missing required fields)
      const errorMessage = error.message || "Failed to save feed configuration";
      const errorDetails = error.missingFields 
        ? `Missing required field mappings: ${error.missingFields.join(', ')}`
        : null;
      
      toast({
        title: "Error",
        description: errorDetails || errorMessage,
        variant: "destructive",
      });
    }
  };

  // Fetch available values for location filter field
  const fetchAvailableValues = async (columnName?: string) => {
    const fieldToFetch = columnName || formData.locationFilterField;
    
    // For unsaved cloned feeds, use the source feed ID
    const feedIdToUse = feedId || sourceFeedIdForClone;
    
    if (!feedIdToUse || !fieldToFetch) {
      toast({
        title: "Error",
        description: "Please select a field first",
        variant: "destructive",
      });
      return;
    }

    setLoadingValues(true);
    try {
      const response = await fetch(
        `/api/admin/feeds/${feedIdToUse}/column-values/${encodeURIComponent(fieldToFetch)}`,
        { credentials: "include" }
      );
      
      if (!response.ok) {
        throw new Error("Failed to fetch column values");
      }
      
      const data = await response.json();
      setAvailableValues(data.uniqueValues || []);
      setShowAvailableValues(true);
      
      toast({
        title: "Values Loaded",
        description: `Found ${data.uniqueCount} unique values in ${data.totalRecords} records`,
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to fetch available values",
        variant: "destructive",
      });
    } finally {
      setLoadingValues(false);
    }
  };

  if (feedLoading) {
    return (
      <div className="min-h-screen bg-white dark:bg-background flex items-center justify-center">
        <div>Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="max-w-7xl mx-auto py-3 md:py-4 px-2 md:px-8">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 md:gap-4 min-w-0 flex-1 overflow-hidden">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => router.push("/admin?tab=data&subpage=configurations")}
                data-testid="button-back"
                className="flex-shrink-0 h-8 w-8 md:h-10 md:w-10"
              >
                <ArrowLeft className="w-4 h-4 md:w-5 md:h-5" />
              </Button>
              <div className="min-w-0 flex-1 overflow-hidden">
                <h1 className="text-sm sm:text-lg md:text-2xl font-bold truncate" data-testid="page-title">
                  {isNewFeed ? "Create Feed Configuration" : "Edit Feed Configuration"}
                </h1>
                <p className="text-xs md:text-sm text-muted-foreground truncate hidden sm:block">
                  {isNewFeed ? "Set up a new inventory data feed" : selectedDealerName ? `Dealer: ${selectedDealerName}` : "Loading..."}
                </p>
              </div>
            </div>
            <div className="flex gap-1 md:gap-2 flex-shrink-0">
              {!isNewFeed && (
                <Button
                  onClick={async () => {
                    const isGroup = groupedFeedsCount > 1;
                    console.log("Run Import clicked for feed:", feedId, "isGroup:", isGroup, "groupedFeedIds:", groupedFeedIds);
                    setIsImporting(true);
                    try {
                      if (isGroup) {
                        // Use group import API
                        const response = await apiRequest("POST", `/api/admin/feeds/group-import`, { feedIds: groupedFeedIds });
                        const data = await response.json();
                        console.log("Group Import response:", data);
                        
                        toast({
                          title: "Group Import Started",
                          description: `Queued ${data.queuedCount} imports for the group.${data.skippedCount > 0 ? ` ${data.skippedCount} inactive feeds skipped.` : ''} Switch to Import History tab to see the status.`,
                        });
                      } else {
                        // Single feed import
                        const response = await apiRequest("POST", `/api/admin/feeds/${feedId}/import`, {});
                        console.log("Import response:", response);
                        
                        toast({
                          title: "Import Started",
                          description: `Feed import has been triggered. Switch to Import History tab to see the status.`,
                        });
                      }
                      // Switch to history tab after a moment
                      setTimeout(() => setActiveTab("history"), 500);
                      // Refresh feed data, feeds list, AND import-jobs
                      queryClient.invalidateQueries({ queryKey: ["/api/admin/feeds", feedId] });
                      queryClient.invalidateQueries({ queryKey: ["/api/admin/feeds"] });
                      queryClient.invalidateQueries({ queryKey: ["/api/admin/feeds", feedId, "import-jobs"] });
                    } catch (error: any) {
                      console.error("Import error:", error);
                      toast({
                        title: "Error",
                        description: error.message || "Failed to trigger import",
                        variant: "destructive",
                      });
                    } finally {
                      setIsImporting(false);
                    }
                  }}
                  variant="outline"
                  size="sm"
                  disabled={isImporting}
                  title={
                    groupedFeedsCount > 1
                      ? `This will import ${groupedFeedsCount} feeds that share the same data source (URL). All ${groupedFeedsCount} feeds will be updated together to ensure data consistency.`
                      : "Run import for this feed"
                  }
                  data-testid="button-run-import"
                  className="hidden sm:inline-flex"
                >
                  {isImporting ? (
                    <>
                      <div className="w-4 h-4 mr-2 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      <span className="hidden md:inline">Starting Import...</span>
                      <span className="md:hidden">Starting...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 mr-2" />
                      <span className="hidden lg:inline">{groupedFeedsCount > 1 ? `Run Group Import (${groupedFeedsCount} feeds)` : "Run Import Now"}</span>
                      <span className="lg:hidden">{groupedFeedsCount > 1 ? "Group Import" : "Run Import"}</span>
                    </>
                  )}
                </Button>
              )}
              <Button onClick={handleSave} data-testid="button-save" size="sm">
                <Save className="w-4 h-4 mr-2" />
                <span className="hidden md:inline">Save Changes</span>
                <span className="md:hidden">Save</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto py-8 px-4 md:px-8">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <ScrollArea className="w-full mb-8">
            <TabsList className="inline-flex w-auto md:grid md:w-full md:grid-cols-4">
              <TabsTrigger value="configuration" data-testid="tab-configuration" className="whitespace-nowrap flex-shrink-0">
                Configuration
              </TabsTrigger>
              {(!isNewFeed || isClonedFeed) && (
                <>
                  <TabsTrigger value="mappings" data-testid="tab-mappings" className="whitespace-nowrap flex-shrink-0">
                    Column Mappings
                  </TabsTrigger>
                  {!isNewFeed && (
                    <>
                      <TabsTrigger value="history" data-testid="tab-history" className="whitespace-nowrap flex-shrink-0">
                        Import History
                      </TabsTrigger>
                      <TabsTrigger value="vehicles" data-testid="tab-vehicles" className="whitespace-nowrap flex-shrink-0">
                        Vehicles
                      </TabsTrigger>
                    </>
                  )}
                </>
              )}
            </TabsList>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>

          {/* Configuration Tab */}
          <TabsContent value="configuration">
            <Card>
              <CardHeader>
                <CardTitle>Feed Configuration</CardTitle>
                <CardDescription>
                  Configure the connection and schedule for this inventory feed
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Dealer Selection */}
                <div className="space-y-2">
                  <Label htmlFor="dealerId">Dealer *</Label>
                  <Combobox
                    options={dealers.map((dealer) => ({
                      value: dealer.id,
                      label: dealer.name,
                    }))}
                    value={formData.dealerId}
                    onValueChange={(value) => {
                      const dealer = dealers.find(d => d.id === value);
                      setFormData({ ...formData, dealerId: value });
                      if (dealer) {
                        setSelectedDealerName(dealer.name);
                      }
                    }}
                    onSearchChange={setDealerSearch}
                    placeholder={selectedDealerName || "Select a dealer..."}
                    searchPlaceholder="Type to search dealers..."
                    emptyText={dealerSearch ? "No matching dealers found." : "Type to search for dealers..."}
                  />
                  <p className="text-xs text-muted-foreground">
                    {dealersData && dealerSearch ? `Showing ${dealers.length} of ${dealersData.total} matching dealers` : "Start typing to search for dealers"}
                  </p>
                </div>

                {/* Vertical (Vehicle Type) */}
                <div className="space-y-2">
                  <Label htmlFor="vertical">Vehicle Vertical</Label>
                  <Select
                    value={formData.vertical || "mixed"}
                    onValueChange={(value: any) => setFormData({ ...formData, vertical: value === "mixed" ? null : value })}
                  >
                    <SelectTrigger id="vertical" data-testid="select-vertical">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mixed">Mixed / Auto-Detect</SelectItem>
                      <SelectItem value="rv">RV</SelectItem>
                      <SelectItem value="boat">Boat (includes PWC)</SelectItem>
                      <SelectItem value="cycle">Cycle (Motorcycles)</SelectItem>
                      <SelectItem value="atv">ATV</SelectItem>
                      <SelectItem value="auto">Auto</SelectItem>
                      <SelectItem value="snowmobile">Snowmobile</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Select "Mixed" for feeds containing multiple vehicle types. Map a source column to "vertical" in Column Mappings to auto-detect per row.
                  </p>
                </div>

                {/* Feed Type */}
                <div className="space-y-2">
                  <Label htmlFor="feedType">Feed Type *</Label>
                  <Select
                    value={formData.feedType}
                    onValueChange={(value: any) => setFormData({ ...formData, feedType: value })}
                  >
                    <SelectTrigger id="feedType" data-testid="select-feed-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="csv">CSV</SelectItem>
                      <SelectItem value="xml">XML</SelectItem>
                      <SelectItem value="api">API</SelectItem>
                      <SelectItem value="ftp">FTP</SelectItem>
                      <SelectItem value="manual_upload">Manual Upload</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Status */}
                <div className="space-y-2">
                  <Label htmlFor="status">Status *</Label>
                  {(() => {
                    // Calculate mapping percentage for validation
                    const feedMappings = mappingsData?.mappings || [];
                    const totalColumns = feedMappings.length;
                    const mappedOrIgnoredCount = feedMappings.filter((m: any) => 
                      m.targetField && m.targetField.trim() !== ""
                    ).length;
                    const mappingPercentage = totalColumns > 0 ? Math.round((mappedOrIgnoredCount / totalColumns) * 100) : 0;
                    const canActivate = mappingPercentage === 100 || totalColumns === 0;
                    const unmappedCount = totalColumns - mappedOrIgnoredCount;
                    
                    return (
                      <>
                        <Select
                          value={formData.status}
                          onValueChange={(value: any) => {
                            if (value === "active" && !canActivate && totalColumns > 0) {
                              toast({
                                title: "Cannot Activate Feed",
                                description: `${unmappedCount} column(s) are not mapped or ignored. Go to Column Mappings tab to complete the configuration (${mappingPercentage}% complete).`,
                                variant: "destructive",
                              });
                              return;
                            }
                            // If this is a grouped feed and status is changing, show confirmation dialog
                            if (!isNewFeed && groupedFeedsCount > 1 && value !== originalStatus) {
                              setPendingStatusChange(value);
                              setShowGroupStatusDialog(true);
                            } else {
                              setFormData({ ...formData, status: value });
                            }
                          }}
                        >
                          <SelectTrigger id="status" data-testid="select-status">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="paused">Paused</SelectItem>
                            <SelectItem value="error">Error</SelectItem>
                          </SelectContent>
                        </Select>
                        {!canActivate && totalColumns > 0 && (
                          <p className="text-xs text-amber-600 dark:text-amber-400">
                            <AlertCircle className="w-3 h-3 inline mr-1" />
                            {unmappedCount} column(s) need mapping before activation ({mappingPercentage}% complete)
                          </p>
                        )}
                      </>
                    );
                  })()}
                </div>

                {/* Schedule Frequency - Hidden for manual upload */}
                {formData.feedType !== "manual_upload" && (
                  <div className="space-y-2">
                    <Label htmlFor="scheduleFrequency">Schedule Frequency *</Label>
                    <Select
                      value={formData.scheduleFrequency}
                      onValueChange={(value: any) => setFormData({ ...formData, scheduleFrequency: value })}
                    >
                      <SelectTrigger id="scheduleFrequency" data-testid="select-schedule">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="manual">Manual</SelectItem>
                        <SelectItem value="hourly">Hourly</SelectItem>
                        <SelectItem value="every_6_hours">Every 6 Hours</SelectItem>
                        <SelectItem value="daily">Daily</SelectItem>
                        <SelectItem value="weekly">Weekly</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Location Filter Section */}
                {(!isNewFeed || isClonedFeed) && (
                  <Card className="border-2 border-dashed">
                    <CardHeader className="pb-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle className="text-base">Location Filter</CardTitle>
                          <CardDescription className="text-xs">
                            For feeds with multiple dealer locations in one file, filter to import only records for this location
                          </CardDescription>
                        </div>
                        <Switch
                          checked={formData.locationFilterEnabled}
                          onCheckedChange={(checked) => setFormData({ ...formData, locationFilterEnabled: checked })}
                          data-testid="switch-location-filter"
                        />
                      </div>
                    </CardHeader>
                    {formData.locationFilterEnabled && (
                      <CardContent className="space-y-4 pt-0">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <Label htmlFor="locationFilterField">Filter On (Source Field)</Label>
                            {(feedId || isClonedFeed) && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  if (formData.locationFilterField) {
                                    fetchAvailableValues();
                                  } else {
                                    setShowAvailableValues(true);
                                  }
                                }}
                                disabled={loadingValues}
                                data-testid="button-show-available-values"
                              >
                                {loadingValues ? "Loading..." : "Show Available Values"}
                              </Button>
                            )}
                          </div>
                          <Select
                            value={formData.locationFilterField}
                            onValueChange={(value) => setFormData({ ...formData, locationFilterField: value })}
                            disabled={!feedId && !isClonedFeed}
                          >
                            <SelectTrigger id="locationFilterField" data-testid="select-location-field">
                              <SelectValue placeholder={
                                !feedId && !isClonedFeed 
                                  ? "Save feed first to see available columns..." 
                                  : "Select a source column..."
                              } />
                            </SelectTrigger>
                            <SelectContent>
                              {(isClonedFeed ? clonedMappings : mappingsData?.mappings || []).map((mapping) => (
                                <SelectItem key={mapping.sourceColumn} value={mapping.sourceColumn}>
                                  {mapping.sourceColumn}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          {!feedId && !isClonedFeed && (
                            <p className="text-xs text-muted-foreground">
                              💡 Save the feed first, then column mappings will be available to use as filter fields
                            </p>
                          )}
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="locationFilterOperator">Criteria</Label>
                          <Select
                            value={formData.locationFilterOperator}
                            onValueChange={(value: any) => setFormData({ ...formData, locationFilterOperator: value })}
                          >
                            <SelectTrigger id="locationFilterOperator" data-testid="select-location-operator">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="equals">Is equal to</SelectItem>
                              <SelectItem value="contains">Contains</SelectItem>
                              <SelectItem value="starts_with">Starts with</SelectItem>
                              <SelectItem value="ends_with">Ends with</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="locationFilterValue">Filter Value</Label>
                          <Input
                            id="locationFilterValue"
                            value={formData.locationFilterValue}
                            onChange={(e) => setFormData({ ...formData, locationFilterValue: e.target.value })}
                            placeholder="e.g., Oklahoma City"
                            data-testid="input-location-value"
                          />
                          <p className="text-xs text-muted-foreground">
                            Enter the value to match in the selected source field (case-insensitive)
                          </p>
                        </div>
                      </CardContent>
                    )}
                  </Card>
                )}

                {/* Manual Upload File Field */}
                {formData.feedType === "manual_upload" ? (
                  <div className="space-y-2">
                    <Label htmlFor="csvFile">Upload CSV File *</Label>
                    <Input
                      id="csvFile"
                      type="file"
                      accept=".csv,.txt"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setUploadedFile(file);
                          
                          // Upload the file to the server
                          const formData = new FormData();
                          formData.append("file", file);
                          
                          try {
                            const response = await fetch("/api/admin/feeds/upload-csv", {
                              method: "POST",
                              body: formData,
                              credentials: "include",
                            });
                            
                            if (!response.ok) {
                              throw new Error("Failed to upload file");
                            }
                            
                            const data = await response.json();
                            setUploadedFileName(data.fileName);
                            fileJustUploadedRef.current = true; // Mark that file was just uploaded
                            
                            // Set the file path as the connectionConfig (store the full path, not just filename)
                            setFormData(prev => ({
                              ...prev,
                              connectionConfig: JSON.stringify({ 
                                filePath: data.filePath,
                                fileName: data.fileName, 
                                originalName: data.originalName 
                              }),
                            }));
                            
                            toast({
                              title: "File Uploaded",
                              description: `${file.name} uploaded successfully`,
                            });
                          } catch (error) {
                            console.error("Upload error:", error);
                            toast({
                              title: "Upload Failed",
                              description: "Failed to upload CSV file",
                              variant: "destructive",
                            });
                          }
                        }
                      }}
                      data-testid="input-csv-file"
                    />
                    {uploadedFileName && (
                      <p className="text-xs text-green-600 dark:text-green-400">
                        ✓ Uploaded: {uploadedFileName}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Upload a CSV file directly. This file will be processed when you manually trigger an import.
                    </p>
                  </div>
                ) : formData.feedType === "ftp" ? (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="ftpHost">FTP Host *</Label>
                      <Input
                        id="ftpHost"
                        value={ftpConfig.host}
                        onChange={(e) => setFtpConfig({ ...ftpConfig, host: e.target.value })}
                        placeholder="e.g., dealer-ftp.searchshop.com"
                        data-testid="input-ftp-host"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="ftpUsername">FTP Username *</Label>
                      <Input
                        id="ftpUsername"
                        value={ftpConfig.username}
                        onChange={(e) => setFtpConfig({ ...ftpConfig, username: e.target.value })}
                        placeholder="e.g., dealerspike"
                        data-testid="input-ftp-username"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="ftpPassword">FTP Password *</Label>
                      <Input
                        id="ftpPassword"
                        type="password"
                        value={ftpConfig.password}
                        onChange={(e) => setFtpConfig({ ...ftpConfig, password: e.target.value })}
                        placeholder="Enter FTP password"
                        data-testid="input-ftp-password"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="ftpFolder">FTP Folder *</Label>
                      <Input
                        id="ftpFolder"
                        value={ftpConfig.folder}
                        onChange={(e) => setFtpConfig({ ...ftpConfig, folder: e.target.value })}
                        placeholder="e.g., /feeds"
                        data-testid="input-ftp-folder"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="ftpTransferMode">Transfer Mode *</Label>
                      <Select
                        value={ftpConfig.transferMode}
                        onValueChange={(value) => setFtpConfig({ ...ftpConfig, transferMode: value })}
                      >
                        <SelectTrigger id="ftpTransferMode" data-testid="select-ftp-mode">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="passive">Passive</SelectItem>
                          <SelectItem value="active">Active</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </>
                ) : formData.feedType === "csv" || formData.feedType === "xml" ? (
                  /* Simple URL field for CSV and XML */
                  <div className="space-y-2">
                    <Label htmlFor="feedUrl">{formData.feedType.toUpperCase()} Feed URL *</Label>
                    <Input
                      id="feedUrl"
                      value={formData.connectionConfig}
                      onChange={(e) => setFormData({ ...formData, connectionConfig: e.target.value })}
                      placeholder={
                        formData.feedType === "csv" 
                          ? "https://www.rvonedata.com/feed/export/data?accountId=36&token=YOUR_TOKEN&version=2&format=csv"
                          : "https://www.example.com/inventory.xml"
                      }
                      data-testid="input-feed-url"
                    />
                    <p className="text-xs text-muted-foreground">
                      Enter the direct URL to your {formData.feedType.toUpperCase()} feed. This can be a static file or an API endpoint that returns {formData.feedType.toUpperCase()} data.
                    </p>
                  </div>
                ) : (
                  /* JSON Config for API */
                  <div className="space-y-2">
                    <Label htmlFor="connectionConfig">API Configuration (JSON) *</Label>
                    <Textarea
                      id="connectionConfig"
                      value={formData.connectionConfig}
                      onChange={(e) => setFormData({ ...formData, connectionConfig: e.target.value })}
                      placeholder={`{
  "url": "https://api.example.com/inventory",
  "method": "GET",
  "username": "your_username",
  "password": "your_api_key"
}`}
                      className="font-mono text-sm"
                      rows={8}
                      data-testid="textarea-connection-config"
                    />
                    <p className="text-xs text-muted-foreground">
                      <strong>API Feed:</strong> Enter configuration in JSON format (not PHP or other code).
                      <br />
                      <span className="font-mono bg-muted px-1 rounded">
                        {`{"url": "...", "method": "GET", "username": "...", "password": "..."}`}
                      </span>
                    </p>
                  </div>
                )}

                {/* Notes Field */}
                <div className="space-y-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Add any notes or documentation about this feed configuration..."
                    rows={4}
                    data-testid="textarea-notes"
                  />
                  <p className="text-xs text-muted-foreground">
                    Optional notes for internal documentation
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Column Mappings Tab */}
          {(!isNewFeed || isClonedFeed) && (
            <TabsContent value="mappings">
              <ColumnMappingsTab 
                feedId={feedId as string} 
                clonedMappings={isClonedFeed ? clonedMappings : undefined}
                isClonedFeed={isClonedFeed}
              />
            </TabsContent>
          )}

          {/* Import History Tab */}
          {!isNewFeed && (
            <TabsContent value="history">
              <ImportHistoryTab feedId={feedId as string} />
            </TabsContent>
          )}
          
          {!isNewFeed && (
            <TabsContent value="vehicles">
              <VehiclesTab 
                feedId={feedId as string}
                dealerId={formData.dealerId}
                locationFilterEnabled={formData.locationFilterEnabled}
                locationFilterField={formData.locationFilterField}
                locationFilterOperator={formData.locationFilterOperator}
                locationFilterValue={formData.locationFilterValue}
              />
            </TabsContent>
          )}
        </Tabs>
      </div>

      {/* Available Values Dialog */}
      <Dialog open={showAvailableValues} onOpenChange={setShowAvailableValues}>
        <DialogContent className="h-full max-h-full w-full max-w-full rounded-none p-6 sm:h-auto sm:max-h-[80vh] sm:max-w-2xl sm:rounded-lg overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>Available Values</DialogTitle>
            <DialogDescription>
              {availableValues.length > 0 
                ? "Click on a value to use it as your filter value. Values are sorted alphabetically."
                : "Select a column to see what values are available in the feed."}
            </DialogDescription>
          </DialogHeader>
          
          {availableValues.length === 0 ? (
            <div className="space-y-4 p-4">
              <div className="space-y-2">
                <Label>Select Column</Label>
                <Select onValueChange={(value) => fetchAvailableValues(value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a column to analyze..." />
                  </SelectTrigger>
                  <SelectContent>
                    {(isClonedFeed ? clonedMappings : mappingsData?.mappings || []).map((mapping) => (
                      <SelectItem key={mapping.sourceColumn} value={mapping.sourceColumn}>
                        {mapping.sourceColumn}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {loadingValues && (
                <div className="text-center py-8 text-muted-foreground">
                  Loading values...
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Value</TableHead>
                    <TableHead className="text-right">Count</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {availableValues.map((item, index) => (
                    <TableRow key={index}>
                      <TableCell className="font-mono text-sm">{item.value}</TableCell>
                      <TableCell className="text-right text-muted-foreground">{item.count}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setFormData({ ...formData, locationFilterValue: item.value });
                            setShowAvailableValues(false);
                            toast({
                              title: "Filter Value Set",
                              description: `Set filter value to: ${item.value}`,
                            });
                          }}
                          data-testid={`button-use-value-${index}`}
                        >
                          Use This
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowAvailableValues(false);
              setAvailableValues([]);
            }}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Group Status Update Dialog */}
      <AlertDialog open={showGroupStatusDialog} onOpenChange={setShowGroupStatusDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Update Status for All Locations?</AlertDialogTitle>
            <AlertDialogDescription>
              This feed is part of a group with {groupedFeedsCount} locations sharing the same source.
              Would you like to update the status to "{pendingStatusChange}" for all {groupedFeedsCount} locations in this group?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel onClick={() => {
              setPendingStatusChange(null);
              setShowGroupStatusDialog(false);
            }}>
              Cancel
            </AlertDialogCancel>
            <Button
              variant="outline"
              onClick={() => {
                // Update only this feed
                if (pendingStatusChange) {
                  setFormData({ ...formData, status: pendingStatusChange as any });
                  setOriginalStatus(pendingStatusChange);
                }
                setPendingStatusChange(null);
                setShowGroupStatusDialog(false);
              }}
            >
              This Location Only
            </Button>
            <AlertDialogAction
              onClick={async () => {
                if (!pendingStatusChange) return;
                
                try {
                  // Call API to update all feeds in group
                  const response = await apiRequest("POST", "/api/admin/feeds/group-status", {
                    feedIds: groupedFeedIds,
                    status: pendingStatusChange,
                  });
                  
                  if (!response.ok) {
                    throw new Error("Failed to update group status");
                  }
                  
                  const data = await response.json();
                  
                  // Update local form state
                  setFormData({ ...formData, status: pendingStatusChange as any });
                  setOriginalStatus(pendingStatusChange);
                  
                  // Invalidate feeds query to refresh data
                  queryClient.invalidateQueries({ queryKey: ["/api/admin/feeds"] });
                  
                  toast({
                    title: "Group Status Updated",
                    description: `Updated status to "${pendingStatusChange}" for ${data.updatedCount} locations.`,
                  });
                } catch (error: any) {
                  toast({
                    title: "Error",
                    description: error.message || "Failed to update group status",
                    variant: "destructive",
                  });
                }
                
                setPendingStatusChange(null);
                setShowGroupStatusDialog(false);
              }}
            >
              All {groupedFeedsCount} Locations
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// Column Mappings Tab Component
function ColumnMappingsTab({ 
  feedId, 
  clonedMappings, 
  isClonedFeed 
}: { 
  feedId?: string; 
  clonedMappings?: any[]; 
  isClonedFeed?: boolean;
}) {
  const { toast } = useToast();
  const router = useRouter();
  const [mappings, setMappings] = useState<any[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);
  const [openPopovers, setOpenPopovers] = useState<Record<number, boolean>>({});
  const [expandedSamples, setExpandedSamples] = useState<Record<number, boolean>>({});
  const [expandedSamplesDialog, setExpandedSamplesDialog] = useState<{ open: boolean; columnName: string; samples: string[] }>({ 
    open: false, 
    columnName: "", 
    samples: [] 
  });
  const [showCreateCustomFieldDialog, setShowCreateCustomFieldDialog] = useState(false);
  
  // Bulk selection state
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [newCustomFieldName, setNewCustomFieldName] = useState("");
  const [newCustomFieldLabel, setNewCustomFieldLabel] = useState("");
  const [newCustomFieldDataType, setNewCustomFieldDataType] = useState("text");
  const [dropdownRefreshKey, setDropdownRefreshKey] = useState(0);
  const [creatingFieldForRowIndex, setCreatingFieldForRowIndex] = useState<number | null>(null);
  
  // Debounce timer for auto-saving mapping confirmations (prevents rate limiting)
  const saveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const pendingSaveRef = useRef<boolean>(false);
  
  // Hide ignored mappings toggle with localStorage persistence
  const [hideIgnored, setHideIgnored] = useState(() => {
    const stored = localStorage.getItem('feed-mappings-hide-ignored');
    return stored ? JSON.parse(stored) : false;
  });
  

  // Persist hide ignored preference
  useEffect(() => {
    localStorage.setItem('feed-mappings-hide-ignored', JSON.stringify(hideIgnored));
  }, [hideIgnored]);

  // Fetch feed config to get dealer ID (skip for new feeds)
  const isNewFeedInMappings = feedId === "new";
  const { data: feedData } = useQuery<{ feed: any }>({
    queryKey: ["/api/admin/feeds", feedId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/feeds/${feedId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch feed");
      return res.json();
    },
    enabled: !!feedId && !isNewFeedInMappings,
  });

  // Fetch a sample vehicle from this dealer to link back to
  const { data: sampleVehicleData } = useQuery<{ vehicles: any[] }>({
    queryKey: ["/api/vehicles", "dealer", feedData?.feed?.dealerId],
    queryFn: async () => {
      const res = await fetch(`/api/vehicles?dealerId=${feedData?.feed?.dealerId}&limit=1`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch sample vehicle");
      return res.json();
    },
    enabled: !!feedData?.feed?.dealerId,
  });

  const sampleVehicle = sampleVehicleData?.vehicles?.[0];

  // Fetch existing column mappings (only for existing feeds, not new or cloned)
  const { data: mappingsData, isLoading: mappingsLoading } = useQuery<{ mappings: any[] }>({
    queryKey: ["/api/admin/feeds", feedId, "mappings"],
    queryFn: async () => {
      const res = await fetch(`/api/admin/feeds/${feedId}/mappings`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch column mappings");
      return res.json();
    },
    enabled: !!feedId && !isNewFeedInMappings && !isClonedFeed, // Only fetch for existing feeds, not new or cloned ones
  });

  // Fetch attribute definitions for custom fields
  const { data: attributeDefinitionsData } = useQuery<{ attributes: any[] }>({
    queryKey: ["/api/admin/attribute-definitions"],
    queryFn: async () => {
      const res = await fetch("/api/admin/attribute-definitions", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch attribute definitions");
      return res.json();
    },
  });

  // Note: All fields are treated as core fields for simplicity
  // To add new fields: add them to the targetFields list below and to shared/schema.ts vehicles table

  // Load cloned mappings on mount for cloned feeds
  useEffect(() => {
    if (isClonedFeed && clonedMappings && clonedMappings.length > 0) {
      setMappings(clonedMappings);
      setHasAnalyzed(true);
    }
  }, [isClonedFeed, clonedMappings]);

  // Helper: Check if a column has no sample data (empty array, all empty/null values)
  const hasNoSampleData = (sampleValues: any[] | null | undefined): boolean => {
    if (!sampleValues || sampleValues.length === 0) return true;
    // Also check if ALL sample values are empty/null/whitespace
    return sampleValues.every(v => v === null || v === undefined || (typeof v === 'string' && v.trim() === ''));
  };

  // Update mappings when data is loaded
  useEffect(() => {
    if (mappingsData?.mappings && mappingsData.mappings.length > 0) {
      // Deduplicate by sourceColumn (keep most recent by id)
      const uniqueMap = new Map();
      mappingsData.mappings.forEach(m => {
        const noSampleData = hasNoSampleData(m.sampleValues);
        uniqueMap.set(m.sourceColumn, {
          id: m.id, // IMPORTANT: Preserve the unique ID from database
          sourceColumn: m.sourceColumn,
          // Auto-ignore columns with no sample data
          targetField: noSampleData ? "__IGNORE__" : m.targetField,
          transformationType: m.transformationType,
          sampleValues: m.sampleValues || [], // CRITICAL: Preserve sample data from database
          confidence: 'existing' as const,
          isRequired: m.targetField ? ['year', 'make', 'model'].includes(m.targetField) : false,
          isAutoSuggested: noSampleData ? false : (m.isAutoSuggested ?? false), // Auto-ignored columns are "confirmed"
          isEmptyColumn: noSampleData, // NEW: Track if this column has no data (cannot be unignored)
        });
      });
      
      const sortedMappings = Array.from(uniqueMap.values())
        .sort((a, b) => a.sourceColumn.localeCompare(b.sourceColumn)); // Sort alphabetically
      
      setMappings(sortedMappings);
      setHasAnalyzed(true);
    }
  }, [mappingsData]);

  // Create custom field mutation
  const createCustomFieldMutation = useMutation({
    mutationFn: async (data: { name: string; label: string; dataType: string }) => {
      const res = await apiRequest("POST", "/api/admin/attribute-definitions", data);
      return await res.json();
    },
    onSuccess: async (data: any) => {
      const newFieldName = data.attribute?.name;
      const newFieldValue = `ext:${newFieldName}`;
      
      console.log('Custom field created:', { 
        newFieldName, 
        newFieldValue, 
        creatingFieldForRowIndex,
        data 
      });
      
      // Auto-populate the field in the row that triggered creation FIRST
      if (creatingFieldForRowIndex !== null && newFieldValue) {
        console.log('Auto-populating field at row', creatingFieldForRowIndex, 'with value', newFieldValue);
        updateMapping(creatingFieldForRowIndex, "targetField", newFieldValue);
      }
      
      // Invalidate cache
      queryClient.invalidateQueries({ queryKey: ["/api/admin/attribute-definitions"] });
      
      // Force immediate network refetch (bypassing cache)
      await queryClient.fetchQuery({
        queryKey: ["/api/admin/attribute-definitions"],
        queryFn: async () => {
          const res = await fetch("/api/admin/attribute-definitions", { credentials: "include" });
          if (!res.ok) throw new Error("Failed to fetch attribute definitions");
          return res.json();
        },
        staleTime: 0, // Force fresh data
      });
      
      // Close all open popovers to force them to re-render with new data
      setOpenPopovers({});
      
      // Increment refresh key to force dropdown remount
      setDropdownRefreshKey(prev => prev + 1);
      
      toast({
        title: "Custom Field Created",
        description: `"${data.attribute?.label || 'Field'}" has been created and automatically assigned to the mapping.`,
      });
      setShowCreateCustomFieldDialog(false);
      setNewCustomFieldName("");
      setNewCustomFieldLabel("");
      setNewCustomFieldDataType("text");
      setCreatingFieldForRowIndex(null);
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to Create Custom Field",
        description: error.message || "Failed to create custom field",
      });
    },
  });

  // Analyze CSV and get suggestions
  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    try {
      const res = await fetch(`/api/admin/feeds/${feedId}/analyze-csv`, {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to analyze CSV");
      }

      const data = await res.json();
      // Mark mappings as auto-suggested ONLY if they're not from the dictionary
      // Dictionary mappings were already auto-saved on the backend with isAutoSuggested: false
      const analyzedMappings = data.suggestions.suggestions
        .map((m: any) => ({
          ...m,
          sampleValues: m.sampleValues || [], // Preserve sample values from analysis
          // Dictionary mappings (source === 'dictionary') are already finalized, others are suggestions
          isAutoSuggested: m.source !== 'dictionary',
        }))
        .sort((a: any, b: any) => a.sourceColumn.localeCompare(b.sourceColumn)); // Sort alphabetically
      
      setMappings(analyzedMappings);
      setHasAnalyzed(true);
      
      // Automatically save ALL analyzed mappings to the database (including unmapped columns)
      // This allows admins to see all source columns and decide what to do with each one
      await apiRequest("POST", `/api/admin/feeds/${feedId}/mappings/bulk`, { mappings: analyzedMappings });
      await queryClient.invalidateQueries({ queryKey: [`/api/admin/feeds/${feedId}/mappings`] });
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/feeds"] }); // Refresh feeds list to update data quality warnings
      
      toast({
        title: "CSV analyzed and saved",
        description: `Found ${data.suggestions.totalColumns} columns and saved all mappings. Review and adjust as needed.`,
      });
    } catch (error) {
      toast({
        title: "Analysis failed",
        description: error instanceof Error ? error.message : "Failed to analyze CSV",
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Save all mappings
  const handleSaveMappings = async () => {
    setIsSaving(true);
    try {
      // Deduplicate mappings by sourceColumn (keep the last occurrence)
      const uniqueMappings = Array.from(
        mappings.reduce((map, mapping) => {
          map.set(mapping.sourceColumn, mapping);
          return map;
        }, new Map<string, any>()).values()
      );
      
      // VALIDATION: Check for duplicate target fields
      const targetFieldCounts = new Map<string, string[]>();
      
      uniqueMappings.forEach((mapping: any) => {
        // Only check actual target fields (exclude null, empty, and __IGNORE__)
        if (mapping.targetField && mapping.targetField !== "__IGNORE__") {
          const sources = targetFieldCounts.get(mapping.targetField) || [];
          sources.push(mapping.sourceColumn);
          targetFieldCounts.set(mapping.targetField, sources);
        }
      });
      
      // Find duplicates (but allow multiple columns to map to imageUrls)
      const duplicates = Array.from(targetFieldCounts.entries())
        .filter(([targetField, sources]) => sources.length > 1 && targetField !== "imageUrls");
      
      if (duplicates.length > 0) {
        // Build detailed error message
        const duplicateDetails = duplicates
          .map(([targetField, sources]) => `• ${targetField}: ${sources.join(", ")}`)
          .join("\n");
        
        toast({
          title: "Duplicate target field mappings detected",
          description: (
            <div className="space-y-2">
              <p>Multiple source columns cannot map to the same target field. Please fix these duplicates:</p>
              <pre className="text-xs whitespace-pre-wrap mt-2 p-2 bg-muted rounded">
                {duplicateDetails}
              </pre>
              <p className="text-xs mt-2">Tip: Set one to "Ignore" or map to different fields.</p>
            </div>
          ),
          variant: "destructive",
          duration: 10000, // Show for 10 seconds
        });
        setIsSaving(false);
        return; // Don't save
      }
      
      // Save ALL mappings including those with null targetField to preserve unmapped columns
      await apiRequest("POST", `/api/admin/feeds/${feedId}/mappings/bulk`, { mappings: uniqueMappings });

      // Update local state with deduplicated mappings
      setMappings(uniqueMappings);

      // Invalidate queries
      await queryClient.invalidateQueries({ queryKey: [`/api/admin/feeds/${feedId}/mappings`] });
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/feeds"] }); // Refresh feeds list to update data quality warnings

      // Only count confirmed (green) mappings as "mapped"
      const confirmedCount = mappings.filter(m => !m.isAutoSuggested && m.targetField && m.targetField !== "__IGNORE__").length;
      const suggestedCount = mappings.filter(m => m.isAutoSuggested && m.targetField && m.targetField !== "__IGNORE__").length;
      const ignoredCount = mappings.filter(m => m.targetField === "__IGNORE__").length;
      const unmappedCount = mappings.filter(m => !m.targetField || m.targetField === null).length;
      
      toast({
        title: "Mappings saved",
        description: `Successfully saved: ${confirmedCount} confirmed, ${suggestedCount} suggested, ${unmappedCount} unmapped, ${ignoredCount} ignored.`,
      });
    } catch (error) {
      toast({
        title: "Save failed",
        description: error instanceof Error ? error.message : "Failed to save mappings",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Update a mapping
  const updateMapping = (index: number, field: string, value: any) => {
    setMappings(prev => {
      const updated = [...prev];
      updated[index] = { 
        ...updated[index], 
        [field]: value,
        // When user manually changes the mapping, it's no longer auto-suggested
        isAutoSuggested: field === 'targetField' ? false : updated[index].isAutoSuggested,
      };
      return updated;
    });
  };

  // Bulk selection helpers
  const toggleRowSelection = (index: number) => {
    setSelectedRows(prev => {
      const newSet = new Set(prev);
      if (newSet.has(index)) {
        newSet.delete(index);
      } else {
        newSet.add(index);
      }
      return newSet;
    });
  };

  const toggleSelectAll = () => {
    // Get visible indices based on hideIgnored filter
    const visibleIndices = mappings
      .map((mapping, index) => ({ mapping, index }))
      .filter(({ mapping }) => !hideIgnored || mapping.targetField !== "__IGNORE__")
      .map(({ index }) => index);
    
    const allSelected = visibleIndices.every(i => selectedRows.has(i));
    
    if (allSelected) {
      setSelectedRows(new Set());
    } else {
      setSelectedRows(new Set(visibleIndices));
    }
  };

  // Bulk action: Set selected to Ignore
  const bulkSetIgnore = () => {
    if (selectedRows.size === 0) return;
    
    setMappings(prev => {
      const updated = [...prev];
      selectedRows.forEach(index => {
        updated[index] = { 
          ...updated[index], 
          targetField: "__IGNORE__",
          isAutoSuggested: false,
        };
      });
      return updated;
    });
    
    toast({
      title: "Bulk action applied",
      description: `Set ${selectedRows.size} column(s) to ignore. Click "Save All Mappings" to persist.`,
    });
    
    setSelectedRows(new Set());
  };

  // Bulk action: Clear mapping (set to unmapped)
  const bulkClearMapping = () => {
    if (selectedRows.size === 0) return;
    
    setMappings(prev => {
      const updated = [...prev];
      selectedRows.forEach(index => {
        updated[index] = { 
          ...updated[index], 
          targetField: null,
          isAutoSuggested: true,
        };
      });
      return updated;
    });
    
    toast({
      title: "Bulk action applied",
      description: `Cleared mapping for ${selectedRows.size} column(s). Click "Save All Mappings" to persist.`,
    });
    
    setSelectedRows(new Set());
  };

  // Debounced save to prevent rate limiting when confirming multiple mappings quickly
  const debouncedSaveMappings = (mappingsToSave: any[]) => {
    // Clear any pending save timer
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    
    // Mark that we have a pending save
    pendingSaveRef.current = true;
    
    // Set a new timer to save after 1 second of inactivity
    saveTimerRef.current = setTimeout(async () => {
      try {
        // Deduplicate by sourceColumn before saving
        const uniqueMappings = Array.from(
          mappingsToSave.reduce((map, mapping) => {
            map.set(mapping.sourceColumn, mapping);
            return map;
          }, new Map()).values()
        );
        
        await apiRequest("POST", `/api/admin/feeds/${feedId}/mappings/bulk`, { 
          mappings: uniqueMappings
        });
        
        // Invalidate cache to refresh VehiclesTab column selector and feeds list data quality
        await queryClient.invalidateQueries({ queryKey: [`/api/admin/feeds/${feedId}/mappings`] });
        await queryClient.invalidateQueries({ queryKey: ["/api/admin/feeds"] });
        
        pendingSaveRef.current = false;
      } catch (error) {
        console.error("Debounced save failed:", error);
        pendingSaveRef.current = false;
        // Don't show error toast here - user can manually save if needed
      }
    }, 1000); // 1 second debounce
  };


  /**
   * Available target fields - all fields from the vehicles table
   * 
   * TO ADD NEW FIELDS:
   * 1. Add the field to shared/schema.ts in the vehicles table
   * 2. Add it to this list below
   * 3. Run: npm run db:push
   * That's it! The field will be available for mapping.
   */
  const targetFieldsBase = [
    { value: "__IGNORE__", label: "🚫 Ignore Column (Don't Import)" },
    { value: "advertisedPrice", label: "Advertised Price" },
    { value: "carfaxHighlights", label: "Carfax Highlights" },
    { value: "condition", label: "Condition (new/used)" },
    { value: "description", label: "Description" },
    { value: "doors", label: "Doors" },
    { value: "drive", label: "Drive" },
    { value: "driveTrain", label: "Drive Train" },
    { value: "engine", label: "Engine" },
    { value: "engineCC", label: "Engine CC" },
    { value: "engineDescription", label: "Engine Description" },
    { value: "engineType", label: "Engine Type" },
    { value: "exteriorColor", label: "Exterior Color" },
    { value: "exteriorHeight", label: "Exterior Height (inches)" },
    { value: "featured", label: "Featured (boolean)" },
    { value: "features", label: "Features (array)" },
    { value: "floorplan", label: "Floorplan" },
    { value: "fuelType", label: "Fuel Type" },
    { value: "groundClearance", label: "Ground Clearance (inches)" },
    { value: "homeDelivery", label: "Home Delivery (boolean)" },
    { value: "horsepower", label: "Horsepower" },
    { value: "imageUrls", label: "Image URLs (array)" },
    { value: "interiorColor", label: "Interior Color" },
    { value: "interiorHeight", label: "Interior Height (inches)" },
    { value: "inventorySince", label: "Inventory Since (date)" },
    { value: "inventoryUrl", label: "Inventory URL" },
    { value: "invoicePrice", label: "Invoice Price" },
    { value: "length", label: "Length (feet)" },
    { value: "location", label: "Location" },
    { value: "make", label: "Make" },
    { value: "mileage", label: "Mileage" },
    { value: "model", label: "Model" },
    { value: "modelCode", label: "Model Code" },
    { value: "mpgCity", label: "MPG City" },
    { value: "mpgHighway", label: "MPG Highway" },
    { value: "msrp", label: "MSRP" },
    { value: "oemCertified", label: "OEM Certified (boolean)" },
    { value: "optionalFeatures", label: "Optional Features (array)" },
    { value: "price", label: "Price" },
    { value: "retailPrice", label: "Retail Price" },
    { value: "seatHeight", label: "Seat Height (inches)" },
    { value: "sleeps", label: "Sleeps (capacity)" },
    { value: "standardFeatures", label: "Standard Features (array)" },
    { value: "starter", label: "Starter" },
    { value: "stickerPrice", label: "Sticker Price" },
    { value: "stockNumber", label: "Stock Number" },
    { value: "title", label: "Title" },
    { value: "transmission", label: "Transmission" },
    { value: "trim", label: "Trim" },
    { value: "type", label: "Type (Main)" },
    { value: "vertical", label: "Vertical (rv/boat/cycle/atv/auto/snowmobile)" },
    { value: "videoEmbedCode", label: "Video Embed Code" },
    { value: "videoLink", label: "Video Link" },
    { value: "vin", label: "VIN" },
    { value: "weight", label: "Weight (pounds)" },
    { value: "wheelbase", label: "Wheelbase (inches)" },
    { value: "width", label: "Width (inches)" },
    { value: "year", label: "Year" },
  ];

  // Keep __IGNORE__ at top, then sort all other fields alphabetically
  // Add custom fields (extended attributes) to target fields
  const customFields = (attributeDefinitionsData?.attributes || []).map(attr => ({
    value: `ext:${attr.name}`,
    label: `${attr.label} (Custom Field)`,
  }));

  const targetFields = [
    targetFieldsBase[0], // __IGNORE__ at the top
    ...targetFieldsBase.slice(1).sort((a, b) => a.label.localeCompare(b.label)),
    ...customFields.sort((a, b) => a.label.localeCompare(b.label)),
  ];

  const transformationTypes = [
    { value: "none", label: "None" },
    { value: "to_integer", label: "To Integer" },
    { value: "to_decimal", label: "To Decimal" },
    { value: "split_comma", label: "Split by Comma (Array)" },
    { value: "to_bullet_list", label: "Split by Comma (Bullet List)" },
    { value: "to_boolean", label: "To Boolean" },
  ];

  const getConfidenceBadge = (confidence?: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "outline", label: string }> = {
      high: { variant: "default", label: "High Confidence" },
      medium: { variant: "secondary", label: "Medium Confidence" },
      low: { variant: "outline", label: "Low Confidence" },
      existing: { variant: "default", label: "Saved" },
    };
    const config = variants[confidence || 'low'] || variants.low;
    return <Badge variant={config.variant} className="text-xs">{config.label}</Badge>;
  };

  // Extract data quality information
  const dataQuality = feedData?.feed?.dataQuality;
  const hasDataQualityIssues = dataQuality?.hasIssues;
  const missingFields = dataQuality?.missingRequiredFields || [];
  const unknownVehicleCount = dataQuality?.unknownVehicleCount || 0;
  const warnings = dataQuality?.warnings || [];

  return (
    <>
      <Card>
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-4">
        <div className="space-y-1.5">
          <CardTitle>Column Mappings</CardTitle>
          <CardDescription>
            Map CSV columns to vehicle fields. Analyze your feed to get intelligent suggestions.
          </CardDescription>
        </div>
        {sampleVehicle && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push(`/admin/vehicle/${sampleVehicle.id}`)}
            data-testid="button-view-sample-vehicle"
          >
            View Sample Vehicle
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {/* Data Quality Alert */}
        {hasDataQualityIssues && (
          <div className="mb-6 p-4 border border-red-500/30 bg-red-500/5 rounded-lg" data-testid="alert-data-quality-issues">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2">
                <h3 className="font-semibold text-red-900 dark:text-red-100">Data Quality Issues Detected</h3>
                <div className="text-sm text-red-800 dark:text-red-200 space-y-2">
                  {missingFields.length > 0 && (
                    <div>
                      <p className="font-medium mb-1">Missing Required Field Mappings:</p>
                      <ul className="list-disc list-inside space-y-1 ml-2">
                        {missingFields.map((field: string) => (
                          <li key={field}>
                            <span className="font-mono bg-red-900/20 px-1.5 py-0.5 rounded text-xs">{field}</span> - 
                            This field must be mapped for the feed to be activated
                          </li>
                        ))}
                      </ul>
                      <p className="mt-2 text-xs">
                        👉 <strong>Action Required:</strong> Map these required fields below to fix this issue.
                      </p>
                    </div>
                  )}
                  {unknownVehicleCount > 0 && (
                    <div className="pt-2 border-t border-red-500/20">
                      <p className="font-medium mb-1">Incomplete Vehicle Data:</p>
                      <p>
                        {unknownVehicleCount} vehicle{unknownVehicleCount !== 1 ? 's' : ''} imported with "Unknown" make or model.
                      </p>
                      <p className="mt-1 text-xs">
                        👉 <strong>Action Required:</strong> Ensure your source feed includes valid make/model data, or map the correct columns below.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
        
        <div className="space-y-4">
          {!hasAnalyzed && !mappingsLoading && (!mappingsData?.mappings || mappingsData.mappings.length === 0) && (
            <div className="text-center py-8 border-2 border-dashed rounded-lg">
              <AlertCircle className="w-12 h-12 mx-auto text-muted-foreground mb-2" />
              <h3 className="font-medium mb-2">No column mappings configured</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Click the button below to analyze your feed and get intelligent column mapping suggestions.
              </p>
              <Button
                onClick={handleAnalyze}
                disabled={isAnalyzing}
                data-testid="button-analyze-csv"
              >
                {isAnalyzing ? (
                  <>
                    <Clock className="w-4 h-4 mr-2 animate-spin" />
                    Analyzing CSV...
                  </>
                ) : (
                  "Analyze CSV & Suggest Mappings"
                )}
              </Button>
            </div>
          )}
          
          {mappingsLoading && (
            <div className="text-center py-8">
              <Clock className="w-8 h-8 mx-auto text-muted-foreground mb-2 animate-spin" />
              <p className="text-sm text-muted-foreground">Loading column mappings...</p>
            </div>
          )}

          {hasAnalyzed && mappings.length > 0 && (
            <>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-6">
                  <div>
                    {(() => {
                      // Count confirmed mappings (has targetField that's not null/empty/ignored and not auto-suggested)
                      const mappedCount = mappings.filter(m => 
                        !m.isAutoSuggested && 
                        m.targetField && 
                        m.targetField !== "__IGNORE__"
                      ).length;
                      // Count ignored columns
                      const ignoredCount = mappings.filter(m => m.targetField === "__IGNORE__").length;
                      // Count columns that are mapped OR ignored (ready for activation)
                      const mappedOrIgnoredCount = mappings.filter(m => 
                        m.targetField && m.targetField.trim() !== ""
                      ).length;
                      // Total includes ALL columns
                      const totalCount = mappings.length;
                      // Percentage is mapped+ignored / total (what % are ready for activation)
                      const percentage = totalCount > 0 ? Math.round((mappedOrIgnoredCount / totalCount) * 100) : 0;
                      const isFullyMapped = percentage === 100;
                      const isNearlyMapped = percentage >= 90 && percentage < 100;
                      const unmappedCount = totalCount - mappedOrIgnoredCount;
                      
                      return (
                        <>
                          <div className="flex items-center gap-3">
                            <p className={`text-sm ${
                              isFullyMapped 
                                ? 'font-bold text-green-600 dark:text-green-400' 
                                : isNearlyMapped
                                ? 'font-bold text-green-700 dark:text-green-300'
                                : 'font-medium'
                            }`}>
                              {mappedOrIgnoredCount} of {totalCount} columns mapped
                              {ignoredCount > 0 && <span className="text-muted-foreground"> ({ignoredCount} ignored)</span>}
                            </p>
                            <Badge 
                              variant="outline" 
                              className={`font-semibold ${
                                isFullyMapped 
                                  ? 'bg-green-600 text-white dark:bg-green-400 dark:text-green-950 border-green-600 dark:border-green-400' 
                                  : isNearlyMapped 
                                  ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100 border-green-300 dark:border-green-700'
                                  : ''
                              }`}
                              data-testid="mapping-percentage-badge"
                            >
                              {percentage}%
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {isFullyMapped 
                              ? "All columns mapped or ignored - feed can be activated"
                              : `${unmappedCount} column(s) need to be mapped or ignored before activation`
                            }
                          </p>
                        </>
                      );
                    })()}
                  </div>
                  <div className="flex items-center gap-2 border-l pl-6">
                    <Switch
                      id="hide-ignored"
                      checked={hideIgnored}
                      onCheckedChange={setHideIgnored}
                      data-testid="switch-hide-ignored"
                    />
                    <Label htmlFor="hide-ignored" className="text-sm cursor-pointer">
                      Hide ignored columns
                    </Label>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={handleAnalyze}
                    disabled={isAnalyzing}
                    data-testid="button-reanalyze-csv"
                  >
                    {isAnalyzing ? "Analyzing..." : "Re-analyze"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      const updatedMappings = mappings.map(m => {
                        // Ignore columns with no sample data (empty or null sampleValues)
                        const hasNoSampleData = !m.sampleValues || m.sampleValues.length === 0;
                        if (hasNoSampleData && m.targetField !== "__IGNORE__") {
                          return { ...m, targetField: "__IGNORE__", isAutoSuggested: false };
                        }
                        return m;
                      });
                      
                      const ignoredCount = updatedMappings.filter(m => m.targetField === "__IGNORE__").length - 
                                          mappings.filter(m => m.targetField === "__IGNORE__").length;
                      
                      setMappings(updatedMappings);
                      
                      if (ignoredCount > 0) {
                        toast({
                          title: "Columns ignored",
                          description: `Set ${ignoredCount} column(s) with no sample data to ignore. Click "Save All Mappings" to persist.`,
                        });
                      } else {
                        toast({
                          title: "No changes",
                          description: "All columns with no sample data are already ignored.",
                        });
                      }
                    }}
                    data-testid="button-ignore-no-sample-data"
                  >
                    <XCircle className="w-4 h-4 mr-2" />
                    Ignore Empty Columns
                  </Button>
                  <Button
                    onClick={handleSaveMappings}
                    disabled={isSaving}
                    data-testid="button-save-mappings"
                  >
                    {isSaving ? (
                      <>
                        <Clock className="w-4 h-4 mr-2 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4 mr-2" />
                        Save All Mappings
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Bulk Actions Bar */}
              {selectedRows.size > 0 && (
                <div className="flex items-center gap-3 mb-4 p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg">
                  <span className="text-sm font-medium text-blue-700 dark:text-blue-300">
                    {selectedRows.size} selected
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={bulkSetIgnore}
                      data-testid="button-bulk-ignore"
                    >
                      <XCircle className="w-4 h-4 mr-1" />
                      Set to Ignore
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={bulkClearMapping}
                      data-testid="button-bulk-clear"
                    >
                      <Trash2 className="w-4 h-4 mr-1" />
                      Clear Mapping
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedRows(new Set())}
                      data-testid="button-bulk-deselect"
                    >
                      Deselect All
                    </Button>
                  </div>
                </div>
              )}

              <div className="rounded-md border overflow-x-auto -mx-6">
                <div className="min-w-[1170px]">
                  <Table className="table-fixed w-full">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[50px]">
                          <Checkbox
                            checked={selectedRows.size > 0 && selectedRows.size === mappings.filter(m => !hideIgnored || m.targetField !== "__IGNORE__").length}
                            onCheckedChange={toggleSelectAll}
                            aria-label="Select all"
                            data-testid="checkbox-select-all"
                          />
                        </TableHead>
                        <TableHead className="w-[180px]">CSV Column</TableHead>
                        <TableHead className="w-[300px]">Sample Data</TableHead>
                        <TableHead className="w-[220px]">Target Field</TableHead>
                        <TableHead className="w-[180px]">Transformation</TableHead>
                        <TableHead className="w-[140px]">Confidence</TableHead>
                        <TableHead className="text-center w-[100px]">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                  <TableBody>
                    {mappings
                      .map((mapping, originalIndex) => ({ mapping, originalIndex }))
                      .filter(({ mapping }) => {
                        // If hideIgnored is true, only filter out explicitly ignored mappings
                        if (hideIgnored) {
                          return mapping.targetField !== "__IGNORE__";
                        }
                        return true;
                      })
                      .map(({ mapping, originalIndex }) => {
                      try {
                        // Ensure mapping has required properties
                        if (!mapping || !mapping.sourceColumn) {
                          console.error("Invalid mapping at index", originalIndex, mapping);
                          return null;
                        }

                        // Check if this mapping's target field is duplicated by another row
                        // Allow multiple columns to map to imageUrls (they'll be merged during import)
                        const isDuplicate = mapping.targetField && 
                          mapping.targetField !== "__IGNORE__" &&
                          mapping.targetField !== "imageUrls" && // Allow multiple image columns
                          mappings.some((m, i) => 
                            i !== originalIndex && 
                            m.targetField === mapping.targetField
                          );

                        // Check if this is an empty column (no sample data - permanently locked as ignored)
                        const isEmptyColumn = mapping.isEmptyColumn || hasNoSampleData(mapping.sampleValues);
                        
                        // Determine row background color
                        let rowClassName = "";
                        if (isDuplicate) {
                          // Duplicate target field: orange/red warning
                          rowClassName = "bg-orange-100 dark:bg-orange-950/30 border-l-4 border-l-orange-500";
                        } else if (isEmptyColumn) {
                          // Empty column (no sample data): darker gray, locked
                          rowClassName = "bg-gray-100 dark:bg-gray-900/40 opacity-50";
                        } else if (mapping.targetField === "__IGNORE__") {
                          // Ignored column: gray
                          rowClassName = "bg-gray-50 dark:bg-gray-950/20 opacity-60";
                        } else if (mapping.isAutoSuggested && mapping.targetField) {
                          // Auto-suggested and mapped: yellow
                          rowClassName = "bg-yellow-50 dark:bg-yellow-950/20";
                        } else if (!mapping.isAutoSuggested && mapping.targetField && mapping.targetField !== "__IGNORE__") {
                          // Manually mapped: green
                          rowClassName = "bg-green-50 dark:bg-green-950/20";
                        } else if (!mapping.targetField || mapping.targetField === null) {
                          // Unmapped: red
                          rowClassName = "bg-red-50 dark:bg-red-950/20";
                        }
                        
                        return (
                          <TableRow 
                            key={mapping.id || `mapping-${originalIndex}`}
                            className={rowClassName}
                            data-testid={`mapping-row-${originalIndex}`}
                          >
                            <TableCell className="w-[50px]">
                              <Checkbox
                                checked={selectedRows.has(originalIndex)}
                                onCheckedChange={() => toggleRowSelection(originalIndex)}
                                aria-label={`Select ${mapping.sourceColumn}`}
                                data-testid={`checkbox-row-${originalIndex}`}
                              />
                            </TableCell>
                            <TableCell className="font-mono text-sm max-w-[180px]">
                              <div className="font-semibold truncate" title={mapping.sourceColumn}>{mapping.sourceColumn}</div>
                              <div className="flex gap-1 mt-1 flex-wrap">
                                {mapping.isRequired && (
                                  <Badge variant="destructive" className="text-xs">Required</Badge>
                                )}
                                {isDuplicate && (
                                  <Badge variant="destructive" className="text-xs bg-orange-600">
                                    ⚠️ Duplicate
                                  </Badge>
                                )}
                                {isEmptyColumn && (
                                  <Badge variant="secondary" className="text-xs bg-gray-500 text-white">
                                    No Data
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="max-w-[300px] overflow-hidden">
                              {mapping.sampleValues && mapping.sampleValues.length > 0 ? (
                                <div className="space-y-1 max-w-full">
                                  <div className="flex items-center justify-between gap-1 mb-1">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="h-6 px-2 text-xs"
                                      onClick={() => setExpandedSamplesDialog({
                                        open: true,
                                        columnName: mapping.sourceColumn,
                                        samples: mapping.sampleValues
                                      })}
                                      data-testid={`button-view-all-samples-${originalIndex}`}
                                    >
                                      <Maximize2 className="w-3 h-3 mr-1" />
                                      View All ({mapping.sampleValues.length})
                                    </Button>
                                  </div>
                                  {(() => {
                                    const samplesToShow = mapping.sampleValues.slice(0, 3);
                                    const hasMore = mapping.sampleValues.length > 3;
                                    
                                    return (
                                      <>
                                        {samplesToShow.map((sample: string, idx: number) => (
                                          <div 
                                            key={idx} 
                                            className="text-xs text-muted-foreground font-mono bg-muted/20 px-2 py-1 rounded truncate max-w-full"
                                            title={sample}
                                          >
                                            {sample}
                                          </div>
                                        ))}
                                        {hasMore && (
                                          <div className="text-xs text-muted-foreground text-center py-1">
                                            + {mapping.sampleValues.length - 3} more samples
                                          </div>
                                        )}
                                      </>
                                    );
                                  })()}
                                </div>
                              ) : (
                                <span className="text-xs text-muted-foreground italic">No samples</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {isEmptyColumn ? (
                                /* Locked state for empty columns - cannot be unignored */
                                <div 
                                  className="w-full flex items-center justify-between px-3 py-2 rounded-md border border-dashed border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 cursor-not-allowed"
                                  title="This column has no data and is automatically ignored. It cannot be mapped."
                                >
                                  <span className="text-sm text-muted-foreground flex items-center gap-2">
                                    <Lock className="h-4 w-4" />
                                    Ignored (No Data)
                                  </span>
                                </div>
                              ) : (
                              <Popover 
                                key={`popover-${originalIndex}-${dropdownRefreshKey}`}
                                open={openPopovers[originalIndex]} 
                                onOpenChange={(open) => setOpenPopovers(prev => ({ ...prev, [originalIndex]: open }))}
                              >
                                <PopoverTrigger asChild>
                                  <Button
                                    variant="outline"
                                    role="combobox"
                                    aria-expanded={openPopovers[originalIndex]}
                                    className="w-full justify-between font-normal"
                                    data-testid={`select-target-field-${originalIndex}`}
                                  >
                                    <span className="truncate">
                                      {mapping.targetField 
                                        ? (targetFields.find(f => f.value === mapping.targetField)?.label 
                                          || customFields.find(f => f.value === mapping.targetField)?.label
                                          || (mapping.targetField.startsWith('ext:') ? mapping.targetField.replace('ext:', '') + ' (Custom)' : mapping.targetField))
                                        : "Select target field..."}
                                    </span>
                                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                  </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-[400px] p-0" align="start">
                                  <Command>
                                    <CommandInput placeholder="Search fields..." />
                                    <CommandList>
                                      <CommandEmpty>No field found.</CommandEmpty>
                                      
                                      {/* Create Custom Field - Always at top */}
                                      <CommandGroup heading="Custom Fields">
                                        <CommandItem
                                          className="text-primary font-semibold"
                                          onSelect={() => {
                                            setCreatingFieldForRowIndex(originalIndex);
                                            setShowCreateCustomFieldDialog(true);
                                            setOpenPopovers(prev => ({ ...prev, [originalIndex]: false }));
                                          }}
                                        >
                                          <span>+ Create Custom Field</span>
                                        </CommandItem>
                                        {customFields.map((field) => {
                                          const usedByOtherRow = mappings.some((m, i) => 
                                            i !== originalIndex && 
                                            m.targetField === field.value
                                          );
                                          
                                          return (
                                            <CommandItem
                                              key={field.value}
                                              value={field.label}
                                              disabled={usedByOtherRow}
                                              onSelect={() => {
                                                if (!usedByOtherRow) {
                                                  updateMapping(originalIndex, "targetField", field.value);
                                                  setOpenPopovers(prev => ({ ...prev, [originalIndex]: false }));
                                                }
                                              }}
                                            >
                                              <Check
                                                className={`mr-2 h-4 w-4 ${mapping.targetField === field.value ? "opacity-100" : "opacity-0"}`}
                                              />
                                              <span className={usedByOtherRow ? "text-muted-foreground" : ""}>
                                                {field.label}{usedByOtherRow ? " (already mapped)" : ""}
                                              </span>
                                            </CommandItem>
                                          );
                                        })}
                                      </CommandGroup>
                                      
                                      {/* Standard Fields Section */}
                                      <CommandGroup heading="Standard Fields">
                                        <CommandItem
                                          value="no-mapping"
                                          onSelect={() => {
                                            updateMapping(originalIndex, "targetField", null);
                                            setOpenPopovers(prev => ({ ...prev, [originalIndex]: false }));
                                          }}
                                        >
                                          <Check
                                            className={`mr-2 h-4 w-4 ${!mapping.targetField ? "opacity-100" : "opacity-0"}`}
                                          />
                                          No mapping
                                        </CommandItem>
                                        {targetFieldsBase.map((field) => {
                                          // Calculate if this field is already used by another row
                                          const usedByOtherRow = mappings.some((m, i) => 
                                            i !== originalIndex && 
                                            m.targetField === field.value && 
                                            field.value !== "__IGNORE__" // __IGNORE__ can be used multiple times
                                          );
                                          
                                          return (
                                            <CommandItem
                                              key={field.value}
                                              value={field.label}
                                              disabled={usedByOtherRow}
                                              onSelect={() => {
                                                if (!usedByOtherRow) {
                                                  updateMapping(originalIndex, "targetField", field.value);
                                                  setOpenPopovers(prev => ({ ...prev, [originalIndex]: false }));
                                                }
                                              }}
                                            >
                                              <Check
                                                className={`mr-2 h-4 w-4 ${mapping.targetField === field.value ? "opacity-100" : "opacity-0"}`}
                                              />
                                              <span className={usedByOtherRow ? "text-muted-foreground" : ""}>
                                                {field.label}{usedByOtherRow ? " (already mapped)" : ""}
                                              </span>
                                            </CommandItem>
                                          );
                                        })}
                                      </CommandGroup>
                                    </CommandList>
                                  </Command>
                                </PopoverContent>
                              </Popover>
                              )}
                            </TableCell>
                            <TableCell>
                              <Select
                                value={mapping.transformationType || "none"}
                                onValueChange={(value) => updateMapping(originalIndex, "transformationType", value)}
                              >
                                <SelectTrigger className="w-full" data-testid={`select-transformation-${originalIndex}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {transformationTypes.map((type) => (
                                    <SelectItem key={type.value} value={type.value}>
                                      {type.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </TableCell>
                            <TableCell>
                              {getConfidenceBadge(mapping.confidence)}
                            </TableCell>
                            <TableCell className="text-center">
                              {isEmptyColumn ? (
                                /* No actions for empty columns - they're locked */
                                <div className="flex items-center justify-center" title="Locked - no data in this column">
                                  <Lock className="w-4 h-4 text-gray-400" />
                                </div>
                              ) : (
                              <div className="flex items-center justify-center gap-1">
                                {/* Green checkmark - confirm/lock mapping (available on all rows) */}
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => {
                                    // Create updated mappings array with this one locked
                                    const updatedMappings = mappings.map((m, i) => 
                                      i === originalIndex 
                                        ? { ...m, isAutoSuggested: false } // Lock in the suggestion
                                        : m
                                    );
                                    
                                    // Update UI immediately for instant feedback
                                    setMappings(updatedMappings);
                                    
                                    // Use debounced save to prevent rate limiting
                                    debouncedSaveMappings(updatedMappings);

                                    toast({
                                      title: "Mapping confirmed",
                                      description: `Confirmed ${mapping.sourceColumn} → ${targetFields.find(f => f.value === mapping.targetField)?.label || 'unmapped'}`,
                                    });
                                  }}
                                  data-testid={`button-confirm-mapping-${originalIndex}`}
                                  title="Confirm this mapping"
                                >
                                  <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                                </Button>
                                
                                {/* Red X - ignore column (available on all rows) */}
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => {
                                    // Create updated mappings array with this one set to __IGNORE__
                                    const updatedMappings = mappings.map((m, i) => 
                                      i === originalIndex 
                                        ? { ...m, targetField: "__IGNORE__", isAutoSuggested: false }
                                        : m
                                    );
                                    
                                    // Update UI immediately for instant feedback
                                    setMappings(updatedMappings);
                                    
                                    // Use debounced save to prevent rate limiting
                                    debouncedSaveMappings(updatedMappings);

                                    toast({
                                      title: "Column ignored",
                                      description: `${mapping.sourceColumn} will be skipped during import`,
                                    });
                                  }}
                                  data-testid={`button-ignore-column-${originalIndex}`}
                                  title="Ignore this column (don't import)"
                                >
                                  <XCircle className="w-4 h-4 text-red-600 dark:text-red-400" />
                                </Button>
                              </div>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      } catch (err) {
                        console.error("Error rendering mapping row", originalIndex, mapping, err);
                        return null;
                      }
                    })}
                  </TableBody>
                </Table>
                </div>
              </div>
            </>
          )}
        </div>
      </CardContent>
      </Card>

      {/* Create Custom Field Dialog */}
      <Dialog open={showCreateCustomFieldDialog} onOpenChange={setShowCreateCustomFieldDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Custom Field</DialogTitle>
            <DialogDescription>
              Add a new custom field for your inventory. This field will be available for mapping in your feed imports.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="custom-field-name">Internal Name</Label>
              <Input
                id="custom-field-name"
                placeholder="hull_material"
                value={newCustomFieldName}
                onChange={(e) => setNewCustomFieldName(e.target.value)}
                data-testid="input-custom-field-name"
              />
              <p className="text-xs text-muted-foreground">
                Use lowercase letters, numbers, and underscores only
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="custom-field-label">Display Label</Label>
              <Input
                id="custom-field-label"
                placeholder="Hull Material"
                value={newCustomFieldLabel}
                onChange={(e) => setNewCustomFieldLabel(e.target.value)}
                data-testid="input-custom-field-label"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="custom-field-type">Data Type</Label>
              <Select value={newCustomFieldDataType} onValueChange={setNewCustomFieldDataType}>
                <SelectTrigger id="custom-field-type" data-testid="select-custom-field-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="text">Text</SelectItem>
                  <SelectItem value="number">Number</SelectItem>
                  <SelectItem value="boolean">Boolean</SelectItem>
                  <SelectItem value="date">Date</SelectItem>
                  <SelectItem value="url">URL</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowCreateCustomFieldDialog(false)}
              data-testid="button-cancel-custom-field"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                createCustomFieldMutation.mutate({
                  name: newCustomFieldName,
                  label: newCustomFieldLabel,
                  dataType: newCustomFieldDataType,
                });
              }}
              disabled={!newCustomFieldName || !newCustomFieldLabel || createCustomFieldMutation.isPending}
              data-testid="button-create-custom-field"
            >
              {createCustomFieldMutation.isPending ? "Creating..." : "Create Field"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Expanded Samples Dialog */}
      <Dialog 
        open={expandedSamplesDialog.open} 
        onOpenChange={(open) => setExpandedSamplesDialog(prev => ({ ...prev, open }))}
      >
        <DialogContent className="max-w-3xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Sample Data: {expandedSamplesDialog.columnName}</DialogTitle>
            <DialogDescription>
              Viewing all {expandedSamplesDialog.samples.length} sample values from this column to help you make better mapping decisions.
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-y-auto max-h-[60vh] space-y-2 py-4">
            {expandedSamplesDialog.samples.length > 0 ? (
              <div className="grid grid-cols-1 gap-2">
                {expandedSamplesDialog.samples.map((sample, idx) => (
                  <div 
                    key={idx} 
                    className="flex items-start gap-3 p-3 bg-muted/20 rounded-md hover-elevate"
                  >
                    <Badge variant="outline" className="text-xs shrink-0 mt-0.5">
                      {idx + 1}
                    </Badge>
                    <div className="flex-1 font-mono text-sm break-all">
                      {sample || <span className="text-muted-foreground italic">(empty)</span>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-8">No sample data available</p>
            )}
          </div>
          <DialogFooter>
            <Button 
              onClick={() => setExpandedSamplesDialog({ open: false, columnName: "", samples: [] })}
              data-testid="button-close-expanded-samples"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// Import History Tab Component
function ImportHistoryTab({ feedId }: { feedId: string }) {
  const { toast } = useToast();
  const [importProgress, setImportProgress] = useState<{
    jobId: string;
    phase: string;
    message: string;
    progress: number;
    processed?: number;
    totalRecords?: number;
    location?: string;
    feedIndex?: number;
    totalFeeds?: number;
  } | null>(null);

  // Track if we just started an import for aggressive polling
  const [recentlyStartedImport, setRecentlyStartedImport] = useState(false);
  
  const { data: importJobsData, isLoading, refetch } = useQuery<{ importJobs: ImportJob[] }>({
    queryKey: ["/api/admin/feeds", feedId, "import-jobs"],
    queryFn: async () => {
      // Add cache-busting to force fresh data
      const timestamp = Date.now();
      const res = await fetch(`/api/admin/feeds/${feedId}/import-jobs?_t=${timestamp}`, { 
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to fetch import jobs");
      return res.json();
    },
    // Aggressive polling: 1.5s when running, 2s for pending, 10s idle
    refetchInterval: (query) => {
      const jobs = query.state.data?.importJobs || [];
      const hasRunningJobs = jobs.some((job: ImportJob) => job.status === 'running');
      const hasPendingJobs = jobs.some((job: ImportJob) => job.status === 'pending');
      // Very aggressive polling during active imports
      if (hasRunningJobs || recentlyStartedImport) return 1500;
      if (hasPendingJobs) return 2000;
      return 10000;
    },
    refetchIntervalInBackground: true,
    staleTime: 0,
  });

  // Auto-detect import progress from job data for visual feedback
  useEffect(() => {
    if (importJobsData?.importJobs) {
      const runningJob = importJobsData.importJobs.find(job => job.status === 'running');
      if (runningJob) {
        const totalRecords = runningJob.totalRecords || 0;
        const processedRecords = runningJob.processedRecords || 0;
        const progress = totalRecords > 0 ? Math.round((processedRecords / totalRecords) * 100) : 0;
        
        setImportProgress({
          jobId: runningJob.id,
          phase: 'processing',
          message: `Processing ${processedRecords} of ${totalRecords} records...`,
          progress,
          processed: processedRecords,
          totalRecords,
        });
      } else if (importProgress) {
        // Check if job completed
        const completedJob = importJobsData.importJobs.find(
          job => job.id === importProgress.jobId && (job.status === 'completed' || job.status === 'failed')
        );
        if (completedJob) {
          setImportProgress(prev => prev ? {
            ...prev,
            phase: completedJob.status,
            message: completedJob.status === 'completed' ? 'Import completed!' : 'Import failed',
            progress: 100,
          } : null);
          
          // Clear progress after showing completion
          setTimeout(() => {
            setImportProgress(null);
            setRecentlyStartedImport(false);
          }, 3000);
        }
      }
    }
  }, [importJobsData]);

  const [deletingJobIds, setDeletingJobIds] = useState<Set<string>>(new Set());

  const deleteJobMutation = useMutation({
    mutationFn: async (jobId: string) => {
      await apiRequest("DELETE", `/api/admin/import-jobs/${jobId}`);
      return jobId;
    },
    onMutate: (jobId: string) => {
      // Track which job is being deleted for immediate visual feedback
      setDeletingJobIds(prev => new Set(prev).add(jobId));
    },
    onSuccess: (jobId: string) => {
      // Force immediate refetch
      queryClient.refetchQueries({ queryKey: ["/api/admin/feeds", feedId, "import-jobs"] });
      toast({
        title: "Import job deleted",
        description: "The import history record has been removed.",
      });
    },
    onError: (error, jobId) => {
      // Remove from deleting set on error
      setDeletingJobIds(prev => {
        const next = new Set(prev);
        next.delete(jobId);
        return next;
      });
      toast({
        title: "Delete failed",
        description: error instanceof Error ? error.message : "Failed to delete import job",
        variant: "destructive",
      });
    },
    onSettled: (_, __, jobId) => {
      // Clean up deleting state
      setDeletingJobIds(prev => {
        const next = new Set(prev);
        next.delete(jobId);
        return next;
      });
    },
  });

  // Filter out jobs that are being deleted for immediate visual feedback
  const importJobs = (importJobsData?.importJobs || []).filter(job => !deletingJobIds.has(job.id));

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="w-4 h-4 text-green-600" />;
      case "failed":
        return <XCircle className="w-4 h-4 text-red-600" />;
      case "running":
        return <Clock className="w-4 h-4 text-blue-600 animate-spin" />;
      case "pending":
        return <AlertCircle className="w-4 h-4 text-yellow-600" />;
      default:
        return <Clock className="w-4 h-4" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "destructive" | "outline" | "secondary"> = {
      completed: "default",
      failed: "destructive",
      running: "secondary",
      pending: "outline",
    };
    return (
      <Badge variant={variants[status] || "outline"} className="capitalize">
        {status}
      </Badge>
    );
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import History</CardTitle>
        <CardDescription>
          View past import job executions and their status
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-center py-8">
            <div className="inline-block w-8 h-8 border-2 border-current border-t-transparent rounded-full animate-spin" />
            <p className="mt-2 text-sm text-muted-foreground">Loading import history...</p>
          </div>
        ) : importJobs.length === 0 ? (
          <div className="text-center py-8">
            <AlertCircle className="w-12 h-12 mx-auto text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">
              No import jobs found. Click "Run Import Now" to start your first import.
            </p>
          </div>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Status</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Successful</TableHead>
                  <TableHead className="text-right">Failed</TableHead>
                  <TableHead className="text-right">In Stock</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {importJobs.map((job) => (
                  <TableRow key={job.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getStatusIcon(job.status)}
                        {getStatusBadge(job.status)}
                      </div>
                    </TableCell>
                    <TableCell>
                      {job.startedAt
                        ? new Date(job.startedAt).toLocaleString()
                        : new Date(job.createdAt).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      {job.completedAt
                        ? new Date(job.completedAt).toLocaleString()
                        : "-"}
                    </TableCell>
                    <TableCell className="text-right">{job.totalRecords || 0}</TableCell>
                    <TableCell className="text-right text-green-600">
                      {job.successfulRecords || 0}
                    </TableCell>
                    <TableCell className="text-right text-red-600">
                      {job.failedRecords || 0}
                    </TableCell>
                    <TableCell className="text-right">
                      {job.inStockAfter !== null && job.inStockAfter !== undefined ? (
                        <div className="flex flex-col items-end">
                          <span className="font-medium">{(job.inStockAfter || 0).toLocaleString()}</span>
                          {job.inStockBefore !== null && job.inStockBefore !== undefined && (
                            <span className={`text-xs ${
                              (job.inStockAfter || 0) > (job.inStockBefore || 0) 
                                ? 'text-green-600' 
                                : (job.inStockAfter || 0) < (job.inStockBefore || 0) 
                                  ? 'text-red-600' 
                                  : 'text-muted-foreground'
                            }`}>
                              {(job.inStockAfter || 0) >= (job.inStockBefore || 0) ? '+' : ''}
                              {((job.inStockAfter || 0) - (job.inStockBefore || 0)).toLocaleString()}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            data-testid={`button-delete-job-${job.id}`}
                            disabled={deleteJobMutation.isPending}
                          >
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Import History?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will permanently delete this import job record. This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel data-testid="button-cancel-delete-job">Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => deleteJobMutation.mutate(job.id)}
                              data-testid="button-confirm-delete-job"
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        
        {importProgress && (
          <div 
            className={`mt-4 p-4 rounded-lg border ${
              importProgress.phase === 'error' 
                ? 'bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800'
                : 'bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                {importProgress.phase === 'error' ? (
                  <XCircle className="w-4 h-4 text-red-600" />
                ) : importProgress.phase === 'completed' ? (
                  <CheckCircle className="w-4 h-4 text-green-600" />
                ) : (
                  <Clock className="w-4 h-4 text-blue-600 animate-spin" />
                )}
                <h4 className={`text-sm font-medium ${
                  importProgress.phase === 'error' 
                    ? 'text-red-900 dark:text-red-100'
                    : 'text-blue-900 dark:text-blue-100'
                }`}>
                  {importProgress.phase === 'error' ? 'Import Failed' :
                   importProgress.phase === 'completed' ? 'Import Completed' : 
                   'Import in Progress'}
                  {importProgress.totalFeeds && importProgress.totalFeeds > 1 && importProgress.feedIndex && (
                    <span className="ml-2 text-xs font-normal">
                      (Location {importProgress.feedIndex}/{importProgress.totalFeeds})
                    </span>
                  )}
                </h4>
              </div>
              {importProgress.phase !== 'error' && (
                <span className="text-sm font-medium text-blue-900 dark:text-blue-100">
                  {importProgress.progress}%
                </span>
              )}
            </div>
            
            {importProgress.location && importProgress.totalFeeds && importProgress.totalFeeds > 1 && (
              <div className="mb-2">
                <span className={`text-xs font-semibold ${
                  importProgress.phase === 'error' 
                    ? 'text-red-800 dark:text-red-200'
                    : 'text-blue-800 dark:text-blue-200'
                }`}>
                  Location: {importProgress.location}
                </span>
              </div>
            )}
            
            <p className={`text-sm mb-3 ${
              importProgress.phase === 'error' 
                ? 'text-red-700 dark:text-red-300'
                : 'text-blue-700 dark:text-blue-300'
            }`}>
              {importProgress.message}
            </p>
            
            {importProgress.phase !== 'error' && (
              <div className="w-full bg-blue-200 dark:bg-blue-900 rounded-full h-2">
                <div 
                  className="bg-blue-600 dark:bg-blue-400 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${importProgress.progress}%` }}
                />
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function VehiclesTab({ 
  feedId,
  dealerId, 
  locationFilterEnabled, 
  locationFilterField, 
  locationFilterOperator, 
  locationFilterValue 
}: { 
  feedId: string;
  dealerId: string;
  locationFilterEnabled: boolean;
  locationFilterField: string;
  locationFilterOperator: string;
  locationFilterValue: string;
}) {
  const [currentPage, setCurrentPage] = useState(1);
  const [visibleColumns, setVisibleColumns] = useState<string[]>([]);
  const [showColumnSelector, setShowColumnSelector] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState<any>(null);
  const [showDetailDialog, setShowDetailDialog] = useState(false);
  const VEHICLES_PER_PAGE = 100;

  // Define core fields that should appear first
  const CORE_FIELDS = [
    'title', 'year', 'make', 'model', 'type', 'condition', 
    'advertisedPrice', 'retailPrice', 'mileage', 'vin', 'stockNumber', 
    'status', 'imageUrls', 'location'
  ];

  const { data: vehiclesData, isLoading: loadingVehicles } = useQuery<{ vehicles: any[] }>({
    queryKey: ["/api/vehicles", feedId],
    queryFn: async () => {
      const res = await fetch(`/api/vehicles?feedConfigId=${feedId}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error('Failed to fetch vehicles');
      return res.json();
    },
    enabled: !!feedId,
  });

  const { data: mappingsData, isLoading: loadingMappings } = useQuery<{ mappings: any[] }>({
    queryKey: [`/api/admin/feeds/${feedId}/mappings`],
    enabled: !!feedId,
  });

  // Fetch attribute definitions to get display labels for extended fields
  const { data: attributeDefsData } = useQuery<{ attributes: any[] }>({
    queryKey: ["/api/admin/attribute-definitions"],
    enabled: !!feedId,
  });

  const vehicles = vehiclesData?.vehicles || [];
  const mappings = mappingsData?.mappings || [];
  const attributeDefs = attributeDefsData?.attributes || [];
  
  // Create a map of field name to label for extended fields
  const fieldLabelMap = new Map<string, string>();
  attributeDefs.forEach((attr: any) => {
    fieldLabelMap.set(attr.name, attr.label);
  });
  
  // Get all mapped target fields (exclude __IGNORE__)
  const allMappedFields = mappings
    .filter(m => m.targetField && m.targetField !== '__IGNORE__')
    .map(m => m.targetField)
    .filter((field, index, self) => self.indexOf(field) === index); // unique
  
  // Fallback: if no mappings, extract fields from actual vehicle data
  const vehicleDataFields = vehicles.length > 0 
    ? Object.keys(vehicles[0]).filter(key => 
        key !== 'id' && key !== 'createdAt' && key !== 'updatedAt' && 
        key !== 'feedConfigId' && key !== 'dealerId'
      )
    : [];
  
  // Use mapped fields if available, otherwise use vehicle data fields
  const availableFields = allMappedFields.length > 0 ? allMappedFields : vehicleDataFields;
  
  // Separate core and extended fields
  const coreFields = availableFields.filter(field => CORE_FIELDS.includes(field));
  const extendedFields = availableFields.filter(field => !CORE_FIELDS.includes(field));
  
  // Order fields: core fields first (in CORE_FIELDS order), then extended fields alphabetically
  const orderedCoreFields = CORE_FIELDS.filter(field => coreFields.includes(field));
  const orderedExtendedFields = extendedFields.sort();
  const allOrderedFields = [...orderedCoreFields, ...orderedExtendedFields];
  
  // Initialize visible columns from localStorage or default to first 8 core fields
  useEffect(() => {
    const storageKey = `feed-${feedId}-visible-columns`;
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Filter to only include fields that are actually mapped
        const valid = parsed.filter((f: string) => allOrderedFields.includes(f));
        setVisibleColumns(valid.length > 0 ? valid : allOrderedFields.slice(0, 8));
      } catch {
        setVisibleColumns(allOrderedFields.slice(0, 8));
      }
    } else {
      // Default: show first 8 columns
      setVisibleColumns(allOrderedFields.slice(0, 8));
    }
  }, [feedId, allOrderedFields.join(',')]);
  
  // Save visible columns to localStorage whenever they change
  useEffect(() => {
    if (visibleColumns.length > 0) {
      const storageKey = `feed-${feedId}-visible-columns`;
      localStorage.setItem(storageKey, JSON.stringify(visibleColumns));
    }
  }, [visibleColumns, feedId]);
  
  // Toggle column visibility
  const toggleColumn = (field: string) => {
    setVisibleColumns(prev => 
      prev.includes(field) 
        ? prev.filter(f => f !== field)
        : [...prev, field]
    );
  };
  
  // Use visible columns for display, maintaining the order from allOrderedFields
  const mappedFields = allOrderedFields.filter(field => visibleColumns.includes(field));
  
  // Helper to format field names for display
  // Use the label from attribute definitions for extended fields, formatted name for core fields
  const formatFieldName = (field: string): string => {
    // If this is an extended field and we have a label for it, use the label
    if (!CORE_FIELDS.includes(field) && fieldLabelMap.has(field)) {
      return fieldLabelMap.get(field)!;
    }
    
    // Otherwise, format the field name nicely
    return field
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
      .trim();
  };
  
  // Helper to format cell values
  const formatCellValue = (value: any): string => {
    if (value === null || value === undefined) return '-';
    if (Array.isArray(value)) return value.join(', ') || '-';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (typeof value === 'number') return value.toLocaleString();
    return String(value);
  };
  
  // Helper to truncate long text with tooltip
  const truncateText = (text: string, maxLength: number = 50): { display: string; isTruncated: boolean; full: string } => {
    const str = String(text || '');
    if (str.length <= maxLength) {
      return { display: str, isTruncated: false, full: str };
    }
    return {
      display: str.substring(0, maxLength) + '...',
      isTruncated: true,
      full: str
    };
  };
  
  // Apply location filter if enabled
  const filteredVehicles = locationFilterEnabled && locationFilterField && locationFilterValue
    ? vehicles.filter(vehicle => {
        const vehicleValue = String(vehicle[locationFilterField] || '').trim();
        const targetValue = locationFilterValue.trim();
        
        switch (locationFilterOperator) {
          case 'equals':
            return vehicleValue.toLowerCase() === targetValue.toLowerCase();
          case 'contains':
            return vehicleValue.toLowerCase().includes(targetValue.toLowerCase());
          case 'starts_with':
            return vehicleValue.toLowerCase().startsWith(targetValue.toLowerCase());
          case 'ends_with':
            return vehicleValue.toLowerCase().endsWith(targetValue.toLowerCase());
          default:
            return true;
        }
      })
    : vehicles;

  // Pagination
  const totalVehicles = filteredVehicles.length;
  const totalPages = Math.ceil(totalVehicles / VEHICLES_PER_PAGE);
  const startIndex = (currentPage - 1) * VEHICLES_PER_PAGE;
  const endIndex = startIndex + VEHICLES_PER_PAGE;
  const paginatedVehicles = filteredVehicles.slice(startIndex, endIndex);

  // Reset to page 1 when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [locationFilterValue, locationFilterField, locationFilterOperator, locationFilterEnabled]);

  const isLoading = loadingVehicles || loadingMappings;

  return (
    <>
      <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle>Vehicles</CardTitle>
            <CardDescription>
              {locationFilterEnabled && locationFilterField && locationFilterValue ? (
                <span>
                  Showing {startIndex + 1}-{Math.min(endIndex, totalVehicles)} of {totalVehicles} filtered vehicles 
                  (out of {vehicles.length} total, filtered by {locationFilterField}: {locationFilterValue})
                </span>
              ) : (
                <span>
                  Showing {startIndex + 1}-{Math.min(endIndex, totalVehicles)} of {vehicles.length} vehicles 
                  ({visibleColumns.length} of {allOrderedFields.length} columns visible)
                </span>
              )}
            </CardDescription>
          </div>
          
          <Popover open={showColumnSelector} onOpenChange={setShowColumnSelector}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" data-testid="button-column-selector">
                <Settings className="h-4 w-4 mr-2" />
                Columns
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80" align="end" data-testid="popover-column-selector">
              <div className="space-y-4">
                <div>
                  <h4 className="font-medium mb-2">Core Fields</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {orderedCoreFields.map(field => (
                      <label key={field} className="flex items-center gap-2 cursor-pointer hover-elevate p-2 rounded">
                        <input
                          type="checkbox"
                          checked={visibleColumns.includes(field)}
                          onChange={() => toggleColumn(field)}
                          className="h-4 w-4"
                          data-testid={`checkbox-column-${field}`}
                        />
                        <span className="text-sm">{formatFieldName(field)}</span>
                      </label>
                    ))}
                  </div>
                </div>
                
                {orderedExtendedFields.length > 0 && (
                  <div>
                    <h4 className="font-medium mb-2">Extended Fields</h4>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {orderedExtendedFields.map(field => (
                        <label key={field} className="flex items-center gap-2 cursor-pointer hover-elevate p-2 rounded">
                          <input
                            type="checkbox"
                            checked={visibleColumns.includes(field)}
                            onChange={() => toggleColumn(field)}
                            className="h-4 w-4"
                            data-testid={`checkbox-column-${field}`}
                          />
                          <span className="text-sm">{formatFieldName(field)}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                
                <div className="flex gap-2 pt-2 border-t">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setVisibleColumns(allOrderedFields)}
                    className="flex-1"
                    data-testid="button-select-all-columns"
                  >
                    Select All
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setVisibleColumns(orderedCoreFields.slice(0, 8))}
                    className="flex-1"
                    data-testid="button-reset-columns"
                  >
                    Reset
                  </Button>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-center py-8">
            <p className="text-muted-foreground">Loading vehicles...</p>
          </div>
        ) : filteredVehicles.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-muted-foreground">No vehicles found</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto border rounded-lg">
              <Table>
                <TableHeader>
                  <TableRow>
                    {mappedFields.map(field => (
                      <TableHead key={field} className="whitespace-nowrap min-w-[120px]">
                        {formatFieldName(field)}
                      </TableHead>
                    ))}
                    <TableHead className="whitespace-nowrap w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedVehicles.map((vehicle: any) => (
                    <TableRow key={vehicle.id} data-testid={`vehicle-row-${vehicle.id}`}>
                      {mappedFields.map(field => {
                        const cellValue = formatCellValue(vehicle[field]);
                        const truncated = truncateText(cellValue, 50);
                        
                        return (
                          <TableCell key={field} className="max-w-[200px]">
                            {field === 'imageUrls' ? (
                              vehicle.imageUrls && Array.isArray(vehicle.imageUrls) && vehicle.imageUrls.length > 0 ? (
                                <div className="flex gap-2 flex-wrap">
                                  {vehicle.imageUrls.slice(0, 3).map((url: string, idx: number) => (
                                    <div key={idx} className="w-16 h-12 overflow-hidden rounded border">
                                      <img 
                                        src={url} 
                                        alt={`${vehicle.title || 'Vehicle'} ${idx + 1}`}
                                        className="w-full h-full object-cover"
                                        data-testid={`img-vehicle-${vehicle.id}-${idx}`}
                                      />
                                    </div>
                                  ))}
                                  {vehicle.imageUrls.length > 3 && (
                                    <div className="w-16 h-12 flex items-center justify-center bg-muted rounded border text-xs text-muted-foreground">
                                      +{vehicle.imageUrls.length - 3}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="text-xs text-muted-foreground">No images</div>
                              )
                            ) : field === 'advertisedPrice' || field === 'retailPrice' ? (
                              vehicle[field] ? `$${Number(vehicle[field]).toLocaleString()}` : '-'
                            ) : field === 'year' ? (
                              vehicle[field] ? String(vehicle[field]) : '-'
                            ) : field === 'status' ? (
                              <Badge 
                                variant={vehicle.status === 'In Stock' ? 'default' : 'secondary'}
                                data-testid={`vehicle-status-${vehicle.id}`}
                              >
                                {vehicle.status}
                              </Badge>
                            ) : truncated.isTruncated ? (
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <span className="cursor-help">{truncated.display}</span>
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-xs">
                                    <p className="whitespace-pre-wrap break-words">{truncated.full}</p>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            ) : (
                              cellValue
                            )}
                          </TableCell>
                        );
                      })}
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedVehicle(vehicle);
                            setShowDetailDialog(true);
                          }}
                          data-testid={`button-view-detail-${vehicle.id}`}
                        >
                          <Maximize2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between mt-4">
                <div className="text-sm text-muted-foreground">
                  Page {currentPage} of {totalPages}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                    data-testid="button-page-first"
                  >
                    First
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    data-testid="button-page-prev"
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages}
                    data-testid="button-page-next"
                  >
                    Next
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={currentPage === totalPages}
                    data-testid="button-page-last"
                  >
                    Last
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>

    {/* Vehicle Detail Dialog */}
    <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {selectedVehicle?.title || 'Vehicle Details'}
          </DialogTitle>
          <DialogDescription>
            Complete record data from feed import
          </DialogDescription>
        </DialogHeader>
        
        {selectedVehicle && (
          <div className="space-y-6">
            {/* Images */}
            {selectedVehicle.imageUrls && Array.isArray(selectedVehicle.imageUrls) && selectedVehicle.imageUrls.length > 0 && (
              <div>
                <h3 className="font-medium mb-3">Images</h3>
                <div className="grid grid-cols-3 gap-3">
                  {selectedVehicle.imageUrls.map((url: string, idx: number) => (
                    <img 
                      key={idx}
                      src={url} 
                      alt={`${selectedVehicle.title || 'Vehicle'} ${idx + 1}`}
                      className="w-full h-32 object-cover rounded border"
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Core Fields */}
            <div>
              <h3 className="font-medium mb-3">Core Fields</h3>
              <div className="grid grid-cols-2 gap-4">
                {orderedCoreFields
                  .filter(field => field !== 'imageUrls')
                  .map(field => {
                    const value = selectedVehicle[field];
                    const displayValue = field === 'advertisedPrice' || field === 'retailPrice'
                      ? value ? `$${Number(value).toLocaleString()}` : '-'
                      : field === 'year'
                      ? value ? String(value) : '-'
                      : formatCellValue(value);
                    
                    return (
                      <div key={field} className="space-y-1">
                        <div className="text-sm font-medium text-muted-foreground">
                          {formatFieldName(field)}
                        </div>
                        <div className="text-sm">
                          {field === 'status' && value ? (
                            <Badge variant={value === 'In Stock' ? 'default' : 'secondary'}>
                              {value}
                            </Badge>
                          ) : (
                            displayValue
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Extended Fields */}
            {orderedExtendedFields.length > 0 && (
              <div>
                <h3 className="font-medium mb-3">Extended Fields</h3>
                <div className="grid grid-cols-2 gap-4">
                  {orderedExtendedFields.map(field => {
                    const value = selectedVehicle[field];
                    const displayValue = formatCellValue(value);
                    
                    return (
                      <div key={field} className="space-y-1">
                        <div className="text-sm font-medium text-muted-foreground">
                          {formatFieldName(field)}
                        </div>
                        <div className="text-sm break-words">
                          {displayValue}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Raw Data Section (collapsed by default) */}
            <details className="border rounded-lg p-4">
              <summary className="font-medium cursor-pointer">Raw Data (JSON)</summary>
              <pre className="mt-3 text-xs bg-muted p-3 rounded overflow-x-auto">
                {JSON.stringify(selectedVehicle, null, 2)}
              </pre>
            </details>
          </div>
        )}
      </DialogContent>
    </Dialog>

    </>
  );
}
