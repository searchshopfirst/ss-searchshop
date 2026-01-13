import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { privateSellerListings, users } from "@/lib/db/schema";
import { eq, desc, sql, and } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const offset = (page - 1) * limit;

    const conditions = [];
    if (status) {
      conditions.push(eq(privateSellerListings.status, status as any));
    }

    const listings = await db
      .select({
        id: privateSellerListings.id,
        title: privateSellerListings.title,
        rvType: privateSellerListings.rvType,
        status: privateSellerListings.status,
        price: privateSellerListings.price,
        sellerId: privateSellerListings.userId,
        sellerEmail: users.email,
        createdAt: privateSellerListings.createdAt,
      })
      .from(privateSellerListings)
      .leftJoin(users, eq(privateSellerListings.userId, users.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(privateSellerListings.createdAt))
      .limit(limit)
      .offset(offset);

    const [totalResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(privateSellerListings)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    const [stats] = await db
      .select({
        total: sql<number>`count(*)::int`,
        pending: sql<number>`count(*) filter (where ${privateSellerListings.status} = 'draft')::int`,
        active: sql<number>`count(*) filter (where ${privateSellerListings.status} = 'live')::int`,
        rejected: sql<number>`count(*) filter (where ${privateSellerListings.status} = 'rejected')::int`,
      })
      .from(privateSellerListings);

    const total = totalResult?.count || 0;

    return NextResponse.json({
      listings: listings.map(l => ({
        id: l.id,
        title: l.title,
        price: l.price,
        vertical: "rv",
        status: l.status,
        sellerId: l.sellerId,
        sellerEmail: l.sellerEmail,
        createdAt: l.createdAt?.toISOString(),
        views: 0,
        inquiries: 0,
        featured: false,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      stats: {
        total: stats?.total || 0,
        pending: stats?.pending || 0,
        active: stats?.active || 0,
        rejected: stats?.rejected || 0,
      },
    });
  } catch (error) {
    console.error("Private listings error:", error);
    return NextResponse.json({ listings: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 }, stats: {} });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action, listingId, reason } = body;

    if (!listingId) {
      return NextResponse.json({ error: "listingId required" }, { status: 400 });
    }

    if (action === "approve") {
      await db
        .update(privateSellerListings)
        .set({ status: "approved" })
        .where(eq(privateSellerListings.id, listingId));

      return NextResponse.json({
        success: true,
        listingId,
        status: "active",
        approvedAt: new Date().toISOString(),
      });
    }

    if (action === "reject") {
      if (!reason) {
        return NextResponse.json({ error: "Rejection reason required" }, { status: 400 });
      }
      await db
        .update(privateSellerListings)
        .set({ status: "rejected" })
        .where(eq(privateSellerListings.id, listingId));

      return NextResponse.json({
        success: true,
        listingId,
        status: "rejected",
        reason,
        rejectedAt: new Date().toISOString(),
      });
    }

    if (action === "feature") {
      return NextResponse.json({
        success: true,
        listingId,
        featured: true,
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Private listings action error:", error);
    return NextResponse.json({ error: "Action failed" }, { status: 500 });
  }
}
