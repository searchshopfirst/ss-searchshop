import { useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useUser } from "@/hooks/use-user";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Link, useLocation } from "wouter";
import { 
  Heart, 
  Search, 
  Mail, 
  Settings, 
  Trash2, 
  Bell, 
  BellOff,
  Eye,
  Calendar,
  DollarSign,
  MapPin,
  Phone
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import VehicleCard from "@/components/VehicleCard";
import { AccountPageSkeleton } from "@/components/Skeletons";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import type { Vehicle, SavedVehicle, SavedSearch, Lead, User } from "@/lib/db/schema";

// Extended types for API responses with relations
interface SavedVehicleWithVehicle extends SavedVehicle {
  vehicle: Vehicle;
}

interface SavedSearchWithFilters extends SavedSearch {
  filters: string;
}

interface LeadWithDetails extends Lead {
  vehicleId: string;
  message?: string;
}

interface ViewingHistoryItem {
  id: string;
  vehicle: Vehicle;
  viewedAt: string;
}

interface SearchFilters {
  [key: string]: string | string[] | number | boolean | undefined;
}

export default function Account() {
  const { user, isLoading: userLoading } = useUser();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  // Redirect to login if not authenticated
  if (!userLoading && !user) {
    setLocation("/login");
    return null;
  }

  if (userLoading) {
    return (
      <div className="container mx-auto px-4 pb-6 pt-20 max-w-7xl">
        <AccountPageSkeleton />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 pb-6 pt-20 max-w-7xl">
      {/* Page Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2" data-testid="text-account-title">My Account</h1>
        <p className="text-muted-foreground">
          Manage your saved vehicles, searches, leads, and account settings.
        </p>
      </div>

      <Tabs defaultValue="saved-vehicles" className="w-full">
        <div className="mb-8 overflow-x-auto">
          <TabsList className="inline-flex w-full min-w-max md:grid md:grid-cols-5" data-testid="tabs-account">
            <TabsTrigger value="saved-vehicles" data-testid="tab-saved-vehicles" className="flex-shrink-0">
              <Heart className="w-4 h-4 mr-2" />
              Saved Vehicles
            </TabsTrigger>
            <TabsTrigger value="saved-searches" data-testid="tab-saved-searches" className="flex-shrink-0">
              <Search className="w-4 h-4 mr-2" />
              Saved Searches
            </TabsTrigger>
            <TabsTrigger value="my-leads" data-testid="tab-my-leads" className="flex-shrink-0">
              <Mail className="w-4 h-4 mr-2" />
              My Leads
            </TabsTrigger>
            <TabsTrigger value="viewing-history" data-testid="tab-viewing-history" className="flex-shrink-0">
              <Eye className="w-4 h-4 mr-2" />
              History
            </TabsTrigger>
            <TabsTrigger value="settings" data-testid="tab-settings" className="flex-shrink-0">
              <Settings className="w-4 h-4 mr-2" />
              Settings
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Saved Vehicles Tab */}
        <TabsContent value="saved-vehicles">
          <SavedVehiclesTab userId={user!.id} />
        </TabsContent>

        {/* Saved Searches Tab */}
        <TabsContent value="saved-searches">
          <SavedSearchesTab userId={user!.id} />
        </TabsContent>

        {/* My Leads Tab */}
        <TabsContent value="my-leads">
          <MyLeadsTab userId={user!.id} />
        </TabsContent>

        {/* Viewing History Tab */}
        <TabsContent value="viewing-history">
          <ViewingHistoryTab userId={user!.id} />
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings">
          <SettingsTab user={user!} />
        </TabsContent>
      </Tabs>
      <Footer />
    </div>
  );
}

// Saved Vehicles Tab Component
function SavedVehiclesTab({ userId }: { userId: string }) {
  const { toast } = useToast();

  const { data, isLoading } = useQuery<{ savedVehicles: SavedVehicleWithVehicle[] }>({
    queryKey: ["/api/user/saved-vehicles"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (savedVehicleId: string) => {
      return await apiRequest("DELETE", `/api/user/saved-vehicles/${savedVehicleId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/saved-vehicles"] });
      toast({
        title: "Vehicle removed",
        description: "Vehicle has been removed from your saved list.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to remove vehicle. Please try again.",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return <div className="text-center py-6">Loading saved vehicles...</div>;
  }

  const savedVehicles = data?.savedVehicles || [];

  if (savedVehicles.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Heart className="w-16 h-16 text-muted-foreground mb-4" />
          <h3 className="text-xl font-semibold mb-2">No saved vehicles yet</h3>
          <p className="text-muted-foreground mb-4 text-center max-w-md">
            Start saving your favorite vehicles by clicking the heart icon on any listing.
          </p>
          <Link href="/">
            <Button data-testid="button-browse-vehicles">Browse Vehicles</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold mb-1"data-testid="text-saved-count">
          Saved Vehicles ({savedVehicles.length})
        </h2>
        <p className="text-sm text-muted-foreground">
          Your favorite vehicles all in one place
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {savedVehicles.map((saved: SavedVehicleWithVehicle) => (
          <div key={saved.id} className="relative">
            <VehicleCard {...saved.vehicle} />
            <div className="mt-2 flex items-center justify-between">
              {saved.notes && (
                <p className="text-sm text-muted-foreground italic">
                  Note: {saved.notes}
                </p>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => deleteMutation.mutate(saved.id)}
                disabled={deleteMutation.isPending}
                className="ml-auto"
                data-testid={`button-remove-${saved.id}`}
              >
                <Trash2 className="w-4 h-4 mr-1" />
                Remove
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Saved Searches Tab Component
function SavedSearchesTab({ userId }: { userId: string }) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const { data, isLoading } = useQuery<{ savedSearches: SavedSearchWithFilters[] }>({
    queryKey: ["/api/user/saved-searches"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (searchId: string) => {
      return await apiRequest("DELETE", `/api/user/saved-searches/${searchId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/saved-searches"] });
      toast({
        title: "Search deleted",
        description: "Saved search has been removed.",
      });
    },
  });

  const toggleNotificationsMutation = useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      return await apiRequest("PATCH", `/api/user/saved-searches/${id}`, {
        notificationsEnabled: enabled,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/saved-searches"] });
      toast({
        title: "Notifications updated",
        description: "Your notification preferences have been saved.",
      });
    },
  });

  if (isLoading) {
    return <div className="text-center py-6">Loading saved searches...</div>;
  }

  const savedSearches = data?.savedSearches || [];

  if (savedSearches.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Search className="w-16 h-16 text-muted-foreground mb-4" />
          <h3 className="text-xl font-semibold mb-2">No saved searches yet</h3>
          <p className="text-muted-foreground mb-4 text-center max-w-md">
            Save your search criteria to quickly find vehicles matching your preferences.
          </p>
          <Link href="/">
            <Button data-testid="button-start-searching">Start Searching</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold mb-1" data-testid="text-saved-searches-count">
          Saved Searches ({savedSearches.length})
        </h2>
        <p className="text-sm text-muted-foreground">
          Quick access to your favorite search filters
        </p>
      </div>

      <div className="space-y-4">
        {savedSearches.map((search: SavedSearchWithFilters) => {
          const filters: SearchFilters = JSON.parse(search.filters);
          
          return (
            <Card key={search.id} className="hover-elevate">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg">{search.name}</CardTitle>
                    <CardDescription>
                      Saved {formatDistanceToNow(new Date(search.createdAt))} ago
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        toggleNotificationsMutation.mutate({
                          id: search.id,
                          enabled: !search.notificationsEnabled,
                        })
                      }
                      data-testid={`button-toggle-notifications-${search.id}`}
                    >
                      {search.notificationsEnabled ? (
                        <Bell className="w-4 h-4" />
                      ) : (
                        <BellOff className="w-4 h-4" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteMutation.mutate(search.id)}
                      data-testid={`button-delete-search-${search.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2 mb-4">
                  {Object.entries(filters).map(([key, value]) => {
                    if (value && value !== "" && value !== "all") {
                      return (
                        <Badge key={key} variant="secondary">
                          {key}: {Array.isArray(value) ? value.join(", ") : String(value)}
                        </Badge>
                      );
                    }
                    return null;
                  })}
                </div>
                <Button
                  onClick={() => {
                    const params = new URLSearchParams(filters).toString();
                    setLocation(`/search?${params}`);
                  }}
                  data-testid={`button-run-search-${search.id}`}
                >
                  <Search className="w-4 h-4 mr-2" />
                  Run This Search
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// My Leads Tab Component
function MyLeadsTab({ userId }: { userId: string }) {
  const { data, isLoading } = useQuery<{ leads: LeadWithDetails[] }>({
    queryKey: ["/api/user/leads"],
  });

  if (isLoading) {
    return <div className="text-center py-6">Loading your leads...</div>;
  }

  const leads = data?.leads || [];

  if (leads.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Mail className="w-16 h-16 text-muted-foreground mb-4" />
          <h3 className="text-xl font-semibold mb-2">No leads submitted yet</h3>
          <p className="text-muted-foreground mb-4 text-center max-w-md">
            When you contact dealers about vehicles, your inquiries will appear here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold mb-1" data-testid="text-leads-count">
          My Leads ({leads.length})
        </h2>
        <p className="text-sm text-muted-foreground">
          Track your vehicle inquiries and dealer communications
        </p>
      </div>

      <div className="space-y-4">
        {leads.map((lead: LeadWithDetails) => (
          <Card key={lead.id}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-lg">
                    {lead.leadType.replace(/_/g, " ").replace(/\b\w/g, (l: string) => l.toUpperCase())}
                  </CardTitle>
                  <CardDescription>
                    Submitted {formatDistanceToNow(new Date(lead.createdAt))} ago
                  </CardDescription>
                </div>
                <Badge variant={lead.status === "new" ? "default" : "secondary"}>
                  {lead.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center text-sm">
                  <Calendar className="w-4 h-4 mr-2 text-muted-foreground" />
                  <span className="text-muted-foreground">Vehicle ID:</span>
                  <span className="ml-2">{lead.vehicleId}</span>
                </div>
                {lead.message && (
                  <div className="mt-4">
                    <p className="text-sm font-medium mb-1">Your Message:</p>
                    <p className="text-sm text-muted-foreground">{lead.message}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// Viewing History Tab Component
function ViewingHistoryTab({ userId }: { userId: string }) {
  const { data, isLoading } = useQuery<{ viewingHistory: ViewingHistoryItem[] }>({
    queryKey: ["/api/user/viewing-history"],
  });

  if (isLoading) {
    return <div className="text-center py-6">Loading viewing history...</div>;
  }

  const viewingHistory = data?.viewingHistory || [];

  if (viewingHistory.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Eye className="w-16 h-16 text-muted-foreground mb-4" />
          <h3 className="text-xl font-semibold mb-2">No viewing history yet</h3>
          <p className="text-muted-foreground mb-4 text-center max-w-md">
            Your recently viewed vehicles will appear here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-semibold mb-1" data-testid="text-history-count">
          Recently Viewed ({viewingHistory.length})
        </h2>
        <p className="text-sm text-muted-foreground">
          Vehicles you've looked at recently
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {viewingHistory.map((history: ViewingHistoryItem) => (
          <div key={history.id}>
            <VehicleCard {...history.vehicle} />
            <p className="text-xs text-muted-foreground mt-2">
              Viewed {formatDistanceToNow(new Date(history.viewedAt))} ago
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

// Settings Tab Component
function SettingsTab({ user }: { user: User }) {
  const { toast } = useToast();

  const updateMutation = useMutation({
    mutationFn: async (data: { username?: string; email?: string }) => {
      return await apiRequest("PATCH", "/api/user/profile", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      toast({
        title: "Profile updated",
        description: "Your profile information has been saved.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update profile. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    updateMutation.mutate({
      username: formData.get("username") as string,
      email: formData.get("email") as string,
    });
  };

  return (
    <div className="max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>Account Settings</CardTitle>
          <CardDescription>
            Manage your account information and preferences
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                name="username"
                defaultValue={user.username}
                required
                data-testid="input-username"
              />
            </div>

            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                defaultValue={user.email}
                required
                data-testid="input-email"
              />
            </div>

            <div>
              <Label>Account Type</Label>
              <Badge variant="secondary" className="mt-2">
                {user.role}
              </Badge>
            </div>

            <Separator />

            <Button
              type="submit"
              disabled={updateMutation.isPending}
              data-testid="button-save-settings"
            >
              {updateMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </form>
        </CardContent>
      </Card>
      <Footer />
      <BackToTop />
    </div>
  );
}
