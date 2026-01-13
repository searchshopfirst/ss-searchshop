import { Metadata } from "next";
import PrivateListingDetail from "./private-listing-client";

export const metadata: Metadata = {
  title: "Private Seller Listing | Vehicle Details",
  description: "View details of this private seller vehicle listing. Contact the seller directly for more information.",
};

export default function PrivateListingPage() {
  return <PrivateListingDetail />;
}
