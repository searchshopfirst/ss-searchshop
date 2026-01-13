"use client";

import dynamic from "next/dynamic";

const VehiscoreSaved = dynamic(() => import("@/pages-legacy/rv/VehiscoreSaved"), { ssr: false });

export default function Page() {
  return <VehiscoreSaved />;
}
