import Link from "next/link";
import { VehicleCard } from "./vehicle-card";
import { Button } from "@/components/ui/button";
import { ChevronRight } from "lucide-react";

interface SimilarVehiclesProps {
  vertical: string;
  vehicleType?: string | null;
  make?: string | null;
  currentVehicleId: string;
}

async function getSimilarVehicles(
  vertical: string,
  vehicleType?: string | null,
  make?: string | null,
  excludeId?: string
) {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:5000";
  const params = new URLSearchParams({
    vertical,
    limit: "4",
  });

  if (vehicleType) params.set("vehicleTypes", vehicleType);
  if (make) params.set("makes", make);

  try {
    const res = await fetch(`${baseUrl}/api/vehicles?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.vehicles || []).filter((v: any) => v.id !== excludeId).slice(0, 4);
  } catch (error) {
    console.error("Error fetching similar vehicles:", error);
    return [];
  }
}

export async function SimilarVehicles({
  vertical,
  vehicleType,
  make,
  currentVehicleId,
}: SimilarVehiclesProps) {
  const vehicles = await getSimilarVehicles(vertical, vehicleType, make, currentVehicleId);

  if (vehicles.length === 0) {
    return null;
  }

  return (
    <section className="mt-12">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold">Similar Vehicles</h2>
        <Link href={`/${vertical}/search${make ? `?makes=${make}` : ""}`}>
          <Button variant="ghost" size="sm">
            View More
            <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {vehicles.map((vehicle: any) => (
          <VehicleCard key={vehicle.id} vehicle={vehicle} />
        ))}
      </div>
    </section>
  );
}
