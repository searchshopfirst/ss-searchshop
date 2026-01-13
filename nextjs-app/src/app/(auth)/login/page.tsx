"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Page() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/");
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent('open-auth-sheet', { detail: { mode: 'login' } }));
    }, 100);
  }, [router]);

  return null;
}
