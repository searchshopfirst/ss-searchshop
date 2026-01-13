import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const dealerId = session.user.dealerId;
    if (!dealerId) {
      return NextResponse.json({ profile: null });
    }

    const [dealer] = await db.select().from(dealers).where(eq(dealers.id, dealerId)).limit(1);

    return NextResponse.json({ profile: dealer });
  } catch (error) {
    console.error("Dealer profile error:", error);
    return NextResponse.json({ profile: null });
  }
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const dealerId = session.user.dealerId;
    if (!dealerId) {
      return NextResponse.json({ error: "No dealer associated" }, { status: 400 });
    }

    const body = await request.json();
    const [updated] = await db.update(dealers).set(body).where(eq(dealers.id, dealerId)).returning();

    return NextResponse.json({ profile: updated });
  } catch (error) {
    console.error("Update dealer profile error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
