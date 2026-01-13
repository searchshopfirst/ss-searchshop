import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VERTICALS, type VerticalSlug } from "@/config/verticals";
import VerticalHomeWrapper from "./vertical-home-wrapper";

export const revalidate = 60;

const validVerticals = ['rv', 'boat', 'auto', 'cycle', 'atv', 'snowmobile'];

export async function generateStaticParams() {
  return validVerticals.map((vertical) => ({
    vertical,
  }));
}

type Props = {
  params: Promise<{ vertical: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { vertical } = await params;
  
  if (!validVerticals.includes(vertical)) {
    return {
      title: "Not Found",
    };
  }
  
  const config = VERTICALS[vertical as VerticalSlug];
  
  return {
    title: config.seo.home.title + " | SearchShop",
    description: config.seo.home.description,
    keywords: config.seo.home.keywords,
    openGraph: {
      title: config.seo.home.title,
      description: config.seo.home.description,
      type: "website",
      siteName: "SearchShop",
    },
    twitter: {
      card: "summary_large_image",
      title: config.seo.home.title,
      description: config.seo.home.description,
    },
    alternates: {
      canonical: `/${vertical}/`,
    },
  };
}

function VerticalHomeSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-4">
        <div className="animate-pulse space-y-6">
          <div className="h-12 bg-muted rounded w-1/3 mx-auto"></div>
          <div className="h-64 bg-muted rounded"></div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-48 bg-muted rounded"></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function VerticalHomePage({ params }: Props) {
  const { vertical } = await params;
  
  if (!validVerticals.includes(vertical)) {
    notFound();
  }
  
  return (
    <Suspense fallback={<VerticalHomeSkeleton />}>
      <VerticalHomeWrapper />
    </Suspense>
  );
}
