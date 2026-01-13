"use client";

import dynamic from "next/dynamic";

const FieldVisibility = dynamic(() => import("@/pages-legacy/admin/FieldVisibility"), { ssr: false });

export default function Page() {
  return <FieldVisibility />;
}
