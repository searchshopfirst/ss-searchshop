"use client";

import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "@/lib/router-adapter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  PackageOpen, 
  Plus, 
  Eye, 
  Heart, 
  MessageSquare, 
  Clock, 
  CheckCircle, 
  XCircle, 
  AlertCircle,
  DollarSign,
  Calendar,
  TrendingUp
} from "lucide-react";
import Footer from "@/components/Footer";

interface PrivateSellerListing {
  id: string;
  packageTier: string;
  dealerExchangeAccess: boolean;
  status: string;
  year: number;
  make: string;
  model: string;
  vehicleType: string;
  vertical?: string;
  price: number;
  title: string;
  city: string;
  state: string;
  views: number;
  saves: number;
  inquiries: number;
  createdAt: string;
  publishedAt: string | null;
  expiresAt: string;
  rejectionReason: string | null;
}

const statusConfig: Record<string, { 
  label: string; 
  icon: typeof Clock; 
  variant: "default" | "secondary" | "destructive" | "outline";
  color: string;
}> = {
  draft: { label: "Draft", icon: Clock, variant: "secondary", color: "text-muted-foreground" },
  pending_payment: { label: "Pending Payment", icon: Clock, variant: "outline", color: "text-yellow-600" },
  pending_approval: { label: "Pending Approval", icon: AlertCircle, variant: "outline", color: "text-blue-600" },
  approved: { label: "Approved", icon: CheckCircle, variant: "default", color: "text-green-600" },
  live: { label: "Live", icon: CheckCircle, variant: "default", color: "text-green-600" },
  rejected: { label: "Rejected", icon: XCircle, variant: "destructive", color: "text-red-600" },
  expired: { label: "Expired", icon: Clock, variant: "secondary", color: "text-muted-foreground" },
  sold: { label: "Sold", icon: CheckCircle, variant: "secondary", color: "text-green-600" },
};

const packageConfig: Record<string, { name: string; color: string }> = {
  starter: { name: "Starter", color: "bg-gray-500" },
  premium: { name: "Premium", color: "bg-blue-500" },
  pro: { name: "Pro", color: "bg-purple-500" },
  elite: { name: "Elite", color: "bg-amber-500" },
};

