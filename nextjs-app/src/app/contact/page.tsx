import { Metadata } from "next";
import ContactUs from "./contact-client";

export const metadata: Metadata = {
  title: "Contact Us | Searchshop",
  description: "Get in touch with Searchshop. Whether you're looking to advertise, need support, or want to explore partnership opportunities, we're here to help.",
};

export default function ContactPage() {
  return <ContactUs />;
}
