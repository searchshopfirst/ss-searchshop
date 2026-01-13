import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { privateSellerListings } from "@/lib/db/schema";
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

    await db
      .update(privateSellerListings)
      .set({ status: "approved" })
      .where(eq(privateSellerListings.id, id));

    return NextResponse.json({
      success: true,
      listingId: id,
      status: "approved",
      approvedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Approve listing error:", error);
    return NextResponse.json({ error: "Failed to approve" }, { status: 500 });
  }
}
