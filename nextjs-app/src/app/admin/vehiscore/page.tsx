"use client";

import dynamic from "next/dynamic";

const VehiscoreAdmin = dynamic(() => import("@/pages-legacy/admin/VehiscoreAdmin"), { ssr: false });

export default function Page() {
  return <VehiscoreAdmin />;
}
