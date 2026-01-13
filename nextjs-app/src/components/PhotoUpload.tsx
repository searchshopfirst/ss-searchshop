import { useState, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Upload, X, Star, ImagePlus, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface PhotoUploadProps {
  maxPhotos: number;
  onPhotosChange: (photos: UploadedPhoto[]) => void;
  existingPhotos?: UploadedPhoto[];
}

export interface UploadedPhoto {
  id: string;
  url: string;
  file?: File;
  isPrimary: boolean;
  caption?: string;
}

export default function PhotoUpload({ maxPhotos, onPhotosChange, existingPhotos = [] }: PhotoUploadProps) {
  const { toast } = useToast();
  const [photos, setPhotos] = useState<UploadedPhoto[]>(existingPhotos);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const remainingSlots = maxPhotos - photos.length;
    if (remainingSlots === 0) {
      toast({
        title: "Photo Limit Reached",
        description: `You can only upload up to ${maxPhotos} photos with your selected package.`,
        variant: "destructive",
      });
      return;
    }

    const filesArray = Array.from(files).slice(0, remainingSlots);
    const validFiles: File[] = [];

    // Validate file types and sizes
    for (const file of filesArray) {
      if (!file.type.startsWith('image/')) {
        toast({
          title: "Invalid File Type",
          description: `${file.name} is not an image file.`,
          variant: "destructive",
        });
        continue;
      }

      if (file.size > 10 * 1024 * 1024) {
        toast({
          title: "File Too Large",
          description: `${file.name} exceeds 10MB limit.`,
          variant: "destructive",
        });
        continue;
      }

      validFiles.push(file);
    }

    if (validFiles.length === 0) return;

    setIsUploading(true);

    // Create preview URLs for local display
    const newPhotos: UploadedPhoto[] = validFiles.map((file, index) => ({
      id: `temp-${Date.now()}-${index}`,
      url: URL.createObjectURL(file),
      file,
      isPrimary: photos.length === 0 && index === 0, // First photo is primary
      caption: "",
    }));

    const updatedPhotos = [...photos, ...newPhotos];
    setPhotos(updatedPhotos);
    onPhotosChange(updatedPhotos);
    setIsUploading(false);

    toast({
      title: "Photos Added",
      description: `${validFiles.length} photo${validFiles.length > 1 ? 's' : ''} added successfully.`,
    });
  }, [photos, maxPhotos, onPhotosChange, toast]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    
    handleFileSelect(e.dataTransfer.files);
  }, [handleFileSelect]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const removePhoto = useCallback((id: string) => {
    const photoToRemove = photos.find(p => p.id === id);
    if (photoToRemove?.url.startsWith('blob:')) {
      URL.revokeObjectURL(photoToRemove.url);
    }

    const updatedPhotos = photos.filter(p => p.id !== id);
    
    // If removed photo was primary and there are other photos, make the first one primary
    if (photoToRemove?.isPrimary && updatedPhotos.length > 0) {
      updatedPhotos[0].isPrimary = true;
    }

    setPhotos(updatedPhotos);
    onPhotosChange(updatedPhotos);
  }, [photos, onPhotosChange]);

  const setPrimaryPhoto = useCallback((id: string) => {
    const updatedPhotos = photos.map(photo => ({
      ...photo,
      isPrimary: photo.id === id,
    }));
    setPhotos(updatedPhotos);
    onPhotosChange(updatedPhotos);
  }, [photos, onPhotosChange]);

  const reorderPhotos = useCallback((fromIndex: number, toIndex: number) => {
    const updatedPhotos = [...photos];
    const [movedPhoto] = updatedPhotos.splice(fromIndex, 1);
    updatedPhotos.splice(toIndex, 0, movedPhoto);
    setPhotos(updatedPhotos);
    onPhotosChange(updatedPhotos);
  }, [photos, onPhotosChange]);

  return (
    <div className="space-y-4">
      {/* Upload Zone */}
      <div
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
          isDragging
            ? 'border-primary bg-primary/5'
            : 'border-muted-foreground/25 hover:border-primary/50'
        } ${photos.length >= maxPhotos ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => {
          if (photos.length < maxPhotos && !isUploading) {
            fileInputRef.current?.click();
          }
        }}
        data-testid="photo-upload-zone"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => handleFileSelect(e.target.files)}
          className="hidden"
          disabled={photos.length >= maxPhotos || isUploading}
          data-testid="input-photo-upload"
        />

        {isUploading ? (
          <>
            <Loader2 className="w-12 h-12 mx-auto mb-4 text-primary animate-spin" />
            <h3 className="font-semibold mb-2">Uploading photos...</h3>
          </>
        ) : (
          <>
            <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="font-semibold mb-2">
              {photos.length >= maxPhotos
                ? `Photo limit reached (${maxPhotos} photos)`
                : 'Drag and drop photos here'}
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              {photos.length >= maxPhotos
                ? 'Remove photos to upload more'
                : `or click to browse • ${photos.length}/${maxPhotos} photos`}
            </p>
            {photos.length < maxPhotos && (
              <Button
                type="button"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                data-testid="button-browse-photos"
              >
                <ImagePlus className="w-4 h-4 mr-2" />
                Select Photos
              </Button>
            )}
          </>
        )}

        <p className="text-xs text-muted-foreground mt-4">
          Accepted formats: JPG, PNG, WebP • Max 10MB per photo
        </p>
      </div>

      {/* Photo Grid */}
      {photos.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-sm">
              Uploaded Photos ({photos.length}/{maxPhotos})
            </h4>
            {photos.some(p => p.isPrimary) && (
              <Badge variant="secondary" className="text-xs">
                <Star className="w-3 h-3 mr-1 fill-current" />
                Primary photo shows first
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {photos.map((photo, index) => (
              <Card key={photo.id} className="relative group overflow-hidden">
                <div className="aspect-square relative">
                  <img
                    src={photo.url}
                    alt={`Photo ${index + 1}`}
                    className="w-full h-full object-cover"
                  />

                  {/* Primary Badge */}
                  {photo.isPrimary && (
                    <Badge
                      className="absolute top-2 left-2 bg-primary text-primary-foreground"
                      data-testid={`badge-primary-${photo.id}`}
                    >
                      <Star className="w-3 h-3 mr-1 fill-current" />
                      Primary
                    </Badge>
                  )}

                  {/* Hover Overlay */}
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                    {!photo.isPrimary && (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setPrimaryPhoto(photo.id)}
                        data-testid={`button-set-primary-${photo.id}`}
                      >
                        <Star className="w-3 h-3 mr-1" />
                        Set as Primary
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() => removePhoto(photo.id)}
                      data-testid={`button-remove-photo-${photo.id}`}
                    >
                      <X className="w-3 h-3 mr-1" />
                      Remove
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <p className="text-xs text-muted-foreground">
            Tip: Click "Set as Primary" to choose which photo appears first in your listing
          </p>
        </div>
      )}
    </div>
  );
}
