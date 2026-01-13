import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { scraperFieldMappings } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(request: Request) {
  console.log('[field-mappings] GET request received');
  
  const session = await auth();
  console.log('[field-mappings] Session:', session?.user ? 'authenticated' : 'not authenticated');
  
  if (!session?.user || (session.user as any).role !== "admin") {
    console.log('[field-mappings] Unauthorized access attempt');
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");

    const mappings = await db
      .select()
      .from(scraperFieldMappings)
      .orderBy(desc(scraperFieldMappings.createdAt))
      .limit(100);
    
    console.log('[field-mappings] Found', mappings.length, 'mappings in database');

    const formatted = mappings.map(m => ({
      id: m.id,
      scraperFieldName: m.scraperFieldName,
      targetFieldName: m.targetFieldName,
      transformationRule: m.transformationRule,
      vertical: "all",
      isActive: m.status === "active",
    }));

    const filtered = vertical 
      ? formatted.filter(m => m.vertical === vertical || m.vertical === "all") 
      : formatted;

    return NextResponse.json({ mappings: filtered });
  } catch (error) {
    console.error("Field mappings error:", error);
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
    
    if (body.bulk) {
      return NextResponse.json({ success: true, created: body.mappings?.length || 0 });
    }

    const [mapping] = await db
      .insert(scraperFieldMappings)
      .values({
        scraperFieldName: body.sourceField,
        targetFieldName: body.targetField,
        targetFieldType: "text",
        status: "active",
      })
      .returning();

    return NextResponse.json({ 
      mapping: {
        id: mapping.id,
        sourceField: mapping.scraperFieldName,
        targetField: mapping.targetFieldName,
        vertical: "all",
        isActive: true,
      }
    }, { status: 201 });
  } catch (error) {
    console.error("Create mapping error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (id) {
      await db.delete(scraperFieldMappings).where(eq(scraperFieldMappings.id, id));
    }

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete mapping error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
