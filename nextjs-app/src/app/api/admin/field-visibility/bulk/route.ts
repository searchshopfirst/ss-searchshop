import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { fieldVisibility } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { updates } = body;

    if (!Array.isArray(updates)) {
      return NextResponse.json({ error: "Updates must be an array" }, { status: 400 });
    }

    const updatedFields = [];
    for (const update of updates) {
      const { id, ...fieldUpdates } = update;
      const [updatedField] = await db.update(fieldVisibility)
        .set({
          ...fieldUpdates,
          updatedAt: new Date(),
        })
        .where(eq(fieldVisibility.id, id))
        .returning();
      
      if (updatedField) {
        updatedFields.push(updatedField);
      }
    }

    return NextResponse.json({ 
      fields: updatedFields, 
      count: updatedFields.length 
    });
  } catch (error) {
    console.error("Bulk update error:", error);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}
