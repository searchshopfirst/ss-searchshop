import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { userVehicleViews, vehicles, dealers } from "@/lib/db/schema";
import { eq, and, desc } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession();
    
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const userId = (session.user as any).id;
    const searchParams = request.nextUrl.searchParams;
    const limit = Math.min(parseInt(searchParams.get("limit") || "10"), 20);

    const views = await db
      .select({
        id: userVehicleViews.id,
        vehicleId: userVehicleViews.vehicleId,
        viewedAt: userVehicleViews.viewedAt,
        vehicle: {
          id: vehicles.id,
          year: vehicles.year,
          make: vehicles.make,
          model: vehicles.model,
          condition: vehicles.condition,
          advertisedPrice: vehicles.advertisedPrice,
          mileage: vehicles.mileage,
          imageUrls: vehicles.imageUrls,
          vertical: vehicles.vertical,
          dealerName: dealers.name,
          dealerCity: dealers.city,
          dealerState: dealers.state,
        },
      })
      .from(userVehicleViews)
      .leftJoin(vehicles, eq(userVehicleViews.vehicleId, vehicles.id))
      .leftJoin(dealers, eq(vehicles.dealerId, dealers.id))
      .where(eq(userVehicleViews.userId, userId))
      .orderBy(desc(userVehicleViews.viewedAt))
      .limit(limit);

    return NextResponse.json({ recentlyViewed: views });
  } catch (error) {
    console.error("Get recently viewed error:", error);
    return NextResponse.json(
      { error: "Failed to fetch recently viewed" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession();
    
    if (!session?.user?.email) {
      return NextResponse.json({ message: "Not logged in" }, { status: 200 });
    }

    const userId = (session.user as any).id;
    const { vehicleId } = await request.json();

    if (!vehicleId) {
      return NextResponse.json(
        { error: "Vehicle ID is required" },
        { status: 400 }
      );
    }

    const existing = await db
      .select()
      .from(userVehicleViews)
      .where(
        and(
          eq(userVehicleViews.userId, userId),
          eq(userVehicleViews.vehicleId, vehicleId)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(userVehicleViews)
        .set({ viewedAt: new Date() })
        .where(eq(userVehicleViews.id, existing[0].id));
    } else {
      await db.insert(userVehicleViews).values({
        userId,
        vehicleId,
      });
    }

    return NextResponse.json({ message: "View recorded" });
  } catch (error) {
    console.error("Track view error:", error);
    return NextResponse.json(
      { error: "Failed to track view" },
      { status: 500 }
    );
  }
}
