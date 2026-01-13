import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { manufacturers } from "@/lib/db/schema";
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
    const body = await request.json();

    await db.update(manufacturers).set({ contentStatus: "rejected" }).where(eq(manufacturers.id, parseInt(id)));

    return NextResponse.json({
      success: true,
      manufacturerId: parseInt(id),
      status: "rejected",
      reason: body.reason || "Content needs revision",
      rejectedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Reject content error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
