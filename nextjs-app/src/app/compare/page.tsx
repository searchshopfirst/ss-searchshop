import { Metadata } from "next";
import VehicleComparison from "./compare-client";

export const metadata: Metadata = {
  title: "Compare Vehicles | Side-by-Side Vehicle Comparison",
  description: "Compare up to 4 vehicles side-by-side. See detailed specifications, features, and pricing to find your perfect match.",
};

export default function ComparePage() {
  return <VehicleComparison />;
}
