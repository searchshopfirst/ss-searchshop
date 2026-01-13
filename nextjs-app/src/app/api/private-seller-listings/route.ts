import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { privateSellerListings } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const listings = await db.select().from(privateSellerListings).where(eq(privateSellerListings.userId, session.user.id)).orderBy(desc(privateSellerListings.createdAt));

    return NextResponse.json({ listings });
  } catch (error) {
    console.error("Get private seller listings error:", error);
    return NextResponse.json({ listings: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    const [listing] = await db.insert(privateSellerListings).values({
      userId: session.user.id,
      title: body.title,
      year: body.year,
      make: body.make,
      model: body.model,
      price: body.price,
      description: body.description || null,
      location: body.location || null,
      contactName: body.contactName || null,
      contactEmail: body.contactEmail || null,
      contactPhone: body.contactPhone || null,
      status: "pending"
    }).returning();

    return NextResponse.json({ listing }, { status: 201 });
  } catch (error) {
    console.error("Create private seller listing error:", error);
    return NextResponse.json({ error: "Failed to create listing" }, { status: 500 });
  }
}
