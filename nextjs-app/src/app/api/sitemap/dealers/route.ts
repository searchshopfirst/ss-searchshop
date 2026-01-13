import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dealers } from "@/lib/db/schema";
import { sql, desc } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = 1000;
    const offset = (page - 1) * limit;

    const dealerList = await db.select({ id: dealers.id, name: dealers.name, updatedAt: dealers.updatedAt }).from(dealers).orderBy(desc(dealers.updatedAt)).limit(limit).offset(offset);
    const [total] = await db.select({ count: sql<number>`count(*)::int` }).from(dealers);

    const urls = dealerList.map(d => ({
      loc: `/dealers/${d.id}/${(d.name || "").toLowerCase().replace(/\s+/g, "-")}`,
      lastmod: d.updatedAt ? new Date(d.updatedAt).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
      priority: 0.7
    }));

    return NextResponse.json({ page, urls, totalPages: Math.ceil((total?.count || 0) / limit) });
  } catch (error) {
    console.error("Sitemap dealers error:", error);
    return NextResponse.json({ page: 1, urls: [], totalPages: 0 });
  }
}
