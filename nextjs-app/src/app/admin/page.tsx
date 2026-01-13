"use client";

import dynamic from "next/dynamic";

const Admin = dynamic(() => import("@/pages-legacy/admin/Admin"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center min-h-screen">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
    </div>
  ),
});

export default function AdminPage() {
  return <Admin />;
}
