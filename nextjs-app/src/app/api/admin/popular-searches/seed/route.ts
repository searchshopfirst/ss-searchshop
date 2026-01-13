import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { popularSearches } from "@/lib/db/schema";

const seedData = [
  { name: "Grand Design RVs", url: "/rv/search?q=Grand+Design", zone: "root_home", vertical: "rv", sortOrder: 1 },
  { name: "Keystone RVs", url: "/rv/search?q=Keystone", zone: "root_home", vertical: "rv", sortOrder: 2 },
  { name: "Forest River RVs", url: "/rv/search?q=Forest+River", zone: "root_home", vertical: "rv", sortOrder: 3 },
  { name: "Fifth Wheels", url: "/rv/search?rvType=fifth-wheel", zone: "root_home", vertical: "rv", sortOrder: 4 },
  { name: "Class A Motorhomes", url: "/rv/search?rvType=class-a-motorhome", zone: "root_home", vertical: "rv", sortOrder: 5 },
  { name: "Class C Motorhomes", url: "/rv/search?rvType=class-c-motorhome", zone: "root_home", vertical: "rv", sortOrder: 6 },
  { name: "Travel Trailers", url: "/rv/search?rvType=travel-trailer", zone: "root_home", vertical: "rv", sortOrder: 7 },
  { name: "Winnebago RVs", url: "/rv/search?q=Winnebago", zone: "root_home", vertical: "rv", sortOrder: 8 },
  { name: "Center Console Boats", url: "/boat/search?boatType=center-console", zone: "root_home", vertical: "boat", sortOrder: 9 },
  { name: "Bowrider Boats", url: "/boat/search?boatType=bowrider", zone: "root_home", vertical: "boat", sortOrder: 10 },
  { name: "Chevrolet Vehicles", url: "/auto/search?q=Chevrolet", zone: "root_home", vertical: "auto", sortOrder: 11 },
  { name: "Ford Vehicles", url: "/auto/search?q=Ford", zone: "root_home", vertical: "auto", sortOrder: 12 },
  { name: "Toyota Vehicles", url: "/auto/search?q=Toyota", zone: "root_home", vertical: "auto", sortOrder: 13 },
  { name: "Jeep SUVs", url: "/auto/search?q=Jeep", zone: "root_home", vertical: "auto", sortOrder: 14 },
  { name: "Can-Am ATVs", url: "/atv/search?q=Can-Am", zone: "root_home", vertical: "atv", sortOrder: 15 },
  { name: "Polaris ATVs", url: "/atv/search?q=Polaris", zone: "root_home", vertical: "atv", sortOrder: 16 },
  { name: "Kawasaki Motorcycles", url: "/cycle/search?q=Kawasaki", zone: "root_home", vertical: "cycle", sortOrder: 17 },
  { name: "Yamaha Motorcycles", url: "/cycle/search?q=Yamaha", zone: "root_home", vertical: "cycle", sortOrder: 18 },
  { name: "Forest River RVs", url: "/rv/search?q=Forest+River", zone: "rv_home", vertical: "rv", sortOrder: 1 },
  { name: "Grand Design RVs", url: "/rv/search?q=Grand+Design", zone: "rv_home", vertical: "rv", sortOrder: 2 },
  { name: "Keystone RVs", url: "/rv/search?q=Keystone", zone: "rv_home", vertical: "rv", sortOrder: 3 },
  { name: "Fifth Wheels", url: "/rv/search?rvType=fifth-wheel", zone: "rv_home", vertical: "rv", sortOrder: 4 },
  { name: "Class A Motorhomes", url: "/rv/search?rvType=class-a-motorhome", zone: "rv_home", vertical: "rv", sortOrder: 5 },
  { name: "Class C Motorhomes", url: "/rv/search?rvType=class-c-motorhome", zone: "rv_home", vertical: "rv", sortOrder: 6 },
  { name: "Travel Trailers", url: "/rv/search?rvType=travel-trailer", zone: "rv_home", vertical: "rv", sortOrder: 7 },
  { name: "Winnebago RVs", url: "/rv/search?q=Winnebago", zone: "rv_home", vertical: "rv", sortOrder: 8 },
  { name: "Jayco RVs", url: "/rv/search?q=Jayco", zone: "rv_home", vertical: "rv", sortOrder: 9 },
  { name: "Coachmen RVs", url: "/rv/search?q=Coachmen", zone: "rv_home", vertical: "rv", sortOrder: 10 },
  { name: "Center Console Boats", url: "/boat/search?boatType=center-console", zone: "boat_home", vertical: "boat", sortOrder: 1 },
  { name: "Bowrider Boats", url: "/boat/search?boatType=bowrider", zone: "boat_home", vertical: "boat", sortOrder: 2 },
  { name: "Pontoon Boats", url: "/boat/search?boatType=pontoon", zone: "boat_home", vertical: "boat", sortOrder: 3 },
  { name: "Bass Boats", url: "/boat/search?boatType=bass-boat", zone: "boat_home", vertical: "boat", sortOrder: 4 },
  { name: "Sea Ray Boats", url: "/boat/search?q=Sea+Ray", zone: "boat_home", vertical: "boat", sortOrder: 5 },
  { name: "Boston Whaler", url: "/boat/search?q=Boston+Whaler", zone: "boat_home", vertical: "boat", sortOrder: 6 },
  { name: "Yamaha PWC", url: "/boat/search?q=Yamaha", zone: "boat_home", vertical: "boat", sortOrder: 7 },
  { name: "Sea-Doo PWC", url: "/boat/search?q=Sea-Doo", zone: "boat_home", vertical: "boat", sortOrder: 8 },
];

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const existing = await db.select().from(popularSearches).limit(1);
    if (existing.length > 0) {
      return NextResponse.json({ 
        success: true, 
        created: 0, 
        skipped: seedData.length,
        message: "Popular searches already seeded" 
      });
    }

    const inserted = await db.insert(popularSearches).values(seedData).returning();

    return NextResponse.json({ 
      success: true, 
      created: inserted.length, 
      skipped: 0 
    });
  } catch (error) {
    console.error("Seed popular searches error:", error);
    return NextResponse.json({ error: "Failed to seed" }, { status: 500 });
  }
}
