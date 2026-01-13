import { Metadata } from "next";
import SellerDashboard from "@/app/seller/dashboard/dashboard-client";

export const metadata: Metadata = {
  title: "Seller Dashboard | Manage Your Listings",
  description: "Manage your vehicle listings, track views, saves, and inquiries. Monitor performance and respond to interested buyers.",
};

export default function SellerDashboardPage() {
  return <SellerDashboard />;
}
