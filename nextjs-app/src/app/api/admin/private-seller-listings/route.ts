import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { privateSellerListings, users } from "@/lib/db/schema";
import { eq, desc, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    let listings;
    if (status) {
      listings = await db
        .select({
          id: privateSellerListings.id,
          title: privateSellerListings.title,
          userId: privateSellerListings.userId,
          status: privateSellerListings.status,
          price: privateSellerListings.price,
          createdAt: privateSellerListings.createdAt,
          sellerName: users.displayName,
        })
        .from(privateSellerListings)
        .leftJoin(users, eq(privateSellerListings.userId, users.id))
        .where(sql`${privateSellerListings.status} = ${status}`)
        .orderBy(desc(privateSellerListings.createdAt))
        .limit(100);
    } else {
      listings = await db
        .select({
          id: privateSellerListings.id,
          title: privateSellerListings.title,
          userId: privateSellerListings.userId,
          status: privateSellerListings.status,
          price: privateSellerListings.price,
          createdAt: privateSellerListings.createdAt,
          sellerName: users.displayName,
        })
        .from(privateSellerListings)
        .leftJoin(users, eq(privateSellerListings.userId, users.id))
        .orderBy(desc(privateSellerListings.createdAt))
        .limit(100);
    }

    return NextResponse.json({ listings });
  } catch (error) {
    console.error("Get private listings error:", error);
    return NextResponse.json({ listings: [] });
  }
}
