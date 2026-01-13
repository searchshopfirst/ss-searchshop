"use client";

import dynamic from "next/dynamic";

const Account = dynamic(() => import("@/pages-legacy/Account"), { ssr: false });

export default function Page() {
  return <Account />;
}
