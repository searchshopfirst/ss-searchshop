import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { savedVehicles } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vehicleId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ isSaved: false });
  }

  try {
    const { vehicleId } = await params;
    const userId = session.user.id;

    const saved = await db
      .select({ id: savedVehicles.id })
      .from(savedVehicles)
      .where(and(
        eq(savedVehicles.userId, userId),
        eq(savedVehicles.vehicleId, vehicleId)
      ))
      .limit(1);

    return NextResponse.json({ 
      vehicleId, 
      isSaved: saved.length > 0 
    });
  } catch (error) {
    console.error("Check saved vehicle error:", error);
    return NextResponse.json({ vehicleId: (await params).vehicleId, isSaved: false });
  }
}
