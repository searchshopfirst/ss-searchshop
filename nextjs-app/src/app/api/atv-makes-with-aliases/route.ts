import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { atvMakes, atvMakeAliases, atvTypes, vehicles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function GET() {
  try {
    const makes = await db
      .select()
      .from(atvMakes)
      .orderBy(atvMakes.sortOrder, atvMakes.displayName);

    // Get aliases for each make
    const makesWithAliases = await Promise.all(
      makes.map(async (make) => {
        const aliases = await db
          .select()
          .from(atvMakeAliases)
          .where(eq(atvMakeAliases.atvMakeId, make.id))
          .orderBy(atvMakeAliases.aliasText);

        // Get most common type(s) for this make from vehicles
        const typeInfo = await db
          .select({
            typeId: vehicles.atvTypeId,
            typeName: atvTypes.displayName,
            count: sql<number>`count(*)::int`,
          })
          .from(vehicles)
          .leftJoin(atvTypes, eq(vehicles.atvTypeId, atvTypes.id))
          .where(eq(vehicles.atvMakeId, make.id))
          .groupBy(vehicles.atvTypeId, atvTypes.displayName)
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
    console.error("Get ATV makes with aliases error:", error);
    return NextResponse.json({ makes: [] });
  }
}
