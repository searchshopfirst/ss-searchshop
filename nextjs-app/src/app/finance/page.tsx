"use client";

import dynamic from "next/dynamic";

const Finance = dynamic(() => import("@/pages-legacy/rv/Finance"), { ssr: false });

export default function Page() {
  return <Finance />;
}
