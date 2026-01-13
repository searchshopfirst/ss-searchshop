import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { heroSections } from "@/lib/db/schema";

const DEFAULT_HERO_CONTENT = [
  {
    pageSlug: "sell",
    pageName: "Sell Your Vehicle",
    title: "Sell Today, Hassle-Free",
    subtitle: "List in 5 minutes on our secure marketplace. Sell fast and earn thousands more than dealer trade-in.",
    buttonText: "Get Started",
    buttonAction: "#vehicle-selector",
    displayOrder: 1,
  },
  {
    pageSlug: "reviews",
    pageName: "Reviews & Ratings",
    title: "Reviews & Ratings",
    subtitle: "Real experiences from real owners to help you make informed decisions.",
    badgeText: "Trusted Reviews",
    badgeIcon: "Star",
    backgroundImage: "/stock_images/aerial_view_of_open__a0f21f45.jpg",
    displayOrder: 2,
  },
  {
    pageSlug: "for-dealers",
    pageName: "For Dealers",
    title: "Grow Your Dealership with Searchshop",
    subtitle: "Join 500+ trusted dealers reaching millions of qualified buyers across RVs, boats, motorcycles, ATVs, autos, and snowmobiles.",
    buttonText: "Get Started Today",
    buttonAction: "#contact-form",
    displayOrder: 3,
  },
  {
    pageSlug: "contact",
    pageName: "Contact Us",
    title: "Get in Touch",
    subtitle: "Whether you're looking to advertise, need support, or want to explore partnership opportunities, we're here to help.",
    displayOrder: 4,
  },
  {
    pageSlug: "resources",
    pageName: "Resources & Tools",
    title: "Resources & Tools",
    subtitle: "Everything you need to make informed decisions about your vehicle purchase.",
    displayOrder: 5,
  },
  {
    pageSlug: "how-it-works",
    pageName: "How It Works",
    title: "How Searchshop Works",
    subtitle: "America's largest multi-vehicle marketplace connects you with trusted dealers to find your perfect vehicle.",
    displayOrder: 6,
  },
  {
    pageSlug: "buyers-guide",
    pageName: "Buyers Guide",
    title: "Vehicle Buyers Guides",
    subtitle: "Find your perfect match with expert advice for every vehicle type.",
    badgeText: "Scout Guides",
    badgeIcon: "Sparkles",
    badgeVariant: "scout",
    displayOrder: 7,
  },
  {
    pageSlug: "vehiscore",
    pageName: "Vehiscore Matching",
    title: "Find Your Perfect Match",
    subtitle: "Answer a few simple questions and we'll discover vehicles tailored to your needs.",
    badgeText: "Vehiscore",
    badgeIcon: "Sparkles",
    badgeVariant: "scout",
    displayOrder: 8,
  },
  {
    pageSlug: "accessories",
    pageName: "Accessories",
    title: "Top Brand Accessories",
    subtitle: "Curated selections to enhance your vehicle and elevate your adventures.",
    badgeText: "Scout Accessory Picks",
    badgeIcon: "Sparkles",
    badgeVariant: "scout",
    displayOrder: 9,
  },
  {
    pageSlug: "explore",
    pageName: "Explore Vehicles",
    title: "Explore All Vehicles",
    subtitle: "Browse thousands of vehicles across six categories. Find exactly what you're looking for.",
    badgeText: "Discover Your Next Adventure",
    badgeIcon: "Sparkles",
    backgroundImage: "/stock_images/aerial_view_of_open__a0f21f45.jpg",
    displayOrder: 10,
  },
  {
    pageSlug: "dealers",
    pageName: "Find a Dealer",
    title: "Find a Dealer",
    subtitle: "Browse verified dealers across all vehicle categories with great inventory and excellent service.",
    badgeText: "Trusted Dealers Nationwide",
    badgeIcon: "Building2",
    backgroundImage: "/stock_images/aerial_view_of_open__a0f21f45.jpg",
    displayOrder: 11,
  },
];

export async function POST() {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    let count = 0;
    
    for (const hero of DEFAULT_HERO_CONTENT) {
      try {
        await db.insert(heroSections).values({
          ...hero,
          enabled: true,
        });
        count++;
      } catch (error: any) {
        if (error.code === "23505") {
          continue;
        }
        throw error;
      }
    }
    
    return NextResponse.json({ success: true, count, total: DEFAULT_HERO_CONTENT.length });
  } catch (error) {
    console.error("Error seeding hero sections:", error);
    return NextResponse.json({ error: "Failed to seed hero sections" }, { status: 500 });
  }
}
