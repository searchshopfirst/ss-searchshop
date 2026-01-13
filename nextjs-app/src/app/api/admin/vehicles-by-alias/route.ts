import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, and, eq, ilike } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");
    const fieldType = searchParams.get("fieldType");
    const aliasValue = searchParams.get("alias");

    if (!vertical || !fieldType || !aliasValue) {
      return NextResponse.json({ error: "Missing required parameters: vertical, fieldType, alias" }, { status: 400 });
    }

    const conditions = [eq(vehicles.isActive, true)];
    
    if (vertical !== "all") {
      conditions.push(sql`LOWER(${vehicles.vertical}) = LOWER(${vertical})`);
    }

    if (fieldType === "type") {
      conditions.push(ilike(vehicles.type, aliasValue));
    } else if (fieldType === "make") {
      conditions.push(ilike(vehicles.make, aliasValue));
    } else if (fieldType === "model") {
      conditions.push(ilike(vehicles.model, aliasValue));
    }

    const matchingVehicles = await db
      .select({
        id: vehicles.id,
        title: vehicles.title,
        make: vehicles.make,
        model: vehicles.model,
        year: vehicles.year,
        vehicleType: vehicles.type,
        vertical: vehicles.vertical,
      })
      .from(vehicles)
      .where(and(...conditions))
      .limit(100);

    return NextResponse.json({ 
      vehicles: matchingVehicles,
      count: matchingVehicles.length,
    });
  } catch (error) {
    console.error("Get vehicles by alias error:", error);
    return NextResponse.json({ vehicles: [], count: 0 });
  }
}
