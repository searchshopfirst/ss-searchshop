import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealerRegistrationRequests } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json().catch(() => ({}));

    const [registration] = await db
      .select()
      .from(dealerRegistrationRequests)
      .where(eq(dealerRegistrationRequests.id, id))
      .limit(1);

    if (!registration) {
      return NextResponse.json({ error: "Registration not found" }, { status: 404 });
    }

    await db
      .update(dealerRegistrationRequests)
      .set({ status: "rejected" })
      .where(eq(dealerRegistrationRequests.id, id));

    return NextResponse.json({
      success: true,
      registrationId: id,
      status: "rejected",
      reason: body.reason || "Does not meet requirements",
      rejectedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Reject registration error:", error);
    return NextResponse.json({ error: "Failed to reject" }, { status: 500 });
  }
}
