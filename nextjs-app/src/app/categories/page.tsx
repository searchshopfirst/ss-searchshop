"use client";

import dynamic from "next/dynamic";

const AllCategories = dynamic(() => import("@/pages-legacy/AllCategories"), { ssr: false });

export default function Page() {
  return <AllCategories />;
}
