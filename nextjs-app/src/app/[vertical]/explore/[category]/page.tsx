"use client";

import dynamic from "next/dynamic";
import { VehicleGridSkeleton } from "@/components/Skeletons";
import { Skeleton } from "@/components/ui/skeleton";

function CategoryPageSkeleton() {
  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center gap-2 mb-4">
        <Skeleton className="h-4 w-12" />
        <Skeleton className="h-4 w-4" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-4" />
        <Skeleton className="h-4 w-32" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-5 w-96" />
      </div>
      <VehicleGridSkeleton count={8} />
    </div>
  );
}

const RVCategoryPage = dynamic(() => import("@/pages-legacy/rv/RVCategoryPage"), { ssr: false, loading: () => <CategoryPageSkeleton /> });

export default function Page() {
  return <RVCategoryPage />;
}
