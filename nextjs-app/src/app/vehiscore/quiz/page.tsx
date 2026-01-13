"use client";

import dynamic from "next/dynamic";

const VehiscoreQuiz = dynamic(() => import("@/pages-legacy/rv/VehiscoreQuiz"), { ssr: false });

export default function Page() {
  return <VehiscoreQuiz />;
}
