"use client";

import dynamic from "next/dynamic";

const CollectionsDiscover = dynamic(() => import("@/pages-legacy/CollectionsDiscover"), { ssr: false });

export default function Page() {
  return <CollectionsDiscover />;
}
