"use client";

import dynamic from "next/dynamic";

const DealerDirectory = dynamic(() => import("@/pages-legacy/rv/DealerDirectory"), { ssr: false });

export default function Page() {
  return <DealerDirectory />;
}
