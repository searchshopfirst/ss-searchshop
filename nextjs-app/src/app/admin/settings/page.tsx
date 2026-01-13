"use client";

import dynamic from "next/dynamic";

const Settings = dynamic(() => import("@/pages-legacy/admin/Settings"), { ssr: false });

export default function Page() {
  return <Settings />;
}
