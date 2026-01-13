import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { autoMakes, autoMakeAliases, autoTypes, vehicles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function GET() {
  try {
    const makes = await db
      .select()
      .from(autoMakes)
      .orderBy(autoMakes.sortOrder, autoMakes.displayName);

    // Get aliases for each make
    const makesWithAliases = await Promise.all(
      makes.map(async (make) => {
        const aliases = await db
          .select()
          .from(autoMakeAliases)
          .where(eq(autoMakeAliases.autoMakeId, make.id))
          .orderBy(autoMakeAliases.aliasText);

        // Get most common type(s) for this make from vehicles
        const typeInfo = await db
          .select({
            typeId: vehicles.autoTypeId,
            typeName: autoTypes.displayName,
            count: sql<number>`count(*)::int`,
          })
          .from(vehicles)
          .leftJoin(autoTypes, eq(vehicles.autoTypeId, autoTypes.id))
          .where(eq(vehicles.autoMakeId, make.id))
          .groupBy(vehicles.autoTypeId, autoTypes.displayName)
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
    console.error("Get auto makes with aliases error:", error);
    return NextResponse.json({ makes: [] });
  }
}
