import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dealers } from "@/lib/db/schema";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type") || "all";

    const packages = {
      privateSeller: [
        {
          id: "basic",
          name: "Basic Listing",
          price: 2999,
          duration: 30,
          features: ["30-day listing", "Up to 10 photos", "Basic vehicle details", "Email inquiries"],
        },
        {
          id: "featured",
          name: "Featured Listing",
          price: 4999,
          duration: 45,
          features: ["45-day listing", "Up to 25 photos", "Featured badge", "Priority placement", "Email + phone inquiries", "Social media promotion"],
          popular: true,
        },
        {
          id: "premium",
          name: "Premium Listing",
          price: 7999,
          duration: 60,
          features: ["60-day listing", "Unlimited photos", "Premium badge", "Top placement", "Video upload", "Vehiscore rating", "AI-powered description", "Dedicated support"],
        },
      ],
      dealer: [
        {
          id: "dealer_starter",
          name: "Starter",
          price: 4999,
          interval: "month",
          vehicleLimit: 25,
          features: ["Up to 25 listings", "Basic dealer page", "Lead notifications", "Monthly analytics"],
        },
        {
          id: "dealer_pro",
          name: "Professional",
          price: 9999,
          interval: "month",
          vehicleLimit: 100,
          features: ["Up to 100 listings", "Custom dealer page", "Priority placement", "Real-time analytics", "Lead management", "API access"],
          popular: true,
        },
        {
          id: "dealer_enterprise",
          name: "Enterprise",
          price: 24999,
          interval: "month",
          vehicleLimit: -1,
          features: ["Unlimited listings", "White-label options", "Dedicated support", "Custom integrations", "Advanced analytics", "Multi-location support", "Inventory feed automation"],
        },
      ],
    };

    if (type === "private") {
      return NextResponse.json({ packages: packages.privateSeller });
    }

    if (type === "dealer") {
      return NextResponse.json({ packages: packages.dealer });
    }

    return NextResponse.json({ packages });
  } catch (error) {
    console.error("Get packages error:", error);
    return NextResponse.json({ packages: {} });
  }
}
