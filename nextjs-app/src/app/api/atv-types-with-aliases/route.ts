import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { atvTypes, atvTypeAliases } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const types = await db
      .select()
      .from(atvTypes)
      .orderBy(atvTypes.sortOrder, atvTypes.displayName);

    // Get aliases for each type
    const typesWithAliases = await Promise.all(
      types.map(async (type) => {
        const aliases = await db
          .select()
          .from(atvTypeAliases)
          .where(eq(atvTypeAliases.atvTypeId, type.id))
          .orderBy(atvTypeAliases.aliasText);
        return { ...type, aliases };
      })
    );

    return NextResponse.json({ types: typesWithAliases });
  } catch (error) {
    console.error("Get ATV types with aliases error:", error);
    return NextResponse.json({ types: [] });
  }
}
