import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const dealerId = parseInt(id);

  if (isNaN(dealerId)) {
    return NextResponse.json({ error: "Invalid dealer ID" }, { status: 400 });
  }

  try {
    const dealer = await db
      .select()
      .from(dealers)
      .where(eq(dealers.id, dealerId))
      .limit(1);

    if (dealer.length === 0) {
      return NextResponse.json({ error: "Dealer not found" }, { status: 404 });
    }

    return NextResponse.json({ dealer: dealer[0] });
  } catch (error) {
    console.error("Error fetching dealer:", error);
    return NextResponse.json({ error: "Failed to fetch dealer" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const dealerId = parseInt(id);

  if (isNaN(dealerId)) {
    return NextResponse.json({ error: "Invalid dealer ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    
    const updated = await db
      .update(dealers)
      .set(body)
      .where(eq(dealers.id, dealerId))
      .returning();

    if (updated.length === 0) {
      return NextResponse.json({ error: "Dealer not found" }, { status: 404 });
    }

    return NextResponse.json({ dealer: updated[0] });
  } catch (error) {
    console.error("Error updating dealer:", error);
    return NextResponse.json({ error: "Failed to update dealer" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const dealerId = parseInt(id);

  if (isNaN(dealerId)) {
    return NextResponse.json({ error: "Invalid dealer ID" }, { status: 400 });
  }

  try {
    await db.delete(dealers).where(eq(dealers.id, dealerId));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting dealer:", error);
    return NextResponse.json({ error: "Failed to delete dealer" }, { status: 500 });
  }
}
