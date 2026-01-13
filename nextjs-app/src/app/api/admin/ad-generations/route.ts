import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, desc, sql } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const limit = parseInt(searchParams.get("limit") || "50");

    const recentVehicles = await db
      .select({
        id: vehicles.id,
        title: vehicles.title,
        imageUrls: vehicles.imageUrls,
        createdAt: vehicles.createdAt,
      })
      .from(vehicles)
      .where(eq(vehicles.isActive, true))
      .orderBy(desc(vehicles.createdAt))
      .limit(limit);

    const generations = recentVehicles.map((v, idx) => ({
      id: idx + 1,
      vehicleId: v.id,
      vehicleTitle: v.title,
      status: v.imageUrls && v.imageUrls.length > 0 ? "completed" : "pending",
      templateId: 1,
      imageUrl: v.imageUrls?.[0] || null,
      createdAt: v.createdAt?.toISOString()
    }));

    const filtered = status ? generations.filter(g => g.status === status) : generations;
    return NextResponse.json({ generations: filtered });
  } catch (error) {
    console.error("Get ad generations error:", error);
    return NextResponse.json({ generations: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vehicleId, templateId } = body;

    const [vehicle] = await db
      .select({ id: vehicles.id, title: vehicles.title })
      .from(vehicles)
      .where(eq(vehicles.id, vehicleId))
      .limit(1);

    return NextResponse.json({
      generation: {
        id: Date.now(),
        vehicleId,
        vehicleTitle: vehicle?.title || "Unknown",
        templateId,
        status: "pending",
        createdAt: new Date().toISOString()
      }
    }, { status: 201 });
  } catch (error) {
    console.error("Create ad generation error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
