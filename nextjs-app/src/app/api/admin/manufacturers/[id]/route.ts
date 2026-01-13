import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { manufacturers, vehicles } from "@/lib/db/schema";
import { sql, eq, and, ilike } from "drizzle-orm";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const user = session.user as any;
    if (user.role !== "admin") {
      return NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      );
    }

    const { id } = await params;

    const [manufacturer] = await db
      .select()
      .from(manufacturers)
      .where(eq(manufacturers.id, id))
      .limit(1);

    if (!manufacturer) {
      return NextResponse.json(
        { error: "Manufacturer not found" },
        { status: 404 }
      );
    }

    // Get vehicle count for this manufacturer
    const countResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(vehicles)
      .where(and(
        ilike(vehicles.make, manufacturer.name),
        eq(vehicles.isActive, true)
      ));

    const vehicleCount = countResult[0]?.count || 0;

    return NextResponse.json({
      ...manufacturer,
      vehicleCount,
      hasAIContent: !!manufacturer.aiGeneratedOverview,
      contentUpdatedAt: manufacturer.aiContentGeneratedAt,
    });
  } catch (error) {
    console.error("Get manufacturer error:", error);
    return NextResponse.json(
      { error: "Failed to fetch manufacturer" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const user = session.user as any;
    if (user.role !== "admin") {
      return NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await request.json();

    const [updated] = await db
      .update(manufacturers)
      .set({
        ...body,
        updatedAt: new Date(),
      })
      .where(eq(manufacturers.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { error: "Manufacturer not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ manufacturer: updated });
  } catch (error) {
    console.error("Update manufacturer error:", error);
    return NextResponse.json(
      { error: "Failed to update manufacturer" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const user = session.user as any;
    if (user.role !== "admin") {
      return NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      );
    }

    const { id } = await params;

    const [deleted] = await db
      .delete(manufacturers)
      .where(eq(manufacturers.id, id))
      .returning();

    if (!deleted) {
      return NextResponse.json(
        { error: "Manufacturer not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, deleted });
  } catch (error) {
    console.error("Delete manufacturer error:", error);
    return NextResponse.json(
      { error: "Failed to delete manufacturer" },
      { status: 500 }
    );
  }
}
