import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { boatTypes, boatTypeAliases } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const types = await db
      .select()
      .from(boatTypes)
      .orderBy(boatTypes.sortOrder, boatTypes.displayName);

    // Get aliases for each type
    const typesWithAliases = await Promise.all(
      types.map(async (type) => {
        const aliases = await db
          .select()
          .from(boatTypeAliases)
          .where(eq(boatTypeAliases.boatTypeId, type.id))
          .orderBy(boatTypeAliases.aliasText);
        return { ...type, aliases };
      })
    );

    return NextResponse.json({ types: typesWithAliases });
  } catch (error) {
    console.error("Get boat types with aliases error:", error);
    return NextResponse.json({ types: [] });
  }
}
