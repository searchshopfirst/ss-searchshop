import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealerRegistrationRequests, dealers } from "@/lib/db/schema";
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
      .set({ status: "approved" })
      .where(eq(dealerRegistrationRequests.id, id));

    return NextResponse.json({
      success: true,
      registrationId: id,
      status: "approved",
      approvedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Approve registration error:", error);
    return NextResponse.json({ error: "Failed to approve" }, { status: 500 });
  }
}
