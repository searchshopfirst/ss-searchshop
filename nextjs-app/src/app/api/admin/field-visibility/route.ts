import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { fieldVisibility } from "@/lib/db/schema";
import { asc, eq } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const fields = await db.query.fieldVisibility.findMany({
      orderBy: [asc(fieldVisibility.fieldCategory), asc(fieldVisibility.fieldOrder)],
    });

    return NextResponse.json({ fields });
  } catch (error) {
    console.error("Field visibility error:", error);
    return NextResponse.json({ fields: [] });
  }
}

export async function PUT(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ error: "Field ID is required" }, { status: 400 });
    }

    const [updatedField] = await db.update(fieldVisibility)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(fieldVisibility.id, id))
      .returning();

    if (!updatedField) {
      return NextResponse.json({ error: "Field not found" }, { status: 404 });
    }

    return NextResponse.json({ field: updatedField });
  } catch (error) {
    console.error("Update field visibility error:", error);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}
