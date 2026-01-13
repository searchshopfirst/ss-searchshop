import { redirect } from "next/navigation";

export default function Page({ params }: { params: { vertical: string } }) {
  redirect(`/pricing-tools?vertical=${params.vertical}`);
}
