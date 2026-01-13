import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { feedConfigs, dealers } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const feeds = await db.select().from(feedConfigs);
    return NextResponse.json({ feeds });
  } catch (error) {
    console.error("Get feeds error:", error);
    return NextResponse.json({ feeds: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    
    const [feed] = await db
      .insert(feedConfigs)
      .values(body)
      .returning();

    return NextResponse.json({ feed }, { status: 201 });
  } catch (error) {
    console.error("Create feed error:", error);
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
