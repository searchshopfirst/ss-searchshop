import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { privateSellerListings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vehicleId, paymentIntentId, listingId } = body;

    if (!vehicleId && !listingId) {
      return NextResponse.json({ error: "vehicleId or listingId required" }, { status: 400 });
    }

    const id = listingId || vehicleId;
    const [listing] = await db.select().from(privateSellerListings).where(eq(privateSellerListings.id, parseInt(id))).limit(1);

    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    return NextResponse.json({
      unlock: {
        id: Date.now(),
        vehicleId: id,
        contactInfo: {
          name: listing.contactName,
          email: listing.contactEmail,
          phone: listing.contactPhone
        },
        unlockedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error("Contact unlock error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
