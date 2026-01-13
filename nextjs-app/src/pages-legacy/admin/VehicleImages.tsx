import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Save, RotateCcw, ExternalLink, ImageIcon } from "lucide-react";

const VEHICLE_TYPES = [
  { id: 'atv', name: 'ATVs & UTVs', defaultImage: '/home-page/vehicle-cards/atv-card.jpg' },
  { id: 'auto', name: 'Autos', defaultImage: '/home-page/vehicle-cards/auto-card.jpg' },
  { id: 'boat', name: 'Boats & PWCs', defaultImage: '/home-page/vehicle-cards/boat-card.jpg' },
  { id: 'cycle', name: 'Motorcycles', defaultImage: '/home-page/vehicle-cards/motorcycle-card.jpg' },
  { id: 'rv', name: 'RVs', defaultImage: '/home-page/vehicle-cards/rv-card.jpg' },
  { id: 'snowmobile', name: 'Snowmobiles', defaultImage: '/home-page/vehicle-cards/snowmobile-card.jpg' },
] as const;

export default function VehicleImages() {
  const { toast } = useToast();
  const [editingType, setEditingType] = useState<string | null>(null);
  const [newImageUrl, setNewImageUrl] = useState("");

  const { data, isLoading } = useQuery<{ images: Record<string, string> }>({
    queryKey: ['/api/vehicle-images'],
  });

  const updateMutation = useMutation({
    mutationFn: ({ vehicleType, imageUrl }: { vehicleType: string; imageUrl: string }) =>
      apiRequest("PATCH", "/api/admin/vehicle-images", { vehicleType, imageUrl }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/vehicle-images'] });
      toast({
        title: "Image Updated",
        description: "The vehicle type image has been updated successfully.",
      });
      setEditingType(null);
      setNewImageUrl("");
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: "Failed to update the image. Please try again.",
      });
    },
  });

  const resetMutation = useMutation({
    mutationFn: (vehicleType: string) =>
      apiRequest("DELETE", `/api/admin/vehicle-images?vehicleType=${vehicleType}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/vehicle-images'] });
      toast({
        title: "Image Reset",
        description: "The vehicle type image has been reset to default.",
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Reset Failed",
        description: "Failed to reset the image. Please try again.",
      });
    },
  });

  const handleSave = (vehicleType: string) => {
    if (!newImageUrl.trim()) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Please enter a valid image URL.",
      });
      return;
    }
    updateMutation.mutate({ vehicleType, imageUrl: newImageUrl.trim() });
  };

  const handleReset = (vehicleType: string) => {
    resetMutation.mutate(vehicleType);
  };

  const handleEdit = (vehicleType: string, currentUrl: string) => {
    setEditingType(vehicleType);
    setNewImageUrl(currentUrl);
  };

  const images = data?.images || {};

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 px-4 bg-white dark:bg-background min-h-screen">
      <div className="max-w-6xl">
        <div className="mb-6">
          <h1 className="text-3xl font-bold">Vehicle Type Images</h1>
          <p className="text-muted-foreground mt-2">
            Manage the images displayed on the homepage vehicle type cards. Changes take effect immediately.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {VEHICLE_TYPES.map((vType) => {
            const currentImage = images[vType.id] || vType.defaultImage;
            const isEditing = editingType === vType.id;
            const isDefault = currentImage === vType.defaultImage;

            return (
              <Card key={vType.id} data-testid={`card-vehicle-image-${vType.id}`}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <ImageIcon className="h-5 w-5" />
                    {vType.name}
                  </CardTitle>
                  <CardDescription>
                    {isDefault ? "Using default image" : "Custom image set"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="aspect-video relative rounded-lg overflow-hidden bg-muted">
                    <img
                      src={currentImage}
                      alt={vType.name}
                      className="absolute inset-0 w-full h-full object-cover"
                      data-testid={`img-vehicle-${vType.id}`}
                    />
                  </div>

                  {isEditing ? (
                    <div className="space-y-3">
                      <div>
                        <Label htmlFor={`url-${vType.id}`}>Image URL</Label>
                        <Input
                          id={`url-${vType.id}`}
                          value={newImageUrl}
                          onChange={(e) => setNewImageUrl(e.target.value)}
                          placeholder="https://example.com/image.jpg"
                          data-testid={`input-image-url-${vType.id}`}
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => handleSave(vType.id)}
                          disabled={updateMutation.isPending}
                          data-testid={`button-save-${vType.id}`}
                        >
                          {updateMutation.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Save className="h-4 w-4" />
                          )}
                          <span className="ml-1">Save</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingType(null);
                            setNewImageUrl("");
                          }}
                          data-testid={`button-cancel-${vType.id}`}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleEdit(vType.id, currentImage)}
                        data-testid={`button-edit-${vType.id}`}
                      >
                        Change Image
                      </Button>
                      {!isDefault && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleReset(vType.id)}
                          disabled={resetMutation.isPending}
                          data-testid={`button-reset-${vType.id}`}
                        >
                          <RotateCcw className="h-4 w-4" />
                          <span className="ml-1">Reset</span>
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        asChild
                        data-testid={`button-preview-${vType.id}`}
                      >
                        <a href={currentImage} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Usage Notes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>Changes take effect immediately across all pages that display these vehicle type cards.</p>
            <p>Recommended image dimensions: 800x600 pixels (4:3 aspect ratio)</p>
            <p>Supported formats: JPG, PNG, WebP. Use ImageKit or other CDN URLs for best performance.</p>
            <p>Click "Reset" to restore the default image for any vehicle type.</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
