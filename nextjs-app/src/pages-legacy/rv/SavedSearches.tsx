import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Bell, BellOff, Search, Trash2, ExternalLink } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Filters } from "@/pages/Search";

interface SavedSearch {
  id: string;
  userId: string;
  name: string;
  searchCriteria: Filters;
  notificationFrequency: "instant" | "daily" | "weekly" | "never";
  currentMatchCount: number;
  lastCheckedAt: Date;
  lastNotificationSentAt: Date | null;
  createdAt: Date;
}

export default function SavedSearches() {
  const [, setLocation] = useLocation();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const { toast } = useToast();

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  const { data: savedSearches = [], isLoading } = useQuery<SavedSearch[]>({
    queryKey: ['/api/saved-searches'],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/saved-searches/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/saved-searches'] });
      toast({
        title: "Search deleted",
        description: "Your saved search has been removed.",
      });
      setDeleteId(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to delete search",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateNotificationMutation = useMutation({
    mutationFn: async ({ id, frequency }: { id: string; frequency: string }) => {
      return await apiRequest("PATCH", `/api/saved-searches/${id}`, {
        notificationFrequency: frequency,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/saved-searches'] });
      toast({
        title: "Notification settings updated",
        description: "Your email notification preferences have been saved.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update settings",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const runSearch = (criteria: Filters) => {
    // Convert filters to URL query parameters
    const params = new URLSearchParams();
    
    if (criteria.zipcode) params.set('zipcode', criteria.zipcode);
    if (criteria.distance) params.set('distance', criteria.distance);
    if (criteria.vehicleTypes?.length) params.set('vehicleTypes', criteria.vehicleTypes.join(','));
    if (criteria.makes?.length) params.set('makes', criteria.makes.join(','));
    if (criteria.models?.length) params.set('models', criteria.models.join(','));
    if (criteria.condition?.length) params.set('condition', criteria.condition.join(','));
    if (criteria.priceRange && (criteria.priceRange[0] > 0 || criteria.priceRange[1] < 500000)) {
      params.set('minPrice', criteria.priceRange[0].toString());
      params.set('maxPrice', criteria.priceRange[1].toString());
    }
    if (criteria.yearRange && (criteria.yearRange[0] > 2015 || criteria.yearRange[1] < 2024)) {
      params.set('minYear', criteria.yearRange[0].toString());
      params.set('maxYear', criteria.yearRange[1].toString());
    }
    
    setLocation(`/rv/search?${params.toString()}`);
  };

  const getFrequencyLabel = (frequency: string) => {
    switch (frequency) {
      case "instant": return "Instant alerts";
      case "daily": return "Daily digest";
      case "weekly": return "Weekly digest";
      case "never": return "No alerts";
      default: return frequency;
    }
  };

  const getFrequencyIcon = (frequency: string) => {
    return frequency === "never" ? BellOff : Bell;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="flex-1 flex items-center justify-center">
          <p className="text-muted-foreground">Loading your saved searches...</p>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <div className="flex-1 bg-muted/20">
        <div className="max-w-screen-2xl mx-auto px-4 md:px-8 py-8">
          <div className="mb-8">
            <h1 className="text-3xl md:text-4xl font-bold mb-2" data-testid="heading-saved-searches">
              My Saved Searches
            </h1>
            <p className="text-muted-foreground">
              Manage your saved searches and email notifications
            </p>
          </div>

          {savedSearches.length === 0 ? (
            <Card className="p-8 text-center" data-testid="empty-state">
              <Search className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">No saved searches yet</h2>
              <p className="text-muted-foreground mb-6">
                Save your favorite searches to get notified when new RVs match your criteria
              </p>
              <Button onClick={() => setLocation('/rv/search')} data-testid="button-start-searching">
                Start Searching
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {savedSearches.map((search) => {
                const FrequencyIcon = getFrequencyIcon(search.notificationFrequency);
                
                return (
                  <Card key={search.id} className="flex flex-col" data-testid={`saved-search-${search.id}`}>
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <CardTitle className="text-lg">{search.name}</CardTitle>
                          <CardDescription className="mt-1">
                            {search.currentMatchCount} {search.currentMatchCount === 1 ? 'match' : 'matches'} found
                          </CardDescription>
                        </div>
                        <Badge variant="secondary" className="flex items-center gap-1">
                          <FrequencyIcon className="w-3 h-3" />
                          {search.notificationFrequency === "never" ? "Saved" : "Active"}
                        </Badge>
                      </div>
                    </CardHeader>
                    
                    <CardContent className="flex-1">
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-muted-foreground">Notifications:</span>
                          <Select
                            value={search.notificationFrequency}
                            onValueChange={(value) => 
                              updateNotificationMutation.mutate({ id: search.id, frequency: value })
                            }
                          >
                            <SelectTrigger className="w-[140px] h-8 text-xs" data-testid={`select-frequency-${search.id}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="instant">Instant</SelectItem>
                              <SelectItem value="daily">Daily</SelectItem>
                              <SelectItem value="weekly">Weekly</SelectItem>
                              <SelectItem value="never">Never</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        
                        {search.lastNotificationSentAt && (
                          <div className="text-xs text-muted-foreground">
                            Last alert: {new Date(search.lastNotificationSentAt).toLocaleDateString()}
                          </div>
                        )}
                        
                        <div className="text-xs text-muted-foreground">
                          Saved: {new Date(search.createdAt).toLocaleDateString()}
                        </div>
                      </div>
                    </CardContent>
                    
                    <CardFooter className="flex gap-2">
                      <Button
                        variant="default"
                        size="sm"
                        className="flex-1"
                        onClick={() => runSearch(search.searchCriteria)}
                        data-testid={`button-run-search-${search.id}`}
                      >
                        <ExternalLink className="w-4 h-4 mr-2" />
                        View Results
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDeleteId(search.id)}
                        data-testid={`button-delete-${search.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent data-testid="dialog-delete-confirm">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete saved search?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. You will stop receiving notifications for this search.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && deleteMutation.mutate(deleteId)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Footer />
      <BackToTop />
    </div>
  );
}
