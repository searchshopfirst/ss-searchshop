"use client";

import dynamic from "next/dynamic";

const ManufacturerDetail = dynamic(() => import("@/pages-legacy/admin/ManufacturerDetail"), { ssr: false });

export default function Page() {
  return <ManufacturerDetail />;
}
