import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles, unmatchedValues } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vertical = "rv", entityType = "make" } = body;

    let added = 0;

    if (entityType === "make") {
      const distinctMakes = await db
        .selectDistinct({ value: vehicles.make })
        .from(vehicles)
        .where(sql`LOWER(${vehicles.vertical}) = LOWER(${vertical}) AND ${vehicles.make} IS NOT NULL AND ${vehicles.make} != ''`)
        .limit(500);

      for (const item of distinctMakes) {
        if (item.value) {
          try {
            await db.insert(unmatchedValues).values({
              vertical,
              entityType,
              rawValue: item.value,
              frequency: 1,
            }).onConflictDoNothing();
            added++;
          } catch (e) {
          }
        }
      }
    }

    return NextResponse.json({
      success: true,
      added,
      message: `Populated ${added} unmatched ${entityType} values for ${vertical}`,
    });
  } catch (error) {
    console.error("Populate unmatched values error:", error);
    return NextResponse.json({ error: "Failed to populate" }, { status: 500 });
  }
}
