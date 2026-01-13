import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { fieldVisibility } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const { fieldCategory, fieldOrder } = body;

    const [updatedField] = await db.update(fieldVisibility)
      .set({
        fieldCategory,
        fieldOrder,
        updatedAt: new Date(),
      })
      .where(eq(fieldVisibility.id, id))
      .returning();

    if (!updatedField) {
      return NextResponse.json({ error: "Field not found" }, { status: 404 });
    }

    return NextResponse.json({ field: updatedField });
  } catch (error) {
    console.error("Update position error:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}
