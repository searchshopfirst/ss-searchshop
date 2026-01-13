import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { snowmobileMakes, snowmobileMakeAliases, snowmobileTypes, vehicles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function GET() {
  try {
    const makes = await db
      .select()
      .from(snowmobileMakes)
      .orderBy(snowmobileMakes.sortOrder, snowmobileMakes.displayName);

    // Get aliases for each make
    const makesWithAliases = await Promise.all(
      makes.map(async (make) => {
        const aliases = await db
          .select()
          .from(snowmobileMakeAliases)
          .where(eq(snowmobileMakeAliases.snowmobileMakeId, make.id))
          .orderBy(snowmobileMakeAliases.aliasText);

        // Get most common type(s) for this make from vehicles
        const typeInfo = await db
          .select({
            typeId: vehicles.snowmobileTypeId,
            typeName: snowmobileTypes.displayName,
            count: sql<number>`count(*)::int`,
          })
          .from(vehicles)
          .leftJoin(snowmobileTypes, eq(vehicles.snowmobileTypeId, snowmobileTypes.id))
          .where(eq(vehicles.snowmobileMakeId, make.id))
          .groupBy(vehicles.snowmobileTypeId, snowmobileTypes.displayName)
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
    console.error("Get snowmobile makes with aliases error:", error);
    return NextResponse.json({ makes: [] });
  }
}
