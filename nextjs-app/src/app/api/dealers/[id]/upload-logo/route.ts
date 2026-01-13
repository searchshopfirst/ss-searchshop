import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { dealers } from "@/lib/db/schema";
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
    const { logoUrl } = body;

    const [dealer] = await db
      .select({ id: dealers.id })
      .from(dealers)
      .where(eq(dealers.id, id))
      .limit(1);

    if (!dealer) {
      return NextResponse.json({ error: "Dealer not found" }, { status: 404 });
    }

    if (logoUrl) {
      await db
        .update(dealers)
        .set({ logoUrl })
        .where(eq(dealers.id, id));
    }

    return NextResponse.json({
      success: true,
      dealerId: id,
      logoUrl: logoUrl || null,
      uploadedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Upload logo error:", error);
    return NextResponse.json({ error: "Failed to upload" }, { status: 500 });
  }
}
