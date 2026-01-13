import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rvFloorplans } from "@/lib/db/schema";
import { ilike, and } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ vertical: string; makeName: string; modelName: string }> }
) {
  try {
    const { vertical, makeName, modelName } = await params;

    const make = makeName.replace(/-/g, " ");
    const model = modelName.replace(/-/g, " ");

    const floorplans = await db.select().from(rvFloorplans).where(and(ilike(rvFloorplans.make, `%${make}%`), ilike(rvFloorplans.model, `%${model}%`))).limit(20);

    return NextResponse.json({
      vertical,
      make: makeName,
      model: modelName,
      floorplans: floorplans.map(fp => ({
        id: fp.id,
        name: fp.name,
        length: fp.length,
        sleeps: fp.sleeps,
        slides: fp.slides
      }))
    });
  } catch (error) {
    console.error("Floorplans by name error:", error);
    return NextResponse.json({ floorplans: [] });
  }
}
