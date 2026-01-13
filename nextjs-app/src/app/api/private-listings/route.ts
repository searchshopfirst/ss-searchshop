import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { privateSellerListings, users } from "@/lib/db/schema";
import { eq, and, desc, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const limit = parseInt(searchParams.get("limit") || "50");
  const offset = parseInt(searchParams.get("offset") || "0");

  try {
    if (session?.user?.role === "admin") {
      const conditions = [];
      if (status) {
        conditions.push(eq(privateSellerListings.status, status as "draft" | "pending_payment" | "pending_approval" | "approved" | "live" | "rejected" | "expired" | "sold"));
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const listings = await db
        .select({
          id: privateSellerListings.id,
          title: privateSellerListings.title,
          price: privateSellerListings.price,
          status: privateSellerListings.status,
          createdAt: privateSellerListings.createdAt,
          year: privateSellerListings.year,
          make: privateSellerListings.make,
          model: privateSellerListings.model,
        })
        .from(privateSellerListings)
        .leftJoin(users, eq(privateSellerListings.userId, users.id))
        .where(whereClause)
        .orderBy(desc(privateSellerListings.createdAt))
        .limit(limit)
        .offset(offset);

      return NextResponse.json({ listings });
    }

    if (session?.user) {
      const userListings = await db
        .select({
          id: privateSellerListings.id,
          title: privateSellerListings.title,
          price: privateSellerListings.price,
          status: privateSellerListings.status,
          createdAt: privateSellerListings.createdAt,
          year: privateSellerListings.year,
          make: privateSellerListings.make,
          model: privateSellerListings.model,
        })
        .from(privateSellerListings)
        .where(eq(privateSellerListings.userId, session.user.id))
        .orderBy(desc(privateSellerListings.createdAt));

      return NextResponse.json({ listings: userListings });
    }

    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  } catch (error) {
    console.error("Private listings fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch listings" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    
    const listing = await db
      .insert(privateSellerListings)
      .values({
        packageTier: body.packageTier || "starter",
        year: body.year,
        make: body.make,
        model: body.model,
        price: body.price?.toString() || "0",
        title: body.title || `${body.year} ${body.make} ${body.model}`,
        description: body.description || "",
        mileage: body.mileage || 0,
        city: body.city || "",
        state: body.state || "",
        zipcode: body.zipcode || "",
        sellerEmail: session.user.email || "",
        status: "draft",
      })
      .returning();

    return NextResponse.json({ listing: listing[0] }, { status: 201 });
  } catch (error) {
    console.error("Private listing create error:", error);
    return NextResponse.json({ error: "Failed to create listing" }, { status: 500 });
  }
}
