import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { feedConfigs, dealers } from "@/lib/db/schema";
import { sql, desc } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [dealer] = await db
      .select({ id: dealers.id })
      .from(dealers)
      .limit(1);

    if (!dealer) {
      return NextResponse.json({ error: "No dealer found" }, { status: 400 });
    }

    const [feed] = await db
      .insert(feedConfigs)
      .values({
        dealerId: dealer.id,
        feedType: "csv",
        status: "active",
        connectionConfig: JSON.stringify({ source: "upload" }),
      })
      .returning();

    return NextResponse.json({
      success: true,
      fileId: feed.id,
      filename: "uploaded.csv",
      rowCount: 0,
      columns: [],
      uploadedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Upload CSV error:", error);
    return NextResponse.json({ error: "Failed to upload" }, { status: 500 });
  }
}
