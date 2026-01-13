"use client";

import dynamic from "next/dynamic";

const ArticleEdit = dynamic(() => import("@/pages-legacy/admin/ArticleEdit"), { ssr: false });

export default function Page() {
  return <ArticleEdit />;
}
