"use client";

import dynamic from "next/dynamic";

const VehicleDetailPage = dynamic(() => import("@/pages-legacy/admin/VehicleDetailPage"), { ssr: false });

export default function Page() {
  return <VehicleDetailPage />;
}
