import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { savedVehicles } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession();
    
    if (!session?.user?.email) {
      return NextResponse.json({ isSaved: false });
    }

    const userId = (session.user as any).id;
    const searchParams = request.nextUrl.searchParams;
    const vehicleId = searchParams.get("vehicleId");

    if (!vehicleId) {
      return NextResponse.json({ isSaved: false });
    }

    const existing = await db
      .select()
      .from(savedVehicles)
      .where(
        and(
          eq(savedVehicles.userId, userId),
          eq(savedVehicles.vehicleId, vehicleId)
        )
      )
      .limit(1);

    return NextResponse.json({ isSaved: existing.length > 0 });
  } catch (error) {
    console.error("Check saved vehicle error:", error);
    return NextResponse.json({ isSaved: false });
  }
}
