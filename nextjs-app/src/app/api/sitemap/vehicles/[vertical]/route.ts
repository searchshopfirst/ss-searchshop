import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, sql, desc } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string }> }
) {
  try {
    const { vertical } = await params;
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = 1000;
    const offset = (page - 1) * limit;

    const vehicleList = await db.select({ id: vehicles.id, make: vehicles.make, model: vehicles.model, createdAt: vehicles.createdAt }).from(vehicles).where(eq(vehicles.vertical, vertical)).orderBy(desc(vehicles.createdAt)).limit(limit).offset(offset);

    const [total] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles).where(eq(vehicles.vertical, vertical));

    const urls = vehicleList.map(v => ({
      loc: `/${vertical}/${v.id}/${(v.make || "").toLowerCase().replace(/\s+/g, "-")}-${(v.model || "").toLowerCase().replace(/\s+/g, "-")}`,
      lastmod: v.createdAt ? new Date(v.createdAt).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
      priority: 0.8
    }));

    return NextResponse.json({ vertical, page, urls, totalPages: Math.ceil((total?.count || 0) / limit) });
  } catch (error) {
    console.error("Sitemap vehicles error:", error);
    return NextResponse.json({ vertical: (await params).vertical, page: 1, urls: [], totalPages: 0 });
  }
}
