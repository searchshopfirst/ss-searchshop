import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rvFloorplans } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ modelId: string }> }
) {
  try {
    const { modelId } = await params;

    const floorplans = await db.select().from(rvFloorplans).where(eq(rvFloorplans.manufacturerModelId, parseInt(modelId)));

    return NextResponse.json({
      modelId,
      floorplans: floorplans.map(fp => ({
        id: fp.id,
        name: fp.name,
        length: fp.length,
        sleeps: fp.sleeps,
        slides: fp.slides,
        imageUrl: fp.imageUrl
      }))
    });
  } catch (error) {
    console.error("RV floorplans error:", error);
    return NextResponse.json({ modelId: (await params).modelId, floorplans: [] });
  }
}
