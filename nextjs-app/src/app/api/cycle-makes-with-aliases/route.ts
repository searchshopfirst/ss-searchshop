import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { cycleMakes, cycleMakeAliases, cycleTypes, vehicles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function GET() {
  try {
    const makes = await db
      .select()
      .from(cycleMakes)
      .orderBy(cycleMakes.sortOrder, cycleMakes.displayName);

    // Get aliases for each make
    const makesWithAliases = await Promise.all(
      makes.map(async (make) => {
        const aliases = await db
          .select()
          .from(cycleMakeAliases)
          .where(eq(cycleMakeAliases.cycleMakeId, make.id))
          .orderBy(cycleMakeAliases.aliasText);

        // Get most common type(s) for this make from vehicles
        const typeInfo = await db
          .select({
            typeId: vehicles.cycleTypeId,
            typeName: cycleTypes.displayName,
            count: sql<number>`count(*)::int`,
          })
          .from(vehicles)
          .leftJoin(cycleTypes, eq(vehicles.cycleTypeId, cycleTypes.id))
          .where(eq(vehicles.cycleMakeId, make.id))
          .groupBy(vehicles.cycleTypeId, cycleTypes.displayName)
          .orderBy(sql`count(*) DESC`)
          .limit(3);

        return { 
          ...make, 
          aliases,
          types: typeInfo.map(t => t.typeName).filter(Boolean)
        };
      })
    );

    return NextResponse.json({ makes: makesWithAliases });
  } catch (error) {
    console.error("Get cycle makes with aliases error:", error);
    return NextResponse.json({ makes: [] });
  }
}
