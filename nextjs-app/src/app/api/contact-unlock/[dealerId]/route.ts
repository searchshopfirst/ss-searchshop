import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealers, contactUnlocks } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ dealerId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { dealerId } = await params;

    const [unlock] = await db.select().from(contactUnlocks).where(and(eq(contactUnlocks.dealerId, dealerId), eq(contactUnlocks.userId, session.user.id))).limit(1);

    if (!unlock) {
      return NextResponse.json({ dealerId, unlocked: false, contactInfo: null });
    }

    const [dealer] = await db.select().from(dealers).where(eq(dealers.id, dealerId)).limit(1);

    return NextResponse.json({
      dealerId,
      unlocked: true,
      contactInfo: {
        phone: dealer?.phone,
        email: dealer?.email
      }
    });
  } catch (error) {
    console.error("Contact unlock GET error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ dealerId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { dealerId } = await params;

    await db.insert(contactUnlocks).values({
      dealerId: dealerId,
      userId: session.user.id,
      contactType: "phone"
    }).onConflictDoNothing();

    const [dealer] = await db.select().from(dealers).where(eq(dealers.id, dealerId)).limit(1);

    return NextResponse.json({
      success: true,
      dealerId,
      contactInfo: {
        phone: dealer?.phone,
        email: dealer?.email
      }
    });
  } catch (error) {
    console.error("Contact unlock POST error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