export default function SellerDashboard() {
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState("all");

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  // Fetch user's listings
  const { data: listings = [], isLoading } = useQuery<PrivateSellerListing[]>({
    queryKey: ['/api/private-seller-listings'],
  });

  // Calculate stats
  const stats = {
    total: listings.length,
    live: listings.filter(l => l.status === 'live').length,
    pending: listings.filter(l => l.status === 'pending_approval').length,
    totalViews: listings.reduce((sum, l) => sum + (l.views || 0), 0),
    totalSaves: listings.reduce((sum, l) => sum + (l.saves || 0), 0),
    totalInquiries: listings.reduce((sum, l) => sum + (l.inquiries || 0), 0),
  };

  // Filter listings by tab
  const filteredListings = listings.filter(listing => {
    if (activeTab === "all") return true;
    if (activeTab === "active") return ["live", "approved"].includes(listing.status);
    if (activeTab === "pending") return listing.status === "pending_approval";
    if (activeTab === "expired") return ["expired", "sold"].includes(listing.status);
    return true;
  });

  const getStatusBadge = (status: string) => {
    const config = statusConfig[status] || statusConfig.draft;
    const Icon = config.icon;
    
    return (
      <Badge variant={config.variant} className="gap-1">
        <Icon className="w-3 h-3" />
        {config.label}
      </Badge>
    );
  };

  const getDaysRemaining = (expiresAt: string) => {
    const now = new Date();
    const expires = new Date(expiresAt);
    const diff = Math.ceil((expires.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diff;
  };

  return (
    <div className="min-h-screen bg-white dark:bg-background">
      {/* Header */}
      <div className="border-b bg-white">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">Seller Dashboard</h1>
              <p className="text-muted-foreground mt-1">Manage your vehicle listings and track performance</p>
            </div>
            <Button 
              onClick={() => setLocation("/sell")} 
              size="lg"
              data-testid="button-create-listing"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create New Listing
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Listings</CardTitle>
              <PackageOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.total}</div>
              <p className="text-xs text-muted-foreground">
                {stats.live} live, {stats.pending} pending
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Views</CardTitle>
              <Eye className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalViews.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">
                Across all listings
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Engagement</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.totalInquiries + stats.totalSaves}</div>
              <p className="text-xs text-muted-foreground">
                {stats.totalSaves} saves, {stats.totalInquiries} inquiries
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Listings */}
        <Card>
          <CardHeader>
            <CardTitle>Your Listings</CardTitle>
            <CardDescription>View and manage all your vehicle listings</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="mb-4">
                <TabsTrigger value="all" data-testid="tab-all">
                  All ({listings.length})
                </TabsTrigger>
                <TabsTrigger value="active" data-testid="tab-active">
                  Active ({listings.filter(l => ["live", "approved"].includes(l.status)).length})
                </TabsTrigger>
                <TabsTrigger value="pending" data-testid="tab-pending">
                  Pending ({listings.filter(l => l.status === "pending_approval").length})
                </TabsTrigger>
                <TabsTrigger value="expired" data-testid="tab-expired">
                  Expired ({listings.filter(l => ["expired", "sold"].includes(l.status)).length})
                </TabsTrigger>
              </TabsList>

              <TabsContent value={activeTab} className="space-y-4">
                {isLoading ? (
                  <div className="text-center py-12 text-muted-foreground">
                    Loading your listings...
                  </div>
                ) : filteredListings.length === 0 ? (
                  <div className="text-center py-12">
                    <PackageOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No listings found</h3>
                    <p className="text-muted-foreground mb-4">
                      {activeTab === "all" 
                        ? "You haven't created any listings yet."
                        : `No ${activeTab} listings.`}
                    </p>
                    {activeTab === "all" && (
                      <Button onClick={() => setLocation("/sell")} data-testid="button-create-first-listing">
                        <Plus className="w-4 h-4 mr-2" />
                        Create Your First Listing
                      </Button>
                    )}
                  </div>
                ) : (
                  filteredListings.map((listing) => {
                    const daysRemaining = getDaysRemaining(listing.expiresAt);
                    const packageInfo = packageConfig[listing.packageTier] || packageConfig.starter;

                    return (
                      <Card key={listing.id} className="hover-elevate" data-testid={`listing-card-${listing.id}`}>
                        <CardContent className="pt-6">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                              {/* Title and Status */}
                              <div className="flex items-start gap-3 mb-3">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-1">
                                    <h3 className="font-semibold text-lg">
                                      {listing.year} {listing.make} {listing.model}
                                    </h3>
                                    {getStatusBadge(listing.status)}
                                  </div>
                                  <p className="text-sm text-muted-foreground">{listing.title}</p>
                                </div>
                                <div className="text-right">
                                  <div className="text-2xl font-bold text-primary">
                                    ${listing.price.toLocaleString()}
                                  </div>
                                </div>
                              </div>

                              {/* Package and Details */}
                              <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground mb-3">
                                <Badge variant="outline" className={`${packageInfo.color} text-white border-0`}>
                                  {packageInfo.name} Package
                                </Badge>
                                {listing.dealerExchangeAccess && (
                                  <Badge variant="outline">
                                    Dealer Exchange
                                  </Badge>
                                )}
                                <span className="flex items-center gap-1">
                                  <DollarSign className="w-3 h-3" />
                                  {listing.vehicleType}
                                </span>
                                <span>•</span>
                                <span>{listing.city}, {listing.state}</span>
                              </div>

                              {/* Stats */}
                              <div className="flex items-center gap-6 text-sm">
                                <div className="flex items-center gap-1 text-muted-foreground">
                                  <Eye className="w-4 h-4" />
                                  <span>{listing.views || 0} views</span>
                                </div>
                                <div className="flex items-center gap-1 text-muted-foreground">
                                  <Heart className="w-4 h-4" />
                                  <span>{listing.saves || 0} saves</span>
                                </div>
                                <div className="flex items-center gap-1 text-muted-foreground">
                                  <MessageSquare className="w-4 h-4" />
                                  <span>{listing.inquiries || 0} inquiries</span>
                                </div>
                              </div>

                              {/* Expiration Warning */}
                              {listing.status === "live" && daysRemaining <= 14 && daysRemaining > 0 && (
                                <div className="mt-3 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-md">
                                  <p className="text-sm text-yellow-700 dark:text-yellow-600 flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4" />
                                    Expires in {daysRemaining} day{daysRemaining !== 1 ? 's' : ''}
                                  </p>
                                </div>
                              )}

                              {/* Rejection Reason */}
                              {listing.status === "rejected" && listing.rejectionReason && (
                                <div className="mt-3 p-3 bg-destructive/10 border border-destructive/20 rounded-md">
                                  <p className="text-sm font-semibold text-destructive mb-1">Rejection Reason:</p>
                                  <p className="text-sm text-muted-foreground">{listing.rejectionReason}</p>
                                </div>
                              )}

                              {/* Dates */}
                              <div className="mt-3 text-xs text-muted-foreground flex items-center gap-4">
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3 h-3" />
                                  Created {new Date(listing.createdAt).toLocaleDateString()}
                                </span>
                                {listing.publishedAt && (
                                  <>
                                    <span>•</span>
                                    <span>Published {new Date(listing.publishedAt).toLocaleDateString()}</span>
                                  </>
                                )}
                                {listing.status === "live" && (
                                  <>
                                    <span>•</span>
                                    <span>Expires {new Date(listing.expiresAt).toLocaleDateString()}</span>
                                  </>
                                )}
                              </div>
                            </div>

                            {/* Actions */}
                            <div className="flex flex-col gap-2">
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => setLocation(`/seller/listings/${listing.id}`)}
                                data-testid={`button-view-listing-${listing.id}`}
                              >
                                View Details
                              </Button>
                              {listing.status === "live" && (
                                <Button 
                                  variant="outline" 
                                  size="sm"
                                  onClick={() => setLocation(`/${listing.vertical || 'rv'}/${listing.id}`)}
                                  data-testid={`button-view-public-${listing.id}`}
                                >
                                  View Public Page
                                </Button>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Help Section */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Need Help?</CardTitle>
            <CardDescription>Common questions about managing your listings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h4 className="font-semibold mb-1">How long does approval take?</h4>
              <p className="text-sm text-muted-foreground">
                Most listings are reviewed within 24-48 hours. You'll receive an email notification once your listing is approved or if changes are needed.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-1">What happens when my listing expires?</h4>
              <p className="text-sm text-muted-foreground">
                Your listing will automatically be marked as expired based on your package duration. You can renew it by purchasing a new package.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-1">How do I respond to inquiries?</h4>
              <p className="text-sm text-muted-foreground">
                Inquiries are sent directly to your email address. Respond promptly to interested buyers to increase your chances of a sale.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
      <Footer />
    </div>
  );
}
