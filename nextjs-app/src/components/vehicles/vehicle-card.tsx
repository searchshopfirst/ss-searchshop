import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin } from "lucide-react";
import SmartImage from "@/components/SmartImage";

interface VehicleCardProps {
  vehicle: {
    id: string;
    year: number | null;
    make: string | null;
    model: string | null;
    vehicleType: string | null;
    condition: string | null;
    advertisedPrice: string | null;
    retailPrice: string | null;
    mileage: number | null;
    imageUrls: string[] | null;
    vertical: string | null;
    dealerName: string | null;
    dealerCity: string | null;
    dealerState: string | null;
  };
}

function formatPrice(price: string | null): string {
  if (!price) return "Contact for Price";
  const num = parseFloat(price);
  if (isNaN(num)) return "Contact for Price";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(num);
}

function formatMileage(mileage: number | null): string {
  if (!mileage) return "";
  return new Intl.NumberFormat("en-US").format(mileage) + " mi";
}

function getImageUrl(urls: string[] | null): string {
  if (!urls || urls.length === 0) {
    return "/placeholder-vehicle.jpg";
  }
  return urls[0];
}

function isExternalDealerImage(url: string): boolean {
  if (!url || url.startsWith('/')) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && !url.includes('ik.imagekit.io');
  } catch {
    return false;
  }
}

export function VehicleCard({ vehicle }: VehicleCardProps) {
  const price = vehicle.advertisedPrice || vehicle.retailPrice;
  const title = [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" ");
  const location = [vehicle.dealerCity, vehicle.dealerState].filter(Boolean).join(", ");
  const imageUrl = getImageUrl(vehicle.imageUrls);
  const useSmartImage = isExternalDealerImage(imageUrl);

  return (
    <Link 
      href={`/${vehicle.vertical || "rv"}/vehicle/${vehicle.id}`}
      data-testid={`card-vehicle-${vehicle.id}`}
    >
      <Card className="shadow-md hover-elevate h-full overflow-visible">
        <div className="aspect-[5/3] relative bg-muted rounded-t-lg overflow-hidden">
          {useSmartImage ? (
            <SmartImage
              originalUrl={imageUrl}
              preset="grid"
              alt={title || "Vehicle"}
              className="absolute inset-0"
              vehicleId={vehicle.id}
            />
          ) : (
            <img
              src={imageUrl.includes("ik.imagekit.io") && !imageUrl.includes("?") 
                ? `${imageUrl}?tr=w-640,h-480,fo-auto` 
                : imageUrl}
              alt={title || "Vehicle"}
              className="w-full h-full object-cover"
              loading="lazy"
              decoding="async"
            />
          )}
          {vehicle.condition && (
            <span className="absolute top-2 left-2 px-2 py-1 text-xs font-medium bg-background/90 rounded z-10">
              {vehicle.condition}
            </span>
          )}
        </div>
        <CardContent className="p-4">
          <div className="font-semibold text-lg text-primary mb-1">
            {formatPrice(price)}
          </div>
          <h3 className="font-medium text-sm line-clamp-2 mb-2" title={title}>
            {title || "Vehicle"}
          </h3>
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            {vehicle.mileage && vehicle.mileage > 0 && (
              <span>{formatMileage(vehicle.mileage)}</span>
            )}
            {vehicle.vehicleType && (
              <span className="capitalize">{vehicle.vehicleType}</span>
            )}
          </div>
          {location && (
            <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground">
              <MapPin className="h-3 w-3" />
              <span>{location}</span>
            </div>
          )}
          {vehicle.dealerName && (
            <div className="mt-2 text-xs text-muted-foreground truncate">
              {vehicle.dealerName}
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
