import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { scraperDealerMappings, vehicles, dealers } from "@/lib/db/schema";
import { eq, sql, isNotNull, isNull } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const mapped = searchParams.get("mapped");

    const mappings = await db
      .select({
        id: scraperDealerMappings.id,
        scraperName: scraperDealerMappings.scraperDealerName,
        dealerId: scraperDealerMappings.dealerId,
      })
      .from(scraperDealerMappings)
      .limit(100);

    const dealerIds = mappings.map(m => m.dealerId).filter(Boolean);
    const dealerMap = new Map();

    if (dealerIds.length > 0) {
      const dealerNames = await db
        .select({ id: dealers.id, name: dealers.name })
        .from(dealers)
        .where(sql`${dealers.id} IN (${sql.join(dealerIds.map(id => sql`${id}`), sql`, `)})`);
      dealerNames.forEach(d => dealerMap.set(d.id, d.name));
    }

    let results = mappings.map(m => ({
      scraperName: m.scraperName,
      vehicleCount: 0,
      isMapped: !!m.dealerId,
      mappedTo: m.dealerId ? dealerMap.get(m.dealerId) || null : null,
    }));

    if (mapped === "true") results = results.filter(d => d.isMapped);
    if (mapped === "false") results = results.filter(d => !d.isMapped);

    return NextResponse.json({ dealers: results });
  } catch (error) {
    console.error("Get scraper dealers error:", error);
    return NextResponse.json({ dealers: [] });
  }
}
