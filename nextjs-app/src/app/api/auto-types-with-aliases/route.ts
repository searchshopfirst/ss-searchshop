import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { autoTypes, autoTypeAliases } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const types = await db
      .select()
      .from(autoTypes)
      .orderBy(autoTypes.sortOrder, autoTypes.displayName);

    // Get aliases for each type
    const typesWithAliases = await Promise.all(
      types.map(async (type) => {
        const aliases = await db
          .select()
          .from(autoTypeAliases)
          .where(eq(autoTypeAliases.autoTypeId, type.id))
          .orderBy(autoTypeAliases.aliasText);
        return { ...type, aliases };
      })
    );

    return NextResponse.json({ types: typesWithAliases });
  } catch (error) {
    console.error("Get auto types with aliases error:", error);
    return NextResponse.json({ types: [] });
  }
}
