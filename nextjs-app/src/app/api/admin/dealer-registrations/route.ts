import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealerRegistrationRequests } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") as "pending" | "approved" | "rejected" | null;

    const conditions = status ? eq(dealerRegistrationRequests.status, status) : undefined;

    const registrations = await db
      .select()
      .from(dealerRegistrationRequests)
      .where(conditions)
      .orderBy(desc(dealerRegistrationRequests.createdAt))
      .limit(100);

    return NextResponse.json({ registrations });
  } catch (error) {
    console.error("Get registrations error:", error);
    return NextResponse.json({ registrations: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { id, action } = body;

    if (action === "approve") {
      await db
        .update(dealerRegistrationRequests)
        .set({ status: "approved" })
        .where(eq(dealerRegistrationRequests.id, id));

      return NextResponse.json({ success: true, id, status: "approved" });
    }

    if (action === "reject") {
      await db
        .update(dealerRegistrationRequests)
        .set({ status: "rejected" })
        .where(eq(dealerRegistrationRequests.id, id));

      return NextResponse.json({ success: true, id, status: "rejected" });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Process registration error:", error);
    return NextResponse.json({ error: "Failed to process" }, { status: 500 });
  }
}
