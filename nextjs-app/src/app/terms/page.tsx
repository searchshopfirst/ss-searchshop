import { Metadata } from "next";
import TermsOfService from "./terms-client";

export const metadata: Metadata = {
  title: "Terms of Service | Searchshop",
  description: "Read Searchshop's Terms of Service. By using our services, you agree to be bound by these terms.",
};

export default function TermsPage() {
  return <TermsOfService />;
}
