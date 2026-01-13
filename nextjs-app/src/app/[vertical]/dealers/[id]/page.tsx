"use client";

import { useParams } from "next/navigation";
import dynamic from "next/dynamic";

const DealerProfileClient = dynamic(() => import("./dealer-profile-client"), { ssr: false });

export default function Page() {
  const params = useParams();
  const vertical = params?.vertical as string;
  const id = params?.id as string;
  
  return <DealerProfileClient vertical={vertical} dealerId={id} />;
}
