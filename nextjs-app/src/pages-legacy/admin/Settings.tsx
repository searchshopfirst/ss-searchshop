import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Save } from "lucide-react";
import { useEffect, useState } from "react";

export default function Settings() {
  const { toast } = useToast();
  const [affiliateTag, setAffiliateTag] = useState("");

  // Fetch current settings
  const { data: settings, isLoading } = useQuery<{ showSoldVehicles: boolean }>({
    queryKey: ['/api/site-settings'],
  });

  // Fetch affiliate tag from admin settings
  const { data: adminSettings } = useQuery<{ settings: { general: { amazonAffiliateTag?: string } } }>({
    queryKey: ['/api/admin/site-settings'],
  });

  // Set affiliate tag when loaded
  useEffect(() => {
    if (adminSettings?.settings?.general?.amazonAffiliateTag) {
      setAffiliateTag(adminSettings.settings.general.amazonAffiliateTag);
    }
  }, [adminSettings]);

  // Update settings mutation
  const updateMutation = useMutation({
    mutationFn: (data: { showSoldVehicles: boolean }) =>
      apiRequest("PUT", "/api/admin/site-settings", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/site-settings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/vehicles'] });
      toast({
        title: "Settings Updated",
        description: "Site settings have been updated successfully.",
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: "Failed to update settings. Please try again.",
      });
    },
  });

  const handleShowSoldVehiclesChange = (checked: boolean) => {
    updateMutation.mutate({ showSoldVehicles: checked });
  };

  // Update affiliate tag mutation
  const affiliateMutation = useMutation({
    mutationFn: (tag: string) =>
      apiRequest("PUT", "/api/admin/site-settings", { amazonAffiliateTag: tag }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/site-settings'] });
      toast({
        title: "Affiliate Tag Saved",
        description: "Your Amazon affiliate tag has been updated.",
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: "Failed to save affiliate tag. Please try again.",
      });
    },
  });

  const handleSaveAffiliateTag = () => {
    affiliateMutation.mutate(affiliateTag);
  };

  // Set framed layout background
  useEffect(() => {
    document.body.style.background = 'white';
    return () => {
      document.body.style.background = '';
    };
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 bg-white dark:bg-background min-h-screen">
      <div className="max-w-4xl">
        <h1 className="text-3xl font-bold mb-6">Site Settings</h1>

        <Card>
          <CardHeader>
            <CardTitle>Frontend Display Settings</CardTitle>
            <CardDescription>
              Control what content is visible to visitors on the frontend
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between space-x-4">
              <div className="flex-1 space-y-1">
                <Label htmlFor="show-sold-vehicles" className="text-base font-medium">
                  Show Sold Vehicles
                </Label>
                <p className="text-sm text-muted-foreground">
                  When enabled, sold vehicles from the last 10 days will be displayed on the frontend with a "Sold" badge.
                  When disabled, only in-stock vehicles will be shown.
                </p>
              </div>
              <Switch
                id="show-sold-vehicles"
                checked={settings?.showSoldVehicles || false}
                onCheckedChange={handleShowSoldVehiclesChange}
                disabled={updateMutation.isPending}
                data-testid="toggle-show-sold-vehicles"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Amazon Affiliate Settings</CardTitle>
            <CardDescription>
              Configure your Amazon Associates affiliate tag to earn commissions on product purchases
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="affiliate-tag" className="text-base font-medium">
                Amazon Affiliate Tag
              </Label>
              <p className="text-sm text-muted-foreground">
                Your Amazon Associates tracking ID (e.g., yourstore-20). This tag will be automatically added to all Amazon product links.
              </p>
              <div className="flex gap-2 max-w-md">
                <Input
                  id="affiliate-tag"
                  value={affiliateTag}
                  onChange={(e) => setAffiliateTag(e.target.value)}
                  placeholder="yourstore-20"
                  data-testid="input-affiliate-tag"
                />
                <Button
                  onClick={handleSaveAffiliateTag}
                  disabled={affiliateMutation.isPending}
                  data-testid="button-save-affiliate-tag"
                >
                  {affiliateMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-2" />
                      Save
                    </>
                  )}
                </Button>
              </div>
              {affiliateTag && (
                <p className="text-xs text-green-600">
                  All product links will include: ?tag={affiliateTag}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
