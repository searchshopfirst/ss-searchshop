import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, isNotNull } from "drizzle-orm";

export async function POST() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [makes] = await db
      .select({ count: sql<number>`count(distinct ${vehicles.make})::int` })
      .from(vehicles)
      .where(isNotNull(vehicles.make));

    const [models] = await db
      .select({ count: sql<number>`count(distinct ${vehicles.model})::int` })
      .from(vehicles)
      .where(isNotNull(vehicles.model));

    const [types] = await db
      .select({ count: sql<number>`count(distinct ${vehicles.type})::int` })
      .from(vehicles)
      .where(isNotNull(vehicles.type));

    return NextResponse.json({
      success: true,
      rebuilt: {
        makes: makes?.count || 0,
        models: models?.count || 0,
        types: types?.count || 0
      },
      rebuiltAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Rebuild dictionary error:", error);
    return NextResponse.json({ error: "Failed to rebuild" }, { status: 500 });
  }
}
