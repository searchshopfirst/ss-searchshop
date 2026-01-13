"use client";

import dynamic from "next/dynamic";

const PrivateListingDetail = dynamic(() => import("@/pages-legacy/PrivateListingDetail"), { ssr: false });

export default function Page() {
  return <PrivateListingDetail />;
}
