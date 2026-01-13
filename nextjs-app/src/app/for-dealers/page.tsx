import { Metadata } from "next";
import ForDealers from "./for-dealers-client";

export const metadata: Metadata = {
  title: "For Dealers | Searchshop",
  description: "Grow your dealership with Searchshop. Join 500+ trusted dealers reaching millions of qualified buyers across RVs, boats, motorcycles, ATVs, autos, and snowmobiles.",
};

export default function ForDealersPage() {
  return <ForDealers />;
}
