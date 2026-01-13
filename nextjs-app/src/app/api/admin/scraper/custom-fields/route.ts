import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { fieldVisibility } from "@/lib/db/schema";
import { eq, asc } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const customFields = await db
      .select({
        fieldName: fieldVisibility.fieldName,
        displayLabel: fieldVisibility.displayLabel,
        fieldCategory: fieldVisibility.fieldCategory,
      })
      .from(fieldVisibility)
      .where(eq(fieldVisibility.isCustomField, true))
      .orderBy(asc(fieldVisibility.fieldCategory), asc(fieldVisibility.fieldOrder));

    return NextResponse.json({ customFields });
  } catch (error) {
    console.error("Get custom fields error:", error);
    return NextResponse.json({ customFields: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    const [field] = await db
      .insert(fieldVisibility)
      .values({
        fieldName: body.fieldName,
        displayLabel: body.displayLabel || body.fieldName,
        fieldCategory: body.fieldCategory || "Custom Fields",
        isCustomField: true,
        isCoreField: false,
        fieldOrder: 999,
      })
      .returning();

    return NextResponse.json({ 
      customField: {
        fieldName: field.fieldName,
        displayLabel: field.displayLabel,
        fieldCategory: field.fieldCategory,
      }
    }, { status: 201 });
  } catch (error) {
    console.error("Create custom field error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
