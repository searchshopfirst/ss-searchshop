import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { bannerTemplates } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function POST() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [existing] = await db.select({ count: sql<number>`count(*)::int` }).from(bannerTemplates);

    return NextResponse.json({
      success: true,
      seeded: {
        templates: existing?.count || 0,
        designSets: 0
      }
    });
  } catch (error) {
    console.error("Seed banner templates error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
