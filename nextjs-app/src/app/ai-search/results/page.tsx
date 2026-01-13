"use client";

import dynamic from "next/dynamic";

const AISearchResults = dynamic(() => import("@/pages-legacy/AISearchResults"), { ssr: false });

export default function Page() {
  return <AISearchResults />;
}
