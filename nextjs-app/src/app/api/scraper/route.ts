import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { importJobs, feedConfigs } from "@/lib/db/schema";
import { desc, sql } from "drizzle-orm";

const SCRAPER_API_URL = process.env.SCRAPER_API_URL || "https://ss-scraper.replit.app";
const SCRAPER_API_KEY = process.env.SCRAPER_API_KEY || "";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action");

    if (action === "status") {
      const [stats] = await db
        .select({
          total: sql<number>`count(*)::int`,
          pending: sql<number>`count(*) filter (where status = 'pending')::int`,
          completed: sql<number>`count(*) filter (where status = 'completed')::int`
        })
        .from(importJobs);

      return NextResponse.json({
        status: "running",
        activeJobs: stats?.pending || 0,
        queuedJobs: 0,
        completedToday: stats?.completed || 0,
        lastError: null,
      });
    }

    if (action === "jobs") {
      const jobs = await db
        .select()
        .from(importJobs)
        .orderBy(desc(importJobs.createdAt))
        .limit(20);

      return NextResponse.json({ jobs });
    }

    if (action === "mappings") {
      return NextResponse.json({
        mappings: [
          { source: "VehicleTitle", target: "title", confidence: 0.95 },
          { source: "ListPrice", target: "price", confidence: 0.98 },
        ],
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Scraper GET error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { action, url, dealerId, feedConfigId, mappings } = body;

    if (action === "scrape") {
      if (!url) {
        return NextResponse.json({ error: "URL required" }, { status: 400 });
      }

      const [job] = await db
        .insert(importJobs)
        .values({
          feedConfigId: feedConfigId || "default",
          status: "pending" as any
        })
        .returning();

      return NextResponse.json({ job });
    }

    if (action === "update-mappings") {
      if (!mappings || !Array.isArray(mappings)) {
        return NextResponse.json({ error: "Mappings required" }, { status: 400 });
      }

      return NextResponse.json({ success: true, mappings });
    }

    if (action === "test") {
      try {
        const response = await fetch(`${SCRAPER_API_URL}/health`, {
          headers: { Authorization: `Bearer ${SCRAPER_API_KEY}` },
        });
        const healthy = response.ok;
        return NextResponse.json({ healthy, url: SCRAPER_API_URL });
      } catch {
        return NextResponse.json({ healthy: false, error: "Connection failed" });
      }
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Scraper POST error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
