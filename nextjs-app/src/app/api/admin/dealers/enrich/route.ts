import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { dealerId, data } = body;

    if (!dealerId) {
      return NextResponse.json({ error: "dealerId required" }, { status: 400 });
    }

    const [dealer] = await db
      .select()
      .from(dealers)
      .where(eq(dealers.id, dealerId))
      .limit(1);

    if (!dealer) {
      return NextResponse.json({ error: "Dealer not found" }, { status: 404 });
    }

    if (data) {
      await db
        .update(dealers)
        .set({
          phone: data.phone || dealer.phone,
          website: data.website || dealer.website,
          description: data.description || dealer.description,
        })
        .where(eq(dealers.id, dealerId));
    }

    return NextResponse.json({
      success: true,
      dealerId,
      enriched: data || {}
    });
  } catch (error) {
    console.error("Enrich error:", error);
    return NextResponse.json({ error: "Enrichment failed" }, { status: 500 });
  }
}
