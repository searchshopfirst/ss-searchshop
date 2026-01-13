"use client";

import dynamic from "next/dynamic";

const RecentSearches = dynamic(() => import("@/pages-legacy/RecentSearches"), { ssr: false });

export default function Page() {
  return <RecentSearches />;
}
