import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dealers, vehicles } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { auth } from "@/lib/auth/config";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const dealerId = id;
    const { searchParams } = new URL(request.url);
    const includeInventory = searchParams.get("includeInventory") === "true";

    const result = await db
      .select({
        id: dealers.id,
        name: dealers.name,
        address: dealers.address,
        city: dealers.city,
        state: dealers.state,
        zipcode: dealers.zipcode,
        phone: dealers.mainPhone,
        email: dealers.mainEmail,
        website: dealers.website,
        logoUrl: dealers.logoUrl,
        latitude: dealers.latitude,
        longitude: dealers.longitude,
        description: dealers.description,
        status: dealers.status,
        featured: dealers.featured,
        shopTypes: dealers.shopTypes,
        rating: dealers.rating,
        reviewCount: dealers.reviewCount,
        operatingHours: dealers.operatingHours,
        maskMainPhone: dealers.maskMainPhone,
        maskMainEmail: dealers.maskMainEmail,
        isVerified: dealers.isVerified,
        createdAt: dealers.createdAt,
        vehicleCount: sql<number>`(
          SELECT COUNT(*)::int FROM ${vehicles} 
          WHERE ${vehicles.dealerId} = ${dealers.id} 
          AND ${vehicles.isActive} = true
        )`,
      })
      .from(dealers)
      .where(eq(dealers.id, dealerId))
      .limit(1);

    if (result.length === 0) {
      return NextResponse.json(
        { error: "Dealer not found" },
        { status: 404 }
      );
    }

    const dealer = result[0];

    // Optionally include full inventory
    if (includeInventory) {
      const inventory = await db
        .select({
          id: vehicles.id,
          stockNumber: vehicles.stockNumber,
          vin: vehicles.vin,
          year: vehicles.year,
          make: vehicles.make,
          model: vehicles.model,
          trim: vehicles.trim,
          price: vehicles.price,
          mileage: vehicles.mileage,
          condition: vehicles.condition,
          vertical: vehicles.vertical,
          vehicleType: vehicles.vehicleType,
          primaryImage: vehicles.primaryImage,
          images: vehicles.images,
          exteriorColor: vehicles.exteriorColor,
          interiorColor: vehicles.interiorColor,
          fuelType: vehicles.fuelType,
          transmission: vehicles.transmission,
          drivetrain: vehicles.drivetrain,
          engine: vehicles.engine,
          length: vehicles.length,
          sleeps: vehicles.sleeps,
          slideouts: vehicles.slideouts,
          description: vehicles.description,
          features: vehicles.features,
          isActive: vehicles.isActive,
          isSold: vehicles.isSold,
          createdAt: vehicles.createdAt,
          updatedAt: vehicles.updatedAt,
        })
        .from(vehicles)
        .where(eq(vehicles.dealerId, dealerId));

      return NextResponse.json({ 
        dealer,
        inventory,
        inventoryCount: inventory.length
      });
    }

    const response = NextResponse.json({ dealer });
    response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    return response;
  } catch (error) {
    console.error("Get dealer error:", error);
    return NextResponse.json(
      { error: "Failed to fetch dealer" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    
    // If trying to activate, verify dealer has logo
    if (body.status === "active") {
      const dealerCheck = await db
        .select({ logoUrl: dealers.logoUrl })
        .from(dealers)
        .where(eq(dealers.id, id))
        .limit(1);
      
      if (dealerCheck.length === 0) {
        return NextResponse.json({ error: "Dealer not found" }, { status: 404 });
      }
      
      if (!dealerCheck[0].logoUrl) {
        return NextResponse.json({ 
          error: "Cannot activate dealer without a logo. Please add a logo in the dealer profile first." 
        }, { status: 400 });
      }
    }
    
    // Build update object with allowed fields
    const updateData: Record<string, any> = {};
    
    if (body.status !== undefined) {
      updateData.status = body.status;
    }
    if (body.featured !== undefined) {
      updateData.featured = body.featured;
    }
    if (body.name !== undefined) {
      updateData.name = body.name;
    }
    
    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
    }
    
    updateData.updatedAt = new Date();
    
    const result = await db
      .update(dealers)
      .set(updateData)
      .where(eq(dealers.id, id))
      .returning({ id: dealers.id, status: dealers.status, featured: dealers.featured });
    
    if (result.length === 0) {
      return NextResponse.json({ error: "Dealer not found" }, { status: 404 });
    }
    
    return NextResponse.json({ success: true, dealer: result[0] });
  } catch (error) {
    console.error("Update dealer error:", error);
    return NextResponse.json(
      { error: "Failed to update dealer" },
      { status: 500 }
    );
  }
}
