"use client";

import dynamic from "next/dynamic";

const ScraperFieldMappingPage = dynamic(
  () => import("@/pages-legacy/admin/ScraperFieldMappingPage"),
  { ssr: false }
);

export default function Page() {
  return <ScraperFieldMappingPage />;
}
