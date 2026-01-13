import { Metadata } from "next";
import AboutUs from "./about-client";

export const metadata: Metadata = {
  title: "About Us | Searchshop",
  description: "Learn about Searchshop's mission to transform the way people buy and sell vehicles. Discover our story, values, and commitment to transparency.",
};

export default function AboutPage() {
  return <AboutUs />;
}
