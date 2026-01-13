"use client";

import dynamic from "next/dynamic";

const AISearch = dynamic(() => import("@/pages-legacy/AISearch"), { ssr: false });

export default function Page() {
  return <AISearch />;
}
