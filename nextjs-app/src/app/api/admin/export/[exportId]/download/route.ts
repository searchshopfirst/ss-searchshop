import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ exportId: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { exportId } = await params;

    const vehicleList = await db
      .select({
        id: vehicles.id,
        make: vehicles.make,
        model: vehicles.model,
        year: vehicles.year,
        price: vehicles.advertisedPrice
      })
      .from(vehicles)
      .limit(1000);

    const headers = "id,make,model,year,price\n";
    const rows = vehicleList.map(v => 
      `${v.id},${v.make || ''},${v.model || ''},${v.year || ''},${v.price || ''}`
    ).join("\n");

    return new NextResponse(headers + rows, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename=export-${exportId}.csv`
      }
    });
  } catch (error) {
    console.error("Download export error:", error);
    return NextResponse.json({ error: "Failed to download" }, { status: 500 });
  }
}
