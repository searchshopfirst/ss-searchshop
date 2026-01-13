import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { leads, vehicles, dealers } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const userLeads = await db
      .select({
        id: leads.id,
        vehicleId: leads.vehicleId,
        vehicleTitle: vehicles.title,
        dealerName: dealers.name,
        status: leads.status,
        createdAt: leads.createdAt,
        message: leads.message,
      })
      .from(leads)
      .leftJoin(vehicles, eq(leads.vehicleId, vehicles.id))
      .leftJoin(dealers, eq(leads.dealerId, dealers.id))
      .where(eq(leads.email, session.user.email || ''))
      .orderBy(desc(leads.createdAt))
      .limit(50);

    return NextResponse.json({ leads: userLeads });
  } catch (error) {
    console.error("User leads error:", error);
    return NextResponse.json({ leads: [] });
  }
}
