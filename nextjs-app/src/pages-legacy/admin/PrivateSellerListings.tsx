import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  CheckCircle, 
  XCircle, 
  Eye, 
  Clock, 
  PackageOpen,
  Mail,
  Phone,
  MapPin,
  DollarSign,
  FileText,
  Calendar
} from "lucide-react";

interface PrivateSellerListing {
  id: string;
  userId: string;
  packageTier: string;
  dealerExchangeAccess: boolean;
  status: string;
  paidAmount: number;
  paidAt: string;
  year: number;
  make: string;
  model: string;
  rvType: string;
  condition: string;
  vin: string | null;
  mileage: number;
  length: number | null;
  sleeps: number | null;
  floorplan: string | null;
  price: number;
  title: string;
  description: string;
  features: string[];
  primaryImageUrl: string | null;
  videoUrl: string | null;
  city: string;
  state: string;
  zipcode: string;
  sellerPhone: string | null;
  sellerEmail: string;
  preferredContact: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  adminNotes: string | null;
  rejectionReason: string | null;
  createdAt: string;
  expiresAt: string;
}

const packageConfig: Record<string, { name: string; color: string }> = {
  starter: { name: "Starter", color: "bg-gray-500" },
  premium: { name: "Premium", color: "bg-blue-500" },
  pro: { name: "Pro", color: "bg-purple-500" },
  elite: { name: "Elite", color: "bg-amber-500" },
};

