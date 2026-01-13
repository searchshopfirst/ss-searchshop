import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { leads, vehicles, dealers } from "@/lib/db/schema";
import { eq, desc, and, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const dealerId = searchParams.get("dealerId");
    const limit = parseInt(searchParams.get("limit") || "100");

    const conditions = [];
    if (status) conditions.push(eq(leads.status, status as any));
    if (dealerId) conditions.push(eq(leads.dealerId, dealerId));

    const leadsList = await db
      .select({
        id: leads.id,
        vehicleId: leads.vehicleId,
        dealerId: leads.dealerId,
        userId: leads.userId,
        name: leads.name,
        email: leads.email,
        phone: leads.phone,
        message: leads.message,
        notes: leads.notes,
        status: leads.status,
        leadType: leads.leadType,
        createdAt: leads.createdAt,
        vehicleTitle: vehicles.title,
        vehicleYear: vehicles.year,
        vehicleMake: vehicles.make,
        vehicleModel: vehicles.model,
        dealerName: dealers.name,
      })
      .from(leads)
      .leftJoin(vehicles, eq(leads.vehicleId, vehicles.id))
      .leftJoin(dealers, eq(leads.dealerId, dealers.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(leads.createdAt))
      .limit(limit);

    const [total] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(leads)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    return NextResponse.json({ leads: leadsList, total: total?.count || 0 });
  } catch (error) {
    console.error("Get leads error:", error);
    return NextResponse.json({ leads: [], total: 0 });
  }
}
