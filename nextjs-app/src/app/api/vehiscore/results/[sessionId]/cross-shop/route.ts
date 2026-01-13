import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles, vehiscoreQuizSessions } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params;

    const session = await db.query.vehiscoreQuizSessions.findFirst({
      where: eq(vehiscoreQuizSessions.sessionId, sessionId),
    });

    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const answers = JSON.parse(session.answers);
    const budget = answers.budget?.max || 50000;
    const intent = answers.intent || 'exploring';

    const crossShopRecommendations: Array<{ shopType: string; reason: string; priority: number }> = [];

    if (session.shopType === 'rv') {
      if (budget < 30000) {
        crossShopRecommendations.push({
          shopType: 'auto',
          reason: 'Truck campers and SUVs for budget-friendly camping',
          priority: 1
        });
      }
      if (intent === 'recreation' || intent === 'weekend_trips') {
        crossShopRecommendations.push({
          shopType: 'atv',
          reason: 'ATVs perfect for off-road adventures at your destination',
          priority: 2
        });
        crossShopRecommendations.push({
          shopType: 'boat',
          reason: 'Boats for water recreation near camping sites',
          priority: 3
        });
      }
    } else if (session.shopType === 'atv') {
      crossShopRecommendations.push({
        shopType: 'cycle',
        reason: 'Motorcycles for on-road adventure riding',
        priority: 1
      });
      if (answers.terrain?.includes('snow') || answers.climate === 'cold') {
        crossShopRecommendations.push({
          shopType: 'snowmobile',
          reason: 'Snowmobiles for winter terrain exploration',
          priority: 2
        });
      }
    } else if (session.shopType === 'boat') {
      crossShopRecommendations.push({
        shopType: 'rv',
        reason: 'RVs for camping near your favorite lakes and waterways',
        priority: 1
      });
    }

    const recommendations = await Promise.all(
      crossShopRecommendations.slice(0, 2).map(async (rec) => {
        const crossVehicles = await db
          .select({
            id: vehicles.id,
            title: vehicles.title,
            year: vehicles.year,
            advertisedPrice: vehicles.advertisedPrice,
            imageUrls: vehicles.imageUrls,
            vertical: vehicles.vertical,
          })
          .from(vehicles)
          .where(and(
            eq(vehicles.vertical, rec.shopType),
            eq(vehicles.status, 'In Stock'),
            eq(vehicles.isActive, true),
            sql`array_length(${vehicles.imageUrls}, 1) > 1`
          ))
          .limit(3);

        return {
          shopType: rec.shopType,
          reason: rec.reason,
          vehicles: crossVehicles.map(v => ({
            id: v.id,
            name: v.title,
            year: v.year,
            price: v.advertisedPrice ? parseFloat(String(v.advertisedPrice)) : 0,
            image: v.imageUrls && v.imageUrls.length > 0 ? v.imageUrls[0] : null,
            shopType: v.vertical,
          })),
        };
      })
    );

    return NextResponse.json({
      currentShopType: session.shopType,
      recommendations: recommendations.filter(r => r.vehicles.length > 0),
    });
  } catch (error) {
    console.error("Cross-shop recommendations error:", error);
    return NextResponse.json({ error: "Failed to fetch cross-shop recommendations" }, { status: 500 });
  }
}
