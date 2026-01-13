import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql, and, isNotNull } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const apiDealerName = searchParams.get("apiDealerName");

    if (!apiDealerName) {
      return NextResponse.json({ error: "apiDealerName is required" }, { status: 400 });
    }

    const rawDataField = sql`${vehicles.rawApiData}->>'Dealer_Name'`;

    const mappedVehicles = await db
      .select({
        id: vehicles.id,
        year: vehicles.year,
        make: vehicles.make,
        model: vehicles.model,
        advertisedPrice: vehicles.advertisedPrice,
        status: vehicles.status,
        isActive: vehicles.isActive,
        imageUrls: vehicles.imageUrls,
        vertical: vehicles.vertical,
        rvTypeId: vehicles.rvTypeId,
        boatTypeId: vehicles.boatTypeId,
        cycleTypeId: vehicles.cycleTypeId,
        atvTypeId: vehicles.atvTypeId,
        autoTypeId: vehicles.autoTypeId,
        snowmobileTypeId: vehicles.snowmobileTypeId,
        vin: vehicles.vin,
      })
      .from(vehicles)
      .where(
        and(
          sql`${rawDataField} = ${apiDealerName}`,
          isNotNull(vehicles.dealerId)
        )
      )
      .limit(10000);

    const issues = {
      noImages: [] as any[],
      singleImage: [] as any[],
      noPrice: [] as any[],
      notInStock: [] as any[],
      notActive: [] as any[],
      noTypeId: [] as any[],
    };

    const liveVehicles: any[] = [];

    for (const v of mappedVehicles) {
      const imageArray = v.imageUrls as string[] | null;
      const hasValidImages = imageArray && 
        Array.isArray(imageArray) && 
        imageArray.length >= 2 && 
        imageArray[0] && 
        imageArray[0].trim() !== '';
      
      const price = v.advertisedPrice ? parseFloat(v.advertisedPrice) : 0;
      const hasPrice = price > 0;
      const isInStock = v.status === 'In Stock';
      const isActiveFlag = v.isActive === true;
      
      // Check for vertical-specific type ID
      const getTypeIdForVertical = (vertical: string) => {
        switch (vertical) {
          case 'rv': return v.rvTypeId;
          case 'boat': return v.boatTypeId;
          case 'cycle': return v.cycleTypeId;
          case 'atv': return v.atvTypeId;
          case 'auto': return v.autoTypeId;
          case 'snowmobile': return v.snowmobileTypeId;
          default: return null;
        }
      };
      const typeId = getTypeIdForVertical(v.vertical);
      const hasTypeId = typeId !== null && typeId !== undefined;

      const vehicleInfo = {
        id: v.id,
        year: v.year,
        make: v.make,
        model: v.model,
        price: price,
        status: v.status,
        isActive: v.isActive,
        imageCount: imageArray?.length || 0,
        typeId: typeId,
        vertical: v.vertical,
        vin: v.vin,
      };

      let hasIssue = false;

      if (!imageArray || imageArray.length === 0 || !imageArray[0] || imageArray[0].trim() === '') {
        issues.noImages.push(vehicleInfo);
        hasIssue = true;
      } else if (imageArray.length === 1) {
        issues.singleImage.push(vehicleInfo);
        hasIssue = true;
      }

      if (!hasPrice) {
        issues.noPrice.push(vehicleInfo);
        hasIssue = true;
      }

      if (!isInStock) {
        issues.notInStock.push(vehicleInfo);
        hasIssue = true;
      }

      if (!isActiveFlag) {
        issues.notActive.push(vehicleInfo);
        hasIssue = true;
      }

      if (!hasTypeId) {
        issues.noTypeId.push(vehicleInfo);
        hasIssue = true;
      }

      if (!hasIssue) {
        liveVehicles.push(vehicleInfo);
      }
    }

    const summary = {
      totalMapped: mappedVehicles.length,
      totalLive: liveVehicles.length,
      totalWithIssues: mappedVehicles.length - liveVehicles.length,
      issueBreakdown: {
        noImages: issues.noImages.length,
        singleImage: issues.singleImage.length,
        noPrice: issues.noPrice.length,
        notInStock: issues.notInStock.length,
        notActive: issues.notActive.length,
        noTypeId: issues.noTypeId.length,
      },
    };

    return NextResponse.json({
      apiDealerName,
      summary,
      issues: {
        noImages: issues.noImages.slice(0, 100),
        singleImage: issues.singleImage.slice(0, 100),
        noPrice: issues.noPrice.slice(0, 100),
        notInStock: issues.notInStock.slice(0, 100),
        notActive: issues.notActive.slice(0, 100),
        noTypeId: issues.noTypeId.slice(0, 100),
      },
    });
  } catch (error) {
    console.error("[gap-analysis] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch gap analysis" },
      { status: 500 }
    );
  }
}
