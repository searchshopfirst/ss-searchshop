"use client";

import dynamic from "next/dynamic";

const PublicProfile = dynamic(() => import("@/pages-legacy/PublicProfile"), { ssr: false });

export default function Page() {
  return <PublicProfile />;
}
