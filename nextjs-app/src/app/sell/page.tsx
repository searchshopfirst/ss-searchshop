import { Metadata } from "next";
import SellYourVehicle from "./sell-client";

export const metadata: Metadata = {
  title: "Sell Your Vehicle | Private Seller Marketplace",
  description: "Sell your RV, boat, motorcycle, ATV, or other vehicle hassle-free. List in 5 minutes on our secure marketplace with fraud protection and interested buyers.",
};

export default function SellPage() {
  return <SellYourVehicle />;
}
