import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { inArray } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vehicleIds } = body;

    if (vehicleIds?.length) {
      const vehicleList = await db
        .select()
        .from(vehicles)
        .where(inArray(vehicles.id, vehicleIds));

      const sameVin = vehicleList.length > 1 && 
        vehicleList.every(v => v.vin && v.vin === vehicleList[0].vin);

      return NextResponse.json({
        analysis: {
          areDuplicates: sameVin,
          confidence: sameVin ? 0.99 : 0.3,
          reasoning: sameVin ? "Same VIN detected" : "Different vehicles",
          recommendations: sameVin ? ["Merge into single listing"] : []
        },
        vehicleIds
      });
    }

    return NextResponse.json({
      analysis: { areDuplicates: false, confidence: 0 },
      vehicleIds
    });
  } catch (error) {
    console.error("Check duplicate error:", error);
    return NextResponse.json({ error: "Failed to check" }, { status: 500 });
  }
}
