"use client";

import dynamic from "next/dynamic";

const FacebookDashboard = dynamic(() => import("@/pages-legacy/admin/facebook/FacebookDashboard"), { ssr: false });

export default function Page() {
  return <FacebookDashboard />;
}
