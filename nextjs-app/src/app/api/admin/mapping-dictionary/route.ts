import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { mappingDictionary } from "@/lib/db/schema";
import { desc } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const mappings = await db
      .select()
      .from(mappingDictionary)
      .orderBy(desc(mappingDictionary.usageCount), desc(mappingDictionary.lastUsedAt));

    return NextResponse.json({ mappings });
  } catch (error) {
    console.error("Get mapping dictionary error:", error);
    return NextResponse.json({ mappings: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { sourceFieldName, targetField, feedType } = body;

    const [newMapping] = await db
      .insert(mappingDictionary)
      .values({
        sourceFieldName,
        targetField,
        feedType: feedType || null,
        usageCount: 1,
        lastUsedAt: new Date(),
      })
      .returning();

    return NextResponse.json({ mapping: newMapping }, { status: 201 });
  } catch (error) {
    console.error("Create mapping error:", error);
    return NextResponse.json({ error: "Failed to create mapping" }, { status: 500 });
  }
}
