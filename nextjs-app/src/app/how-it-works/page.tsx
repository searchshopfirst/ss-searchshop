import { Metadata } from "next";
import HowItWorks from "./how-it-works-client";

export const metadata: Metadata = {
  title: "How It Works | Searchshop",
  description: "Learn how Searchshop works. America's largest multi-vehicle marketplace connects you with trusted dealers to find your perfect vehicle.",
};

export default function HowItWorksPage() {
  return <HowItWorks />;
}
