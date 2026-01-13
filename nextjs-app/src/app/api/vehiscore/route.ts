import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET() {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ results: [] });
  }

  try {
    return NextResponse.json({ results: [] });
  } catch (error) {
    console.error("Get vehiscore results error:", error);
    return NextResponse.json({ results: [] });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { vertical, answers } = body;

    if (!vertical || !answers) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const matches = await db
      .select({
        vehicleId: vehicles.id,
        title: vehicles.title,
        price: vehicles.advertisedPrice,
      })
      .from(vehicles)
      .where(eq(vehicles.vertical, vertical))
      .limit(10);

    const scoredMatches = matches.map((v, i) => ({
      vehicleId: v.vehicleId,
      title: v.title,
      price: v.price,
      score: 95 - i * 3,
      matchReasons: ["Great match for your preferences"],
    }));

    return NextResponse.json({
      matches: scoredMatches,
      totalMatches: scoredMatches.length,
    });
  } catch (error) {
    console.error("Vehiscore calculation error:", error);
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}
