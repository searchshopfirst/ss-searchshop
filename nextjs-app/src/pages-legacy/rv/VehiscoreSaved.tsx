import { useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Trash2, Play, Star, Sparkles, ArrowLeft } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
import Footer from "@/components/Footer";
import BackToTop from "@/components/BackToTop";

interface SavedVehiscore {
  id: string;
  userId: string;
  name: string;
  shopType: string;
  answers: string;
  matchCount: number;
  matchSessionId: string | null;
  createdAt: string;
  updatedAt: string;
}

export default function VehiscoreSaved() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  // Fetch saved Vehiscores
  const { data: savedData, isLoading } = useQuery<{ savedVehiscores: SavedVehiscore[] }>({
    queryKey: ["/api/vehiscore/saved"],
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/vehiscore/saved/${id}`, "DELETE");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vehiscore/saved"] });
      toast({
        title: "Deleted",
        description: "Saved Vehiscore deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete saved Vehiscore",
        variant: "destructive",
      });
    },
  });

  // Re-run mutation
  const rerunMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/vehiscore/saved/${id}/rerun`, "POST");
    },
    onSuccess: (data: any, id: string) => {
      queryClient.invalidateQueries({ queryKey: ["/api/vehiscore/saved"] });
      toast({
        title: "Search Updated",
        description: `Found ${data.matchCount} current matches`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to re-run search",
        variant: "destructive",
      });
    },
  });

  const handleDelete = (id: string, name: string) => {
    if (confirm(`Delete "${name}"? This action cannot be undone.`)) {
      deleteMutation.mutate(id);
    }
  };

  const handleRerun = (id: string) => {
    rerunMutation.mutate(id);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-white dark:bg-background">
        <main className="flex-1 container max-w-screen-2xl mx-auto p-6">
          <Skeleton className="h-8 w-64 mb-6" />
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-64" />
            ))}
          </div>
        </main>
      </div>
    );
  }

  const savedVehiscores = savedData?.savedVehiscores || [];

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background">
      <main className="flex-1 container max-w-screen-2xl mx-auto p-6">
        <div className="mb-8">
          <Link href="/vehiscore">
            <Button variant="ghost" size="sm" className="mb-4" data-testid="button-back">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Vehiscore
            </Button>
          </Link>
          
          <div className="flex items-center gap-3 mb-2">
            <Star className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-bold">My Saved Vehiscores</h1>
          </div>
          <p className="text-muted-foreground">
            View and manage your saved vehicle searches
          </p>
        </div>

        {savedVehiscores.length === 0 ? (
          <Card className="max-w-md mx-auto text-center">
            <CardHeader>
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
                <Star className="w-8 h-8 text-muted-foreground" />
              </div>
              <CardTitle>No Saved Searches Yet</CardTitle>
              <CardDescription>
                Complete a Vehiscore quiz and save your results to see them here
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Link href="/vehiscore">
                <Button data-testid="button-start-quiz">
                  <Sparkles className="w-4 h-4 mr-2" />
                  Start New Vehiscore
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {savedVehiscores.map((saved) => (
              <Card key={saved.id} className="flex flex-col" data-testid={`card-saved-${saved.id}`}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <CardTitle className="text-lg" data-testid={`text-name-${saved.id}`}>
                        {saved.name}
                      </CardTitle>
                      <CardDescription className="mt-1">
                        <Badge variant="secondary" className="text-xs">
                          {saved.shopType.toUpperCase()}
                        </Badge>
                      </CardDescription>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(saved.id, saved.name)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-${saved.id}`}
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </CardHeader>

                <CardContent className="flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Current matches:</span>
                      <span className="font-semibold" data-testid={`text-count-${saved.id}`}>
                        {saved.matchCount}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Saved:</span>
                      <span>{formatDistanceToNow(new Date(saved.createdAt), { addSuffix: true })}</span>
                    </div>
                    {saved.updatedAt !== saved.createdAt && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Updated:</span>
                        <span>{formatDistanceToNow(new Date(saved.updatedAt), { addSuffix: true })}</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Button
                      className="w-full"
                      onClick={() => handleRerun(saved.id)}
                      disabled={rerunMutation.isPending}
                      data-testid={`button-rerun-${saved.id}`}
                    >
                      <Play className="w-4 h-4 mr-2" />
                      {rerunMutation.isPending ? "Updating..." : "Update Matches"}
                    </Button>
                    
                    {saved.matchSessionId && (
                      <Link href={`/vehiscore/results?sessionId=${saved.matchSessionId}`}>
                        <Button variant="outline" className="w-full" data-testid={`button-view-${saved.id}`}>
                          View Results
                        </Button>
                      </Link>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
      <Footer />
      <BackToTop />
    </div>
  );
}
