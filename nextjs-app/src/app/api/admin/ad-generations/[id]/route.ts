import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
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
      generation: {
        id,
        vehicleId: vehicle?.id || id,
        vehicleTitle: vehicle?.title || "Unknown Vehicle",
        status: vehicle?.imageUrls?.length ? "completed" : "pending",
        templateId: 1,
        templateName: "Default Template",
        imageUrl: vehicle?.imageUrls?.[0] || null,
        metadata: {
          title: vehicle?.title,
          price: vehicle?.advertisedPrice || vehicle?.retailPrice,
        },
        createdAt: vehicle?.createdAt?.toISOString(),
      }
    });
  } catch (error) {
    console.error("Get ad generation error:", error);
    return NextResponse.json({ error: "Failed to get" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete ad generation error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
