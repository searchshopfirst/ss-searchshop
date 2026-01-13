import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [total] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles);
    const vehicleCount = total?.count || 0;

    const metadata = {
      fields: [
        { name: "make", type: "string", required: true, searchable: true, filterable: true },
        { name: "model", type: "string", required: true, searchable: true, filterable: true },
        { name: "year", type: "number", required: true, searchable: false, filterable: true },
        { name: "price", type: "number", required: false, searchable: false, filterable: true },
        { name: "mileage", type: "number", required: false, searchable: false, filterable: true },
        { name: "vin", type: "string", required: false, searchable: true, filterable: false },
        { name: "description", type: "text", required: false, searchable: true, filterable: false },
        { name: "features", type: "array", required: false, searchable: true, filterable: true },
        { name: "imageUrls", type: "array", required: false, searchable: false, filterable: false },
        { name: "vertical", type: "enum", required: true, searchable: false, filterable: true, values: ["rv", "boat", "cycle", "atv", "auto", "snowmobile"] },
      ],
      totalVehicles: vehicleCount
    };

    return NextResponse.json(metadata);
  } catch (error) {
    console.error("Get field metadata error:", error);
    return NextResponse.json({ fields: [] });
  }
}
