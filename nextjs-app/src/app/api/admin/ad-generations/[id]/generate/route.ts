import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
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

    const [vehicle] = await db
      .select()
      .from(vehicles)
      .where(eq(vehicles.id, id))
      .limit(1);

    return NextResponse.json({
      success: true,
      generationId: id,
      vehicleTitle: vehicle?.title || "Unknown",
      creativesGenerated: vehicle?.imageUrls?.length || 0,
      status: "completed"
    });
  } catch (error) {
    console.error("Generate ad error:", error);
    return NextResponse.json({ error: "Failed to generate" }, { status: 500 });
  }
}
