import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { lineItems } from "@/lib/db/schema";
import { desc, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const zoneId = searchParams.get("zoneId");

    let items;
    if (zoneId) {
      items = await db
        .select()
        .from(lineItems)
        .where(sql`${lineItems.zoneIds} @> ARRAY[${zoneId}]::text[]`)
        .orderBy(desc(lineItems.createdAt))
        .limit(100);
    } else {
      items = await db
        .select()
        .from(lineItems)
        .orderBy(desc(lineItems.createdAt))
        .limit(100);
    }

    return NextResponse.json({ lineItems: items });
  } catch (error) {
    console.error("Get line items error:", error);
    return NextResponse.json({ lineItems: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    const [item] = await db
      .insert(lineItems)
      .values({
        name: body.name,
        advertiser: body.advertiser,
        zoneIds: body.zoneId ? [body.zoneId] : [],
        startAt: body.startDate ? new Date(body.startDate) : new Date(),
        endAt: body.endDate ? new Date(body.endDate) : null,
        status: "active",
      })
      .returning();

    return NextResponse.json({ lineItem: item }, { status: 201 });
  } catch (error) {
    console.error("Create line item error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
