"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";

interface TrackViewProps {
  vehicleId: string;
}

export function TrackView({ vehicleId }: TrackViewProps) {
  const { data: session } = useSession();

  useEffect(() => {
    if (session?.user && vehicleId) {
      fetch("/api/user/recently-viewed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vehicleId }),
      }).catch(console.error);
    }
  }, [session, vehicleId]);

  return null;
}
