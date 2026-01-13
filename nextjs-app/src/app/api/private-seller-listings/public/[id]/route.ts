import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { privateSellerListings, listingPhotos } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const [listing] = await db.select().from(privateSellerListings).where(eq(privateSellerListings.id, parseInt(id))).limit(1);

    if (!listing || listing.status !== "live") {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const photos = await db.select().from(listingPhotos).where(eq(listingPhotos.listingId, parseInt(id)));

    return NextResponse.json({
      listing: {
        id: listing.id,
        title: listing.title,
        price: listing.price,
        year: listing.year,
        make: listing.make,
        model: listing.model,
        description: listing.description,
        photos: photos.map(p => p.url),
        location: listing.location,
        contactInfo: { 
          phone: listing.contactPhone ? listing.contactPhone.replace(/\d{4}$/, "****") : null,
          showEmail: false 
        }
      }
    });
  } catch (error) {
    console.error("Get public listing error:", error);
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
