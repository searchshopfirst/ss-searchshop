import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles, unmatchedValues } from "@/lib/db/schema";
import { sql, eq, and } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vertical, entityType } = body;

    const conditions = [];
    if (vertical) {
      conditions.push(eq(unmatchedValues.vertical, vertical));
    }
    if (entityType) {
      conditions.push(eq(unmatchedValues.entityType, entityType));
    }

    const allUnmatched = await db
      .select()
      .from(unmatchedValues)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    let updated = 0;

    for (const value of allUnmatched) {
      let countQuery;
      
      if (value.entityType === "make") {
        countQuery = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(sql`LOWER(${vehicles.vertical}) = LOWER(${value.vertical}) AND LOWER(${vehicles.make}) = LOWER(${value.rawValue})`);
      } else if (value.entityType === "model") {
        countQuery = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(vehicles)
          .where(sql`LOWER(${vehicles.vertical}) = LOWER(${value.vertical}) AND LOWER(${vehicles.model}) = LOWER(${value.rawValue})`);
      } else {
        continue;
      }

      const newCount = countQuery[0]?.count || 0;
      
      if (newCount !== value.frequency) {
        await db
          .update(unmatchedValues)
          .set({ frequency: newCount })
          .where(eq(unmatchedValues.id, value.id));
        updated++;
      }
    }

    return NextResponse.json({
      success: true,
      updated,
      total: allUnmatched.length,
      message: `Recalculated ${updated} of ${allUnmatched.length} unmatched values`,
    });
  } catch (error) {
    console.error("Recalculate unmatched values error:", error);
    return NextResponse.json({ error: "Failed to recalculate" }, { status: 500 });
  }
}
