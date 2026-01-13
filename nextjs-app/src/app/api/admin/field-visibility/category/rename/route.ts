import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { fieldVisibility } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { oldName, newName } = body;

    if (!oldName || !newName) {
      return NextResponse.json({ error: "Both oldName and newName are required" }, { status: 400 });
    }

    if (oldName === newName) {
      return NextResponse.json({ error: "New name must be different from old name" }, { status: 400 });
    }

    const updatedFields = await db.update(fieldVisibility)
      .set({
        fieldCategory: newName,
        updatedAt: new Date(),
      })
      .where(eq(fieldVisibility.fieldCategory, oldName))
      .returning();

    if (updatedFields.length === 0) {
      return NextResponse.json({ error: "No fields found with that category name" }, { status: 404 });
    }

    return NextResponse.json({ 
      success: true, 
      message: `Renamed category "${oldName}" to "${newName}"`,
      updatedCount: updatedFields.length,
      fields: updatedFields
    });
  } catch (error) {
    console.error("Rename category error:", error);
    return NextResponse.json({ error: "Failed to rename category" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  return PATCH(request);
}
