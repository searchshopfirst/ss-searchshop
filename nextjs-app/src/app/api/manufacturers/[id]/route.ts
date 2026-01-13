import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { manufacturers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const manufacturer = await db
      .select()
      .from(manufacturers)
      .where(eq(manufacturers.id, id))
      .limit(1);

    if (manufacturer.length === 0) {
      return NextResponse.json(
        { error: "Manufacturer not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(manufacturer[0]);
  } catch (error) {
    console.error("Get manufacturer error:", error);
    return NextResponse.json(
      { error: "Failed to fetch manufacturer" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    const updated = await db
      .update(manufacturers)
      .set(body)
      .where(eq(manufacturers.id, id))
      .returning();

    if (updated.length === 0) {
      return NextResponse.json(
        { error: "Manufacturer not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(updated[0]);
  } catch (error) {
    console.error("Update manufacturer error:", error);
    return NextResponse.json(
      { error: "Failed to update manufacturer" },
      { status: 500 }
    );
  }
}
