import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { snowmobileTypes, snowmobileTypeAliases } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const types = await db
      .select()
      .from(snowmobileTypes)
      .orderBy(snowmobileTypes.sortOrder, snowmobileTypes.displayName);

    // Get aliases for each type
    const typesWithAliases = await Promise.all(
      types.map(async (type) => {
        const aliases = await db
          .select()
          .from(snowmobileTypeAliases)
          .where(eq(snowmobileTypeAliases.snowmobileTypeId, type.id))
          .orderBy(snowmobileTypeAliases.aliasText);
        return { ...type, aliases };
      })
    );

    return NextResponse.json({ types: typesWithAliases });
  } catch (error) {
    console.error("Get snowmobile types with aliases error:", error);
    return NextResponse.json({ types: [] });
  }
}
