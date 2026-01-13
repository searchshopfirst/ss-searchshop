"use client";

import dynamic from "next/dynamic";

const SavedVehicles = dynamic(() => import("@/pages-legacy/rv/SavedVehicles"), { ssr: false });

export default function Page() {
  return <SavedVehicles />;
}
