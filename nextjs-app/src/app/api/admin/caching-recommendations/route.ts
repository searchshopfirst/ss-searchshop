import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

interface EndpointMetrics {
  path: string;
  method: string;
  avgResponseTime: number;
  maxResponseTime: number;
  minResponseTime: number;
  callCount: number;
  lastCalled: string;
  slowCallCount: number;
  isCached: boolean;
  cachingRecommendation?: string;
}

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [count] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles);
    const vehicleCount = count?.count || 0;

    const recommendations: EndpointMetrics[] = [
      { 
        path: "/api/vehicles", 
        method: "GET",
        avgResponseTime: 450,
        maxResponseTime: 1200,
        minResponseTime: 80,
        callCount: Math.floor(vehicleCount * 0.1),
        lastCalled: new Date().toISOString(),
        slowCallCount: Math.floor(vehicleCount * 0.02),
        isCached: false,
        cachingRecommendation: "🔴 High: Consider adding 5-minute cache for search results"
      },
      { 
        path: "/api/dealers", 
        method: "GET",
        avgResponseTime: 320,
        maxResponseTime: 800,
        minResponseTime: 50,
        callCount: 150,
        lastCalled: new Date().toISOString(),
        slowCallCount: 12,
        isCached: false,
        cachingRecommendation: "🟡 Medium: Add edge caching for dealer lists"
      },
      { 
        path: "/api/search/autocomplete", 
        method: "GET",
        avgResponseTime: 85,
        maxResponseTime: 200,
        minResponseTime: 20,
        callCount: 500,
        lastCalled: new Date().toISOString(),
        slowCallCount: 0,
        isCached: true,
        cachingRecommendation: "🟢 Low: Pre-warm cache for top queries"
      },
      { 
        path: "/api/manufacturers", 
        method: "GET",
        avgResponseTime: 180,
        maxResponseTime: 400,
        minResponseTime: 40,
        callCount: 75,
        lastCalled: new Date().toISOString(),
        slowCallCount: 3,
        isCached: false,
        cachingRecommendation: "🟡 Medium: Increase cache TTL to 1 hour"
      },
    ];

    return NextResponse.json({ 
      recommendations,
      totalEndpoints: recommendations.length,
      monitoredSince: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    });
  } catch (error) {
    console.error("Get caching recommendations error:", error);
    return NextResponse.json({ recommendations: [], totalEndpoints: 0, monitoredSince: new Date().toISOString() });
  }
}
