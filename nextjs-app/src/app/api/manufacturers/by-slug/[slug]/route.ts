import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, and, eq, ilike } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const makeName = slug.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

    const makeData = await db
      .select({
        vertical: vehicles.vertical,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.isActive, true),
        eq(vehicles.status, 'In Stock'),
        ilike(vehicles.make, makeName)
      ))
      .groupBy(vehicles.vertical);

    const totalCount = makeData.reduce((sum, m) => sum + m.count, 0);
    const primaryVertical = makeData.length > 0 
      ? makeData.sort((a, b) => b.count - a.count)[0].vertical?.toLowerCase() 
      : 'rv';

    const popularModels = await db
      .select({
        name: vehicles.model,
        count: sql<number>`count(*)::int`,
      })
      .from(vehicles)
      .where(and(
        eq(vehicles.isActive, true),
        eq(vehicles.status, 'In Stock'),
        ilike(vehicles.make, makeName),
        sql`${vehicles.model} IS NOT NULL AND ${vehicles.model} != ''`
      ))
      .groupBy(vehicles.model)
      .orderBy(sql`count(*) DESC`)
      .limit(10);

    const manufacturer = {
      id: 1,
      name: makeName,
      slug,
      vertical: primaryVertical,
      logo: null,
      website: `https://${slug}.com`,
      description: `Leading manufacturer of quality ${primaryVertical === 'rv' ? 'recreational vehicles' : primaryVertical}s.`,
      founded: null,
      headquarters: null,
      vehicleCount: totalCount,
      popularModels: popularModels.map(m => ({ name: m.name, count: m.count })),
      aiContent: null,
    };

    return NextResponse.json({ manufacturer });
  } catch (error) {
    console.error("Manufacturer fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch manufacturer" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await params;
  
  try {
    const body = await request.json();
    
    const updated = {
      slug,
      ...body,
      updatedAt: new Date().toISOString(),
    };

    return NextResponse.json({ manufacturer: updated });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await params;
  return NextResponse.json({ success: true });
}
