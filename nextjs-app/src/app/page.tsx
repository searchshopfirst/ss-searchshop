import { Suspense } from "react";
import type { Metadata } from "next";
import HomeWrapper from "./home-wrapper";
import { HomepageSkeleton } from "@/components/Skeletons";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Find Your Perfect Vehicle - RVs, Boats, ATVs, Autos & More | SearchShop",
  description: "Search thousands of vehicles for sale nationwide. Browse RVs, boats, motorcycles, ATVs, autos, and snowmobiles from trusted dealers. Compare prices, get financing, and find your perfect vehicle today.",
  keywords: ['vehicles for sale', 'rv for sale', 'boats for sale', 'atv for sale', 'motorcycles for sale', 'cars for sale', 'snowmobiles for sale', 'vehicle marketplace', 'buy vehicles online'],
  openGraph: {
    title: "Find Your Perfect Vehicle - RVs, Boats, ATVs, Autos & More",
    description: "Search thousands of vehicles for sale nationwide. Browse RVs, boats, motorcycles, ATVs, autos, and snowmobiles from trusted dealers.",
    type: "website",
    siteName: "SearchShop",
  },
  twitter: {
    card: "summary_large_image",
    title: "Find Your Perfect Vehicle - RVs, Boats, ATVs, Autos & More",
    description: "Search thousands of vehicles for sale nationwide. Browse RVs, boats, motorcycles, ATVs, autos, and snowmobiles from trusted dealers.",
  },
  alternates: {
    canonical: "/",
  },
};

export default function HomePage() {
  return (
    <Suspense fallback={<HomepageSkeleton />}>
      <HomeWrapper />
    </Suspense>
  );
}
