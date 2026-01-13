"use client";

import dynamic from "next/dynamic";

const ModelPage = dynamic(() => import("@/pages-legacy/ModelPage"), { ssr: false });

export default function Page() {
  return <ModelPage />;
}
