"use client";

import dynamic from "next/dynamic";

const MarketData = dynamic(() => import("@/pages-legacy/admin/MarketData"), { ssr: false });

export default function Page() {
  return <MarketData />;
}
