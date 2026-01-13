"use client";

import dynamic from "next/dynamic";

const ComingSoon = dynamic(() => import("@/pages-legacy/ComingSoon"), { ssr: false });

export default function Page() {
  return <ComingSoon vertical="atv" />;
}
