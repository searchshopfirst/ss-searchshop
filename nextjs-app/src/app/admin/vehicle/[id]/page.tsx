"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";

const VehicleDetailPage = dynamic(() => import("@/pages-legacy/admin/VehicleDetailPage"), { ssr: false });

export default function Page() {
  const params = useParams();
  const id = params?.id as string;
  
  return <VehicleDetailPage vehicleId={id} />;
}
