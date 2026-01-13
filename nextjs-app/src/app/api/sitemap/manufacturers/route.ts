import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { manufacturers } from "@/lib/db/schema";
import { desc } from "drizzle-orm";

export async function GET() {
  try {
    const manufacturerList = await db.select().from(manufacturers).orderBy(desc(manufacturers.updatedAt)).limit(500);

    const urls = manufacturerList.map(m => ({
      loc: `/manufacturers/${m.vertical || "rv"}/${(m.name || "").toLowerCase().replace(/\s+/g, "-")}`,
      lastmod: m.updatedAt ? new Date(m.updatedAt).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
      priority: 0.6
    }));

    return NextResponse.json({ urls });
  } catch (error) {
    console.error("Sitemap manufacturers error:", error);
    return NextResponse.json({ urls: [] });
  }
}
