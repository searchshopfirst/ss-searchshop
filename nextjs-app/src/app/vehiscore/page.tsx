"use client";

import dynamic from "next/dynamic";

const VehiscoreLanding = dynamic(() => import("@/pages-legacy/rv/VehiscoreLanding"), { ssr: false });

export default function Page() {
  return <VehiscoreLanding />;
}
