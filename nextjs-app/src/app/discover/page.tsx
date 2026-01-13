"use client";

import dynamic from "next/dynamic";

const Discover = dynamic(() => import("@/pages-legacy/Discover"), { ssr: false });

export default function Page() {
  return <Discover />;
}