export default function PrivateSellerListings() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("pending");
  const [selectedListing, setSelectedListing] = useState<PrivateSellerListing | null>(null);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [reviewAction, setReviewAction] = useState<"approve" | "reject">("approve");
  const [adminNotes, setAdminNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  // Fetch all private seller listings (admin only)
  const { data: allListings = [], isLoading } = useQuery<PrivateSellerListing[]>({
    queryKey: ['/api/admin/private-seller-listings'],
  });

  // Approve listing mutation
  const approveMutation = useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes: string }) => {
      const response = await apiRequest("POST", `/api/admin/private-seller-listings/${id}/approve`, {
        adminNotes: notes,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/private-seller-listings'] });
      toast({
        title: "Listing Approved",
        description: "The listing has been approved and is now live.",
      });
      setReviewDialogOpen(false);
      setSelectedListing(null);
      setAdminNotes("");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to approve listing",
        variant: "destructive",
      });
    },
  });

  // Reject listing mutation
  const rejectMutation = useMutation({
    mutationFn: async ({ id, reason, notes }: { id: string; reason: string; notes: string }) => {
      const response = await apiRequest("POST", `/api/admin/private-seller-listings/${id}/reject`, {
        rejectionReason: reason,
        adminNotes: notes,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/private-seller-listings'] });
      toast({
        title: "Listing Rejected",
        description: "The seller has been notified of the rejection.",
      });
      setReviewDialogOpen(false);
      setSelectedListing(null);
      setAdminNotes("");
      setRejectionReason("");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to reject listing",
        variant: "destructive",
      });
    },
  });

  // Filter listings by tab
  const filteredListings = allListings.filter(listing => {
    if (activeTab === "pending") return listing.status === "pending_approval";
    if (activeTab === "approved") return ["approved", "live"].includes(listing.status);
    if (activeTab === "rejected") return listing.status === "rejected";
    return true;
  });

  const handleReview = (listing: PrivateSellerListing, action: "approve" | "reject") => {
    setSelectedListing(listing);
    setReviewAction(action);
    setReviewDialogOpen(true);
  };

  const handleSubmitReview = () => {
    if (!selectedListing) return;

    if (reviewAction === "approve") {
      approveMutation.mutate({ id: selectedListing.id, notes: adminNotes });
    } else {
      if (!rejectionReason.trim()) {
        toast({
          title: "Rejection Reason Required",
          description: "Please provide a reason for rejection.",
          variant: "destructive",
        });
        return;
      }
      rejectMutation.mutate({ 
        id: selectedListing.id, 
        reason: rejectionReason, 
        notes: adminNotes 
      });
    }
  };

  const stats = {
    pending: allListings.filter(l => l.status === "pending_approval").length,
    approved: allListings.filter(l => ["approved", "live"].includes(l.status)).length,
    rejected: allListings.filter(l => l.status === "rejected").length,
    totalRevenue: allListings.reduce((sum, l) => sum + (l.paidAmount || 0), 0),
  };

  return (
    <div className="min-h-screen bg-white dark:bg-background">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold mb-2">Private Seller Listings</h1>
          <p className="text-muted-foreground">Review and manage seller-submitted RV listings</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Review</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.pending}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Approved</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.approved}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Rejected</CardTitle>
              <XCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stats.rejected}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${stats.totalRevenue.toLocaleString()}</div>
            </CardContent>
          </Card>
        </div>

        {/* Listings Tabs */}
        <Card>
          <CardHeader>
            <CardTitle>Manage Listings</CardTitle>
            <CardDescription>Review seller submissions and take action</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="mb-4">
                <TabsTrigger value="pending" data-testid="tab-pending">
                  Pending ({stats.pending})
                </TabsTrigger>
                <TabsTrigger value="approved" data-testid="tab-approved">
                  Approved ({stats.approved})
                </TabsTrigger>
                <TabsTrigger value="rejected" data-testid="tab-rejected">
                  Rejected ({stats.rejected})
                </TabsTrigger>
              </TabsList>

              <TabsContent value={activeTab} className="space-y-4">
                {isLoading ? (
                  <div className="text-center py-12 text-muted-foreground">
                    Loading listings...
                  </div>
                ) : filteredListings.length === 0 ? (
                  <div className="text-center py-12">
                    <PackageOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-semibold mb-2">No {activeTab} listings</h3>
                  </div>
                ) : (
                  filteredListings.map((listing) => {
                    const packageInfo = packageConfig[listing.packageTier] || packageConfig.starter;

                    return (
                      <Card key={listing.id} data-testid={`listing-card-${listing.id}`}>
                        <CardContent className="pt-6">
                          <div className="space-y-4">
                            {/* Header */}
                            <div className="flex items-start justify-between">
                              <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                  <h3 className="font-semibold text-lg">
                                    {listing.year} {listing.make} {listing.model}
                                  </h3>
                                  <Badge variant="outline" className={`${packageInfo.color} text-white border-0`}>
                                    {packageInfo.name}
                                  </Badge>
                                  {listing.dealerExchangeAccess && (
                                    <Badge variant="outline">Dealer Exchange</Badge>
                                  )}
                                </div>
                                <p className="text-sm text-muted-foreground">{listing.title}</p>
                              </div>
                              <div className="text-right">
                                <div className="text-2xl font-bold text-primary">
                                  ${listing.price.toLocaleString()}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  Paid: ${listing.paidAmount}
                                </div>
                              </div>
                            </div>

                            {/* Vehicle Details */}
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                              <div>
                                <span className="text-muted-foreground">Type:</span>
                                <span className="ml-2 font-medium">{listing.rvType || "N/A"}</span>
                              </div>
                              <div>
                                <span className="text-muted-foreground">Condition:</span>
                                <span className="ml-2 font-medium capitalize">{listing.condition}</span>
                              </div>
                              <div>
                                <span className="text-muted-foreground">Mileage:</span>
                                <span className="ml-2 font-medium">{listing.mileage.toLocaleString()} mi</span>
                              </div>
                              <div>
                                <span className="text-muted-foreground">Length:</span>
                                <span className="ml-2 font-medium">{listing.length || "N/A"} ft</span>
                              </div>
                            </div>

                            {/* Description */}
                            <div>
                              <Label className="text-xs text-muted-foreground">Description</Label>
                              <p className="text-sm mt-1 line-clamp-2">{listing.description}</p>
                            </div>

                            {/* Features */}
                            {listing.features && listing.features.length > 0 && (
                              <div>
                                <Label className="text-xs text-muted-foreground">Features</Label>
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {listing.features.slice(0, 5).map((feature, idx) => (
                                    <Badge key={idx} variant="secondary" className="text-xs">
                                      {feature}
                                    </Badge>
                                  ))}
                                  {listing.features.length > 5 && (
                                    <Badge variant="secondary" className="text-xs">
                                      +{listing.features.length - 5} more
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Seller Contact */}
                            <div className="flex items-center gap-6 text-sm">
                              <div className="flex items-center gap-2 text-muted-foreground">
                                <Mail className="w-4 h-4" />
                                <span>{listing.sellerEmail}</span>
                              </div>
                              {listing.sellerPhone && (
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <Phone className="w-4 h-4" />
                                  <span>{listing.sellerPhone}</span>
                                </div>
                              )}
                              <div className="flex items-center gap-2 text-muted-foreground">
                                <MapPin className="w-4 h-4" />
                                <span>{listing.city}, {listing.state} {listing.zipcode}</span>
                              </div>
                            </div>

                            {/* Admin Notes (if any) */}
                            {listing.adminNotes && (
                              <div className="bg-muted p-3 rounded-md">
                                <Label className="text-xs">Admin Notes</Label>
                                <p className="text-sm mt-1">{listing.adminNotes}</p>
                              </div>
                            )}

                            {/* Rejection Reason */}
                            {listing.rejectionReason && (
                              <div className="bg-destructive/10 border border-destructive/20 p-3 rounded-md">
                                <Label className="text-xs text-destructive">Rejection Reason</Label>
                                <p className="text-sm mt-1">{listing.rejectionReason}</p>
                              </div>
                            )}

                            {/* Dates */}
                            <div className="flex items-center gap-4 text-xs text-muted-foreground">
                              <div className="flex items-center gap-1">
                                <Calendar className="w-3 h-3" />
                                <span>Submitted {new Date(listing.createdAt).toLocaleDateString()}</span>
                              </div>
                              <span>•</span>
                              <span>Paid {new Date(listing.paidAt).toLocaleDateString()}</span>
                              {listing.reviewedAt && (
                                <>
                                  <span>•</span>
                                  <span>Reviewed {new Date(listing.reviewedAt).toLocaleDateString()}</span>
                                </>
                              )}
                            </div>

                            {/* Actions */}
                            {listing.status === "pending_approval" && (
                              <div className="flex gap-2 pt-4 border-t">
                                <Button
                                  variant="default"
                                  onClick={() => handleReview(listing, "approve")}
                                  data-testid={`button-approve-${listing.id}`}
                                >
                                  <CheckCircle className="w-4 h-4 mr-2" />
                                  Approve Listing
                                </Button>
                                <Button
                                  variant="destructive"
                                  onClick={() => handleReview(listing, "reject")}
                                  data-testid={`button-reject-${listing.id}`}
                                >
                                  <XCircle className="w-4 h-4 mr-2" />
                                  Reject Listing
                                </Button>
                              </div>
                            )}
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
      </div>

      {/* Review Dialog */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {reviewAction === "approve" ? "Approve Listing" : "Reject Listing"}
            </DialogTitle>
            <DialogDescription>
              {selectedListing && `${selectedListing.year} ${selectedListing.make} ${selectedListing.model}`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {reviewAction === "reject" && (
              <div>
                <Label htmlFor="rejection-reason">Rejection Reason *</Label>
                <Textarea
                  id="rejection-reason"
                  placeholder="Explain why this listing is being rejected (visible to seller)"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  className="mt-1"
                  data-testid="input-rejection-reason"
                />
              </div>
            )}

            <div>
              <Label htmlFor="admin-notes">Internal Notes (Optional)</Label>
              <Textarea
                id="admin-notes"
                placeholder="Add any internal notes about this review (not visible to seller)"
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                className="mt-1"
                data-testid="input-admin-notes"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={reviewAction === "approve" ? "default" : "destructive"}
              onClick={handleSubmitReview}
              disabled={approveMutation.isPending || rejectMutation.isPending}
              data-testid="button-confirm-review"
            >
              {approveMutation.isPending || rejectMutation.isPending ? "Processing..." : 
                reviewAction === "approve" ? "Approve" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
