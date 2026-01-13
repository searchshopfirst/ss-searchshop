"use client";

import dynamic from "next/dynamic";

const DealerEdit = dynamic(() => import("@/pages-legacy/admin/DealerEdit"), { ssr: false });

export default function Page() {
  return <DealerEdit />;
}
