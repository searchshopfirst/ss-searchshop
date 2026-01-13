import { Metadata } from "next";
import PrivacyPolicy from "./privacy-client";

export const metadata: Metadata = {
  title: "Privacy Policy | Searchshop",
  description: "Learn how Searchshop collects, uses, and protects your personal information. Read our Privacy Policy.",
};

export default function PrivacyPage() {
  return <PrivacyPolicy />;
}
