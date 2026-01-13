import { Metadata } from "next";
import CreateListing from "./create-listing-client";

export const metadata: Metadata = {
  title: "Create Your Listing | Sell Your Vehicle",
  description: "Create your vehicle listing in 5 easy steps. Add photos, set your price, and start receiving inquiries from interested buyers.",
};

export default function CreateListingPage() {
  return <CreateListing />;
}
