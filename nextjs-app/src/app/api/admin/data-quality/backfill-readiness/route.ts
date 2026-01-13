import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { vehicles } from "@shared/schema";
import { eq, and, isNotNull, sql } from "drizzle-orm";

interface ReadinessCheck {
  ready: boolean;
  reason: string;
  hasEnoughImages: boolean;
  hasValidPrice: boolean;
  imageCount: number;
  advertisedPrice: number | null;
  retailPrice: number | null;
}

function checkMarketplaceReadiness(vehicle: {
  imageUrls?: string[] | null;
  advertisedPrice?: number | string | null;
  retailPrice?: number | string | null;
}): ReadinessCheck {
  const imageUrls = vehicle.imageUrls || [];
  const validImages = imageUrls.filter(url => 
    url && typeof url === 'string' && url.trim().length > 0
  );
  const imageCount = validImages.length;
  const hasEnoughImages = imageCount >= 2;
  
  const advPrice = typeof vehicle.advertisedPrice === 'string' 
    ? parseFloat(vehicle.advertisedPrice) 
    : (vehicle.advertisedPrice || 0);
  const retPrice = typeof vehicle.retailPrice === 'string'
    ? parseFloat(vehicle.retailPrice)
    : (vehicle.retailPrice || 0);
  
  const hasValidPrice = advPrice > 0 || retPrice > 0;
  
  const ready = hasEnoughImages && hasValidPrice;
  
  let reason = "";
  if (!ready) {
    const issues: string[] = [];
    if (!hasEnoughImages) issues.push(`only ${imageCount} image(s)`);
    if (!hasValidPrice) issues.push("no valid price");
    reason = issues.join(" and ");
  }
  
  return {
    ready,
    reason,
    hasEnoughImages,
    hasValidPrice,
    imageCount,
    advertisedPrice: advPrice || null,
    retailPrice: retPrice || null,
  };
}

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const activeWithDealer = await db
      .select({
        id: vehicles.id,
        vin: vehicles.vin,
        make: vehicles.make,
        model: vehicles.model,
        year: vehicles.year,
        imageUrls: vehicles.imageUrls,
        advertisedPrice: vehicles.advertisedPrice,
        retailPrice: vehicles.retailPrice,
        vertical: vehicles.vertical,
        dealerId: vehicles.dealerId,
      })
      .from(vehicles)
      .where(
        and(
          eq(vehicles.isActive, true),
          isNotNull(vehicles.dealerId),
          sql`${vehicles.status} != 'Sold' OR ${vehicles.status} IS NULL`
        )
      );

    let nonCompliantCount = 0;
    let noImagesCount = 0;
    let oneImageCount = 0;
    let noPriceCount = 0;
    let bothIssuesCount = 0;
    const sampleNonCompliant: any[] = [];

    for (const v of activeWithDealer) {
      const check = checkMarketplaceReadiness(v);
      if (!check.ready) {
        nonCompliantCount++;
        if (!check.hasEnoughImages && !check.hasValidPrice) bothIssuesCount++;
        else if (!check.hasEnoughImages && check.imageCount === 0) noImagesCount++;
        else if (!check.hasEnoughImages && check.imageCount === 1) oneImageCount++;
        else if (!check.hasValidPrice) noPriceCount++;

        if (sampleNonCompliant.length < 10) {
          sampleNonCompliant.push({
            id: v.id,
            vin: v.vin,
            title: `${v.year || ''} ${v.make || ''} ${v.model || ''}`.trim(),
            vertical: v.vertical,
            imageCount: check.imageCount,
            hasValidPrice: check.hasValidPrice,
            reason: check.reason,
          });
        }
      }
    }

    return NextResponse.json({
      totalActiveWithDealer: activeWithDealer.length,
      nonCompliantCount,
      breakdown: {
        noImages: noImagesCount,
        oneImage: oneImageCount,
        noPrice: noPriceCount,
        bothIssues: bothIssuesCount,
      },
      sampleNonCompliant,
      message: nonCompliantCount > 0
        ? `Found ${nonCompliantCount} active vehicles that don't meet marketplace requirements. Use POST with dryRun=false to fix them.`
        : "All active vehicles meet marketplace requirements.",
    });
  } catch (error: any) {
    console.error("Backfill readiness check error:", error);
    return NextResponse.json(
      { error: "Failed to check readiness", details: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { dryRun = true, batchSize = 500 } = body;

    const activeWithDealer = await db
      .select({
        id: vehicles.id,
        vin: vehicles.vin,
        make: vehicles.make,
        model: vehicles.model,
        imageUrls: vehicles.imageUrls,
        advertisedPrice: vehicles.advertisedPrice,
        retailPrice: vehicles.retailPrice,
      })
      .from(vehicles)
      .where(
        and(
          eq(vehicles.isActive, true),
          isNotNull(vehicles.dealerId),
          sql`${vehicles.status} != 'Sold' OR ${vehicles.status} IS NULL`
        )
      );

    const nonCompliantIds: string[] = [];
    const affectedVehicles: any[] = [];

    for (const v of activeWithDealer) {
      const check = checkMarketplaceReadiness(v);
      if (!check.ready) {
        nonCompliantIds.push(v.id);
        affectedVehicles.push({
          id: v.id,
          vin: v.vin,
          title: `${v.make || ''} ${v.model || ''}`.trim(),
          reason: check.reason,
        });
      }
    }

    if (nonCompliantIds.length === 0) {
      return NextResponse.json({
        success: true,
        dryRun,
        message: "No non-compliant vehicles found. All active vehicles meet marketplace requirements.",
        updated: 0,
      });
    }

    if (dryRun) {
      return NextResponse.json({
        success: true,
        dryRun: true,
        message: `DRY RUN: Would mark ${nonCompliantIds.length} vehicles as inactive.`,
        wouldUpdate: nonCompliantIds.length,
        sampleAffected: affectedVehicles.slice(0, 20),
      });
    }

    let updated = 0;
    for (let i = 0; i < nonCompliantIds.length; i += batchSize) {
      const batch = nonCompliantIds.slice(i, i + batchSize);
      
      await db
        .update(vehicles)
        .set({
          isActive: false,
          status: "pending",
          updatedAt: new Date(),
        })
        .where(sql`${vehicles.id} = ANY(${batch})`);
      
      updated += batch.length;
      console.log(`[BACKFILL-READINESS] Updated batch ${Math.floor(i / batchSize) + 1}: ${batch.length} vehicles`);
    }

    console.log(`[BACKFILL-READINESS] Complete: ${updated} vehicles marked inactive by ${session.user.email || session.user.id}`);

    return NextResponse.json({
      success: true,
      dryRun: false,
      message: `Successfully marked ${updated} non-compliant vehicles as inactive.`,
      updated,
      affectedVehicles: affectedVehicles.slice(0, 50),
    });
  } catch (error: any) {
    console.error("Backfill readiness error:", error);
    return NextResponse.json(
      { error: "Failed to backfill", details: error.message },
      { status: 500 }
    );
  }
}
