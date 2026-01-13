"use client";

import dynamic from "next/dynamic";

const FeedEdit = dynamic(() => import("@/pages-legacy/admin/FeedEdit"), { ssr: false });

export default function Page() {
  return <FeedEdit />;
}
