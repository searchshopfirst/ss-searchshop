"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { VehicleGridSkeleton } from "@/components/Skeletons";

function ManufacturerPageSkeleton() {
  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <div className="flex items-center gap-2 mb-4">
        <Skeleton className="h-4 w-12" />
        <Skeleton className="h-4 w-4" />
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-4 w-4" />
        <Skeleton className="h-4 w-36" />
      </div>
      
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row gap-6">
            <Skeleton className="h-24 w-48 rounded-lg" />
            <div className="flex-1 space-y-3">
              <Skeleton className="h-8 w-2/3" />
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-4/5" />
            </div>
          </div>
        </CardHeader>
      </Card>
      
      <div className="space-y-4">
        <Skeleton className="h-7 w-40" />
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx}>
              <CardContent className="p-4 text-center space-y-2">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-5 w-3/4 mx-auto" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
      
      <div className="space-y-4">
        <Skeleton className="h-7 w-48" />
        <VehicleGridSkeleton count={4} />
      </div>
    </div>
  );
}

const ManufacturerPage = dynamic(() => import("@/pages-legacy/rv/ManufacturerPage"), { ssr: false, loading: () => <ManufacturerPageSkeleton /> });

export default function Page() {
  return <ManufacturerPage />;
}
