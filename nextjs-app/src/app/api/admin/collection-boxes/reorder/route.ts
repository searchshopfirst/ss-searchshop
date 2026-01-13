import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { collectionBoxes } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { order } = body;

    if (Array.isArray(order)) {
      await Promise.all(
        order.map((id, i) =>
          db
            .update(collectionBoxes)
            .set({ displayOrder: i })
            .where(eq(collectionBoxes.id, id))
        )
      );
    }

    return NextResponse.json({
      success: true,
      reordered: order?.length || 0
    });
  } catch (error) {
    console.error("Reorder collections error:", error);
    return NextResponse.json({ error: "Failed to reorder" }, { status: 500 });
  }
}
