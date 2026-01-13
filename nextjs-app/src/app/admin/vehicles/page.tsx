"use client";

import dynamic from "next/dynamic";

const Vehicles = dynamic(() => import("@/pages-legacy/admin/Vehicles"), { ssr: false });

export default function Page() {
  return <Vehicles />;
}
