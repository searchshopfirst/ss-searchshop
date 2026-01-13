"use client";

import dynamic from "next/dynamic";

const SavedSearches = dynamic(() => import("@/pages-legacy/rv/SavedSearches"), { ssr: false });

export default function Page() {
  return <SavedSearches />;
}
