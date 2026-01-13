"use client";

import dynamic from "next/dynamic";

const Admin = dynamic(() => import("@/pages-legacy/admin/Admin"), { ssr: false });

export default function Page() {
  return <Admin />;
}
