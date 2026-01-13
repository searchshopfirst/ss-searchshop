import { useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useUser } from "@/hooks/use-user";
import { Link } from "wouter";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";
import {
  Calendar,
  Car,
  DollarSign,
  Trash2,
  Eye,
  Clock,
  CheckCircle2,
  XCircle,
  FileText,
  TrendingUp,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Deal } from "@/lib/db/schema";

export default function MyDeals() {
  const { user } = useUser();
  const { toast } = useToast();

  // Set body background for framed effect
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  // Fetch user's deals
  const { data: dealsData, isLoading } = useQuery<{ deals: any[] }>({
    queryKey: ['/api/deals'],
    enabled: !!user,
  });

  // Delete deal mutation
  const deleteDealMutation = useMutation({
    mutationFn: async (dealId: string) => {
      return await apiRequest("DELETE", `/api/deals/${dealId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/deals'] });
      toast({
        title: "Deal Deleted",
        description: "Your deal has been deleted successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete deal. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleDeleteDeal = async (dealId: string) => {
    try {
      await deleteDealMutation.mutateAsync(dealId);
    } catch (error) {
      console.error("Error deleting deal:", error);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
        return <Badge variant="secondary" className="flex items-center gap-1"><FileText className="w-3 h-3" />Draft</Badge>;
      case 'submitted':
        return <Badge variant="default" className="flex items-center gap-1 bg-blue-600"><Clock className="w-3 h-3" />Submitted</Badge>;
      case 'approved':
        return <Badge variant="default" className="flex items-center gap-1 bg-green-600"><CheckCircle2 className="w-3 h-3" />Approved</Badge>;
      case 'declined':
        return <Badge variant="destructive" className="flex items-center gap-1"><XCircle className="w-3 h-3" />Declined</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <main className="flex-1 py-6 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold mb-2">My Deals</h1>
            <p className="text-muted-foreground">
              View and manage your vehicle financing deals
            </p>
          </div>

          {!user && (
            <Card>
              <CardContent className="pt-6 text-center">
                <p className="text-muted-foreground mb-4">
                  Please sign in to view your saved deals
                </p>
                <Button asChild>
                  <Link href="/">
                    Go to Homepage
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}

          {user && isLoading && (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Card key={i}>
                  <CardHeader>
                    <Skeleton className="h-6 w-3/4" />
                  </CardHeader>
                  <CardContent>
                    <Skeleton className="h-20 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {user && !isLoading && dealsData?.deals && dealsData.deals.length === 0 && (
            <Card>
              <CardContent className="pt-6 text-center py-12">
                <Car className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-xl font-semibold mb-2">No Deals Yet</h3>
                <p className="text-muted-foreground mb-6">
                  Start building your first deal to get pre-qualified financing
                </p>
                <Button asChild>
                  <Link href="/">
                    Browse Vehicles
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}

          {user && !isLoading && dealsData?.deals && dealsData.deals.length > 0 && (
            <div className="space-y-6">
              {dealsData.deals.map((deal: any) => (
                <Card key={deal.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <CardTitle className="text-xl mb-2">
                          {deal.vehicle?.year} {deal.vehicle?.make} {deal.vehicle?.model}
                        </CardTitle>
                        <p className="text-sm text-muted-foreground">
                          {deal.vehicle?.floorplan}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {getStatusBadge(deal.status)}
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <div className="text-sm text-muted-foreground mb-1">Monthly Payment</div>
                        <div className="text-2xl font-bold text-primary">
                          ${parseFloat(deal.monthlyPayment || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {deal.loanTerm} months @ {deal.estimatedApr}% APR
                        </div>
                      </div>

                      <div>
                        <div className="text-sm text-muted-foreground mb-1">Vehicle Price</div>
                        <div className="text-lg font-semibold">
                          ${parseFloat(deal.vehiclePrice || 0).toLocaleString()}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Down: ${parseFloat(deal.downPayment || 0).toLocaleString()}
                        </div>
                      </div>

                      <div>
                        <div className="text-sm text-muted-foreground mb-1">Total Due at Signing</div>
                        <div className="text-lg font-semibold">
                          ${parseFloat(deal.totalDueAtSigning || 0).toLocaleString()}
                        </div>
                        {deal.hasTradeIn && (
                          <div className="text-xs text-green-600 mt-1">
                            Includes trade-in
                          </div>
                        )}
                      </div>
                    </div>

                    <Separator />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-muted-foreground">Dealer:</span>
                        <span className="ml-2 font-medium">{deal.dealer?.name || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Created:</span>
                        <span className="ml-2 font-medium">
                          {new Date(deal.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      {deal.submittedAt && (
                        <div>
                          <span className="text-muted-foreground">Submitted:</span>
                          <span className="ml-2 font-medium">
                            {new Date(deal.submittedAt).toLocaleDateString()}
                          </span>
                        </div>
                      )}
                    </div>

                    {(deal.extendedWarranty || deal.gapInsurance || deal.maintenancePlan) && (
                      <>
                        <Separator />
                        <div>
                          <div className="text-sm text-muted-foreground mb-2">Protection Plans</div>
                          <div className="flex flex-wrap gap-2">
                            {deal.extendedWarranty && (
                              <Badge variant="outline" className="flex items-center gap-1">
                                Extended Warranty - ${deal.warrantyMonthlyAmount}/mo
                              </Badge>
                            )}
                            {deal.gapInsurance && (
                              <Badge variant="outline" className="flex items-center gap-1">
                                GAP Insurance - ${deal.gapMonthlyAmount}/mo
                              </Badge>
                            )}
                            {deal.maintenancePlan && (
                              <Badge variant="outline" className="flex items-center gap-1">
                                Maintenance Plan - ${deal.maintenanceMonthlyAmount}/mo
                              </Badge>
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </CardContent>

                  <CardFooter className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/rv/vehicle/${deal.vehicleId}`}>
                          <Eye className="w-4 h-4 mr-1" />
                          View Vehicle
                        </Link>
                      </Button>
                    </div>

                    {deal.status === 'draft' && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            data-testid={`button-delete-deal-${deal.id}`}
                          >
                            <Trash2 className="w-4 h-4 mr-1" />
                            Delete
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Deal?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This action cannot be undone. This will permanently delete this deal.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDeleteDeal(deal.id)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
                  </CardFooter>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
      <Footer />
      <BackToTop />
    </div>
  );
}
