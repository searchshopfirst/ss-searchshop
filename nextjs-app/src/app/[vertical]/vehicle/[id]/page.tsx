import { Suspense } from "react";
import { Metadata } from "next";
import { getVehicleById } from "@/lib/services/vehicle-service";
import VehicleDetail from "./vehicle-detail-client";

export const revalidate = 300;

interface PageProps {
  params: Promise<{ vertical: string; id: string }>;
}

function VehicleDetailSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-4">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-muted rounded w-1/4"></div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-96 bg-muted rounded"></div>
            <div className="space-y-4">
              <div className="h-8 bg-muted rounded w-3/4"></div>
              <div className="h-6 bg-muted rounded w-1/2"></div>
              <div className="h-12 bg-muted rounded w-1/3"></div>
              <div className="h-32 bg-muted rounded"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { vertical, id } = await params;
  
  try {
    const vehicle = await getVehicleById(id);
    
    if (!vehicle) {
      return {
        title: 'Vehicle Not Found',
        description: 'The vehicle you are looking for could not be found.',
      };
    }
    
    const price = vehicle.advertisedPrice || vehicle.retailPrice;
    const priceStr = price ? ` - $${Number(price).toLocaleString()}` : '';
    const year = vehicle.year || '';
    const make = vehicle.make || '';
    const model = vehicle.model || '';
    const type = vehicle.type || '';
    const condition = vehicle.condition || '';
    const location = vehicle.location || '';
    
    const title = `${year} ${make} ${model}${priceStr} | ${condition} ${type} for Sale`;
    const description = `View this ${condition?.toLowerCase()} ${year} ${make} ${model} ${type?.toLowerCase()} for sale${location ? ` in ${location}` : ''}. ${priceStr ? `Priced at $${Number(price).toLocaleString()}.` : ''} See photos, specs, and contact the dealer.`;
    
    const imageUrl = vehicle.imageUrls?.[0] || '';
    
    return {
      title,
      description,
      openGraph: {
        title,
        description,
        type: 'website',
        images: imageUrl ? [{ url: imageUrl, width: 800, height: 600, alt: `${year} ${make} ${model}` }] : [],
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: imageUrl ? [imageUrl] : [],
      },
    };
  } catch (error) {
    return {
      title: 'Vehicle Details',
      description: 'View vehicle details, photos, and specifications.',
    };
  }
}

export default async function VehicleDetailPage({ params }: PageProps) {
  return (
    <Suspense fallback={<VehicleDetailSkeleton />}>
      <VehicleDetail />
    </Suspense>
  );
}
