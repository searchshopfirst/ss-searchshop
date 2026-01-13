"use client";

import dynamic from "next/dynamic";

const PrivateSellerListings = dynamic(() => import("@/pages-legacy/admin/PrivateSellerListings"), { ssr: false });

export default function Page() {
  return <PrivateSellerListings />;
}
