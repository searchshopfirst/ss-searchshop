"use client";

import dynamic from "next/dynamic";

const MyDeals = dynamic(() => import("@/pages-legacy/MyDeals"), { ssr: false });

export default function Page() {
  return <MyDeals />;
}
