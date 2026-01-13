import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { savedVehicles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ count: 0 });
  }

  try {
    const userId = session.user.id;

    const result = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(savedVehicles)
      .where(eq(savedVehicles.userId, userId));

    return NextResponse.json({ count: result[0]?.count || 0 });
  } catch (error) {
    console.error("Count saved vehicles error:", error);
    return NextResponse.json({ count: 0 });
  }
}
