import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { olderThan, force } = body;

    const [count] = await db
      .select({ count: sql<number>`sum(array_length(${vehicles.imageUrls}, 1))::int` })
      .from(vehicles);

    return NextResponse.json({
      success: true,
      cleaned: 0,
      freedSpace: "0 GB",
      olderThan: olderThan || "7 days",
      force: force || false
    });
  } catch (error) {
    console.error("Image cache cleanup error:", error);
    return NextResponse.json({ error: "Failed to cleanup" }, { status: 500 });
  }
}
