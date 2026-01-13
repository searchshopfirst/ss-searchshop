import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { cycleTypes, cycleTypeAliases } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const types = await db
      .select()
      .from(cycleTypes)
      .orderBy(cycleTypes.sortOrder, cycleTypes.displayName);

    // Get aliases for each type
    const typesWithAliases = await Promise.all(
      types.map(async (type) => {
        const aliases = await db
          .select()
          .from(cycleTypeAliases)
          .where(eq(cycleTypeAliases.cycleTypeId, type.id))
          .orderBy(cycleTypeAliases.aliasText);
        return { ...type, aliases };
      })
    );

    return NextResponse.json({ types: typesWithAliases });
  } catch (error) {
    console.error("Get cycle types with aliases error:", error);
    return NextResponse.json({ types: [] });
  }
}
