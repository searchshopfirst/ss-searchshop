import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { sql, eq, count, desc } from "drizzle-orm";

import { db } from "@/lib/db";
import { 
  rvMakes, rvMakeAliases, vehicles,
  boatMakes, boatMakeAliases,
  cycleMakes, cycleMakeAliases,
  atvMakes, atvMakeAliases,
  snowmobileMakes, snowmobileMakeAliases,
  autoMakes, autoMakeAliases
} from "@/lib/db/schema";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical") || "rv";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "100");
    const offset = (page - 1) * limit;

    let makes: any[] = [];
    let totalCount = 0;

    if (vertical === "rv") {
      const countResult = await db.select({ count: count() }).from(rvMakes);
      totalCount = countResult[0]?.count || 0;

      const rvMakesData = await db
        .select({
          id: rvMakes.id,
          standardName: rvMakes.standardName,
          displayName: rvMakes.displayName,
          searchSlug: rvMakes.searchSlug,
          logoUrl: rvMakes.logoUrl,
          sortOrder: rvMakes.sortOrder,
          createdAt: rvMakes.createdAt,
        })
        .from(rvMakes)
        .orderBy(rvMakes.sortOrder, rvMakes.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(rvMakeAliases);
      
      const makeIds = rvMakesData.map(m => m.id);
      const typesPerMake = await db
        .select({
          make: vehicles.make,
          type: vehicles.type,
        })
        .from(vehicles)
        .where(eq(vehicles.vertical, "rv"))
        .groupBy(vehicles.make, vehicles.type);

      makes = rvMakesData.map(make => {
        const makeAliases = allAliases.filter(a => a.rvMakeId === make.id);
        const aliasTexts = [make.standardName.toLowerCase(), ...makeAliases.map(a => a.aliasText.toLowerCase())];
        const matchingTypes = typesPerMake
          .filter(t => t.make && aliasTexts.includes(t.make.toLowerCase()))
          .map(t => t.type)
          .filter((v, i, a) => v && a.indexOf(v) === i);
        
        return {
          ...make,
          aliases: makeAliases,
          types: matchingTypes
        };
      });
    } else if (vertical === "boat") {
      const countResult = await db.select({ count: count() }).from(boatMakes);
      totalCount = countResult[0]?.count || 0;

      const boatMakesData = await db
        .select({
          id: boatMakes.id,
          standardName: boatMakes.standardName,
          displayName: boatMakes.displayName,
          searchSlug: boatMakes.searchSlug,
          logoUrl: boatMakes.logoUrl,
          sortOrder: boatMakes.sortOrder,
          createdAt: boatMakes.createdAt,
        })
        .from(boatMakes)
        .orderBy(boatMakes.sortOrder, boatMakes.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(boatMakeAliases);

      const typesPerMake = await db
        .select({
          make: vehicles.make,
          type: vehicles.type,
        })
        .from(vehicles)
        .where(eq(vehicles.vertical, "boat"))
        .groupBy(vehicles.make, vehicles.type);

      makes = boatMakesData.map(make => {
        const makeAliases = allAliases.filter(a => a.boatMakeId === make.id);
        const aliasTexts = [make.standardName.toLowerCase(), ...makeAliases.map(a => a.aliasText.toLowerCase())];
        const matchingTypes = typesPerMake
          .filter(t => t.make && aliasTexts.includes(t.make.toLowerCase()))
          .map(t => t.type)
          .filter((v, i, a) => v && a.indexOf(v) === i);
        
        return {
          ...make,
          aliases: makeAliases,
          types: matchingTypes
        };
      });
    } else if (vertical === "cycle") {
      const countResult = await db.select({ count: count() }).from(cycleMakes);
      totalCount = countResult[0]?.count || 0;

      const cycleMakesData = await db
        .select({
          id: cycleMakes.id,
          standardName: cycleMakes.standardName,
          displayName: cycleMakes.displayName,
          searchSlug: cycleMakes.searchSlug,
          logoUrl: cycleMakes.logoUrl,
          sortOrder: cycleMakes.sortOrder,
          createdAt: cycleMakes.createdAt,
        })
        .from(cycleMakes)
        .orderBy(cycleMakes.sortOrder, cycleMakes.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(cycleMakeAliases);

      const typesPerMake = await db
        .select({
          make: vehicles.make,
          type: vehicles.type,
        })
        .from(vehicles)
        .where(eq(vehicles.vertical, "cycle"))
        .groupBy(vehicles.make, vehicles.type);

      makes = cycleMakesData.map(make => {
        const makeAliases = allAliases.filter(a => a.cycleMakeId === make.id);
        const aliasTexts = [make.standardName.toLowerCase(), ...makeAliases.map(a => a.aliasText.toLowerCase())];
        const matchingTypes = typesPerMake
          .filter(t => t.make && aliasTexts.includes(t.make.toLowerCase()))
          .map(t => t.type)
          .filter((v, i, a) => v && a.indexOf(v) === i);
        
        return {
          ...make,
          aliases: makeAliases,
          types: matchingTypes
        };
      });
    } else if (vertical === "atv") {
      const countResult = await db.select({ count: count() }).from(atvMakes);
      totalCount = countResult[0]?.count || 0;

      const atvMakesData = await db
        .select({
          id: atvMakes.id,
          standardName: atvMakes.standardName,
          displayName: atvMakes.displayName,
          searchSlug: atvMakes.searchSlug,
          logoUrl: atvMakes.logoUrl,
          sortOrder: atvMakes.sortOrder,
          createdAt: atvMakes.createdAt,
        })
        .from(atvMakes)
        .orderBy(atvMakes.sortOrder, atvMakes.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(atvMakeAliases);

      const typesPerMake = await db
        .select({
          make: vehicles.make,
          type: vehicles.type,
        })
        .from(vehicles)
        .where(eq(vehicles.vertical, "atv"))
        .groupBy(vehicles.make, vehicles.type);

      makes = atvMakesData.map(make => {
        const makeAliases = allAliases.filter(a => a.atvMakeId === make.id);
        const aliasTexts = [make.standardName.toLowerCase(), ...makeAliases.map(a => a.aliasText.toLowerCase())];
        const matchingTypes = typesPerMake
          .filter(t => t.make && aliasTexts.includes(t.make.toLowerCase()))
          .map(t => t.type)
          .filter((v, i, a) => v && a.indexOf(v) === i);
        
        return {
          ...make,
          aliases: makeAliases,
          types: matchingTypes
        };
      });
    } else if (vertical === "snowmobile") {
      const countResult = await db.select({ count: count() }).from(snowmobileMakes);
      totalCount = countResult[0]?.count || 0;

      const snowmobileMakesData = await db
        .select({
          id: snowmobileMakes.id,
          standardName: snowmobileMakes.standardName,
          displayName: snowmobileMakes.displayName,
          searchSlug: snowmobileMakes.searchSlug,
          logoUrl: snowmobileMakes.logoUrl,
          sortOrder: snowmobileMakes.sortOrder,
          createdAt: snowmobileMakes.createdAt,
        })
        .from(snowmobileMakes)
        .orderBy(snowmobileMakes.sortOrder, snowmobileMakes.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(snowmobileMakeAliases);

      const typesPerMake = await db
        .select({
          make: vehicles.make,
          type: vehicles.type,
        })
        .from(vehicles)
        .where(eq(vehicles.vertical, "snowmobile"))
        .groupBy(vehicles.make, vehicles.type);

      makes = snowmobileMakesData.map(make => {
        const makeAliases = allAliases.filter(a => a.snowmobileMakeId === make.id);
        const aliasTexts = [make.standardName.toLowerCase(), ...makeAliases.map(a => a.aliasText.toLowerCase())];
        const matchingTypes = typesPerMake
          .filter(t => t.make && aliasTexts.includes(t.make.toLowerCase()))
          .map(t => t.type)
          .filter((v, i, a) => v && a.indexOf(v) === i);
        
        return {
          ...make,
          aliases: makeAliases,
          types: matchingTypes
        };
      });
    } else if (vertical === "auto") {
      const countResult = await db.select({ count: count() }).from(autoMakes);
      totalCount = countResult[0]?.count || 0;

      const autoMakesData = await db
        .select({
          id: autoMakes.id,
          standardName: autoMakes.standardName,
          displayName: autoMakes.displayName,
          searchSlug: autoMakes.searchSlug,
          logoUrl: autoMakes.logoUrl,
          sortOrder: autoMakes.sortOrder,
          createdAt: autoMakes.createdAt,
        })
        .from(autoMakes)
        .orderBy(autoMakes.sortOrder, autoMakes.displayName)
        .limit(limit)
        .offset(offset);

      const allAliases = await db.select().from(autoMakeAliases);

      const typesPerMake = await db
        .select({
          make: vehicles.make,
          type: vehicles.type,
        })
        .from(vehicles)
        .where(eq(vehicles.vertical, "auto"))
        .groupBy(vehicles.make, vehicles.type);

      makes = autoMakesData.map(make => {
        const makeAliases = allAliases.filter(a => a.autoMakeId === make.id);
        const aliasTexts = [make.standardName.toLowerCase(), ...makeAliases.map(a => a.aliasText.toLowerCase())];
        const matchingTypes = typesPerMake
          .filter(t => t.make && aliasTexts.includes(t.make.toLowerCase()))
          .map(t => t.type)
          .filter((v, i, a) => v && a.indexOf(v) === i);
        
        return {
          ...make,
          aliases: makeAliases,
          types: matchingTypes
        };
      });
    }

    return NextResponse.json({ 
      makes,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error("Normalized makes error:", error);
    return NextResponse.json({ makes: [], pagination: { page: 1, limit: 100, total: 0, totalPages: 0 } });
  }
}
