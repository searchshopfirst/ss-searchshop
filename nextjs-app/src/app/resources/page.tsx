"use client";

import dynamic from "next/dynamic";

const Resources = dynamic(() => import("@/pages-legacy/Resources"), { ssr: false });

export default function Page() {
  return <Resources />;
}
