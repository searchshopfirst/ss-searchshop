import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { scraperDealerMappings, dealers } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    const mappings = await db
      .select()
      .from(scraperDealerMappings)
      .orderBy(desc(scraperDealerMappings.createdAt))
      .limit(100);

    const formatted = await Promise.all(mappings.map(async m => {
      let mappedDealerName = null;
      if (m.dealerId) {
        const [dealer] = await db
          .select({ name: dealers.name })
          .from(dealers)
          .where(eq(dealers.id, m.dealerId))
          .limit(1);
        mappedDealerName = dealer?.name;
      }

      return {
        id: m.id,
        scraperDealerName: m.scraperDealerName,
        mappedDealerId: m.dealerId,
        mappedDealerName,
        status: m.isActive ? "mapped" : "unmapped",
        vehicleCount: m.totalRecordsMapped || 0,
      };
    }));

    const filtered = status ? formatted.filter(m => m.status === status) : formatted;
    const mapped = formatted.filter(m => m.mappedDealerId).length;
    const unmapped = formatted.filter(m => !m.mappedDealerId).length;

    return NextResponse.json({ 
      mappings: filtered, 
      stats: { total: formatted.length, mapped, unmapped } 
    });
  } catch (error) {
    console.error("Dealer mappings error:", error);
    return NextResponse.json({ mappings: [], stats: {} });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { scraperDealerName, dealerId } = body;

    const [mapping] = await db
      .insert(scraperDealerMappings)
      .values({
        scraperDealerName,
        dealerId,
        isActive: true,
      })
      .returning();

    return NextResponse.json({
      mapping: { 
        id: mapping.id, 
        scraperDealerName, 
        mappedDealerId: dealerId, 
        status: "mapped" 
      }
    }, { status: 201 });
  } catch (error) {
    console.error("Create dealer mapping error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
