"use client";

import dynamic from "next/dynamic";

const VehiscoreResults = dynamic(() => import("@/pages-legacy/rv/VehiscoreResults"), { ssr: false });

export default function Page() {
  return <VehiscoreResults />;
}
