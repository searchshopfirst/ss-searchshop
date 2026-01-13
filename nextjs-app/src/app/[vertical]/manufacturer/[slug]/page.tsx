"use client";

import dynamic from "next/dynamic";

const ManufacturerPage = dynamic(() => import("@/pages-legacy/rv/ManufacturerPage"), { ssr: false });

export default function Page() {
  return <ManufacturerPage />;
}
