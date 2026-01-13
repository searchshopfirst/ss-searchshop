import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { importJobs, feedConfigs } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { feedId, action } = body;

    if (action === "run") {
      const [job] = await db
        .insert(importJobs)
        .values({
          feedConfigId: feedId,
          status: "pending" as any,
        })
        .returning();

      return NextResponse.json({ job });
    }

    if (action === "preview") {
      return NextResponse.json({
        preview: {
          totalRecords: 0,
          sampleRecords: [],
          fieldMappings: { detected: [], suggested: {} }
        }
      });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const feedId = searchParams.get("feedId");

    let imports;
    if (feedId) {
      imports = await db
        .select()
        .from(importJobs)
        .where(eq(importJobs.feedConfigId, feedId))
        .orderBy(desc(importJobs.createdAt))
        .limit(20);
    } else {
      imports = await db
        .select()
        .from(importJobs)
        .orderBy(desc(importJobs.createdAt))
        .limit(20);
    }

    return NextResponse.json({ imports });
  } catch (error) {
    console.error("Get imports error:", error);
    return NextResponse.json({ imports: [] });
  }
}
