"use client";

import dynamic from "next/dynamic";

const BuyersGuideOverview = dynamic(() => import("@/pages-legacy/BuyersGuideOverview"), { ssr: false });

export default function Page() {
  return <BuyersGuideOverview />;
}
