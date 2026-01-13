"use client";

import dynamic from "next/dynamic";

const RVCategoryPage = dynamic(() => import("@/pages-legacy/rv/RVCategoryPage"), { ssr: false });

export default function Page() {
  return <RVCategoryPage />;
}
