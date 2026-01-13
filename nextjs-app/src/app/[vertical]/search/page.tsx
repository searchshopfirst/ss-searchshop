import { Suspense } from "react";
import { Metadata } from "next";
import { SearchPageClient } from "./search-client";
import { SearchPageSkeleton } from "./search-skeleton";

interface PageProps {
  params: Promise<{ vertical: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

function parseSearchParams(searchParams: { [key: string]: string | string[] | undefined }) {
  const getString = (key: string): string | undefined => {
    const val = searchParams[key];
    return typeof val === 'string' ? val : undefined;
  };

  return {
    q: getString('q'),
  };
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { vertical } = await params;
  const search = await searchParams;
  const parsed = parseSearchParams(search);
  
  const verticalNames: Record<string, string> = {
    rv: 'RVs & Campers',
    boat: 'Boats & Watercraft',
    cycle: 'Motorcycles',
    atv: 'ATVs & UTVs',
    auto: 'Cars & Trucks',
    snowmobile: 'Snowmobiles',
  };
  
  const verticalName = verticalNames[vertical] || 'Vehicles';
  const searchQuery = parsed.q ? ` - "${parsed.q}"` : '';
  
  return {
    title: `Search ${verticalName}${searchQuery} | Find Your Perfect Vehicle`,
    description: `Browse ${verticalName.toLowerCase()} for sale. Filter by make, model, price, year and more. Find your next adventure vehicle today.`,
  };
}

export default async function SearchPage({ params, searchParams }: PageProps) {
  const { vertical } = await params;
  
  return (
    <Suspense fallback={<SearchPageSkeleton />}>
      <SearchPageClient />
    </Suspense>
  );
}
