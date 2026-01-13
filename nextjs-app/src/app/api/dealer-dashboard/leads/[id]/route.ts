import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { leads } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const dealerId = session.user.dealerId;

    const [lead] = await db.select().from(leads).where(and(eq(leads.id, id), dealerId ? eq(leads.dealerId, dealerId) : undefined)).limit(1);

    if (!lead) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json({ lead });
  } catch (error) {
    console.error("Get dealer lead error:", error);
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const dealerId = session.user.dealerId;

    const [updated] = await db.update(leads).set(body).where(and(eq(leads.id, id), dealerId ? eq(leads.dealerId, dealerId) : undefined)).returning();

    return NextResponse.json({ lead: updated });
  } catch (error) {
    console.error("Update dealer lead error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
