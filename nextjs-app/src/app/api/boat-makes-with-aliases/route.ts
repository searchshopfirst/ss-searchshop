import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { boatMakes, boatMakeAliases, boatTypes, vehicles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function GET() {
  try {
    const makes = await db
      .select()
      .from(boatMakes)
      .orderBy(boatMakes.sortOrder, boatMakes.displayName);

    // Get aliases for each make
    const makesWithAliases = await Promise.all(
      makes.map(async (make) => {
        const aliases = await db
          .select()
          .from(boatMakeAliases)
          .where(eq(boatMakeAliases.boatMakeId, make.id))
          .orderBy(boatMakeAliases.aliasText);

        // Get most common type(s) for this make from vehicles
        const typeInfo = await db
          .select({
            typeId: vehicles.boatTypeId,
            typeName: boatTypes.displayName,
            count: sql<number>`count(*)::int`,
          })
          .from(vehicles)
          .leftJoin(boatTypes, eq(vehicles.boatTypeId, boatTypes.id))
          .where(eq(vehicles.boatMakeId, make.id))
          .groupBy(vehicles.boatTypeId, boatTypes.displayName)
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
    console.error("Get boat makes with aliases error:", error);
    return NextResponse.json({ makes: [] });
  }
}
