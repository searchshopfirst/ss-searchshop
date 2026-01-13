"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";

function BuyersGuideSkeleton() {
  return (
    <div className="container mx-auto px-4 py-8 space-y-8">
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-5 w-96" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <Card key={idx}>
            <Skeleton className="h-40 w-full" />
            <CardContent className="p-4 space-y-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

const RVBuyersGuide = dynamic(() => import("@/pages-legacy/rv/BuyersGuide"), { ssr: false, loading: () => <BuyersGuideSkeleton /> });
const BoatBuyersGuide = dynamic(() => import("@/pages-legacy/boat/BuyersGuide"), { ssr: false, loading: () => <BuyersGuideSkeleton /> });
const AutoBuyersGuide = dynamic(() => import("@/pages-legacy/auto/BuyersGuide"), { ssr: false, loading: () => <BuyersGuideSkeleton /> });
const CycleBuyersGuide = dynamic(() => import("@/pages-legacy/cycle/BuyersGuide"), { ssr: false, loading: () => <BuyersGuideSkeleton /> });
const ATVBuyersGuide = dynamic(() => import("@/pages-legacy/atv/BuyersGuide"), { ssr: false, loading: () => <BuyersGuideSkeleton /> });
const SnowmobileBuyersGuide = dynamic(() => import("@/pages-legacy/snowmobile/BuyersGuide"), { ssr: false, loading: () => <BuyersGuideSkeleton /> });

export default function Page() {
  const params = useParams();
  const vertical = params?.vertical as string;

  switch (vertical) {
    case 'rv':
      return <RVBuyersGuide />;
    case 'boat':
      return <BoatBuyersGuide />;
    case 'auto':
      return <AutoBuyersGuide />;
    case 'cycle':
      return <CycleBuyersGuide />;
    case 'atv':
      return <ATVBuyersGuide />;
    case 'snowmobile':
      return <SnowmobileBuyersGuide />;
    default:
      return <RVBuyersGuide />;
  }
}
