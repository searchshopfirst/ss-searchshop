import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { scraperDealerMappings, dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const [mapping] = await db
      .select()
      .from(scraperDealerMappings)
      .where(eq(scraperDealerMappings.id, id))
      .limit(1);

    if (!mapping) {
      return NextResponse.json({ error: "Mapping not found" }, { status: 404 });
    }

    let dealerName = null;
    if (mapping.dealerId) {
      const [dealer] = await db
        .select({ name: dealers.name })
        .from(dealers)
        .where(eq(dealers.id, mapping.dealerId))
        .limit(1);
      dealerName = dealer?.name;
    }

    return NextResponse.json({
      mapping: {
        id: mapping.id,
        scraperName: mapping.scraperDealerName,
        dealerId: mapping.dealerId,
        dealerName,
        createdAt: mapping.createdAt?.toISOString()
      }
    });
  } catch (error) {
    console.error("Get mapping error:", error);
    return NextResponse.json({ error: "Failed to get" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();

    await db
      .update(scraperDealerMappings)
      .set({
        dealerId: body.dealerId,
        updatedAt: new Date(),
      })
      .where(eq(scraperDealerMappings.id, id));

    return NextResponse.json({ mapping: { id, ...body } });
  } catch (error) {
    console.error("Update mapping error:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    await db.delete(scraperDealerMappings).where(eq(scraperDealerMappings.id, id));

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete mapping error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
