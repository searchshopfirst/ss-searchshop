import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { bannerTemplates } from "@/lib/db/schema";
import { desc } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const templates = await db
      .select()
      .from(bannerTemplates)
      .orderBy(desc(bannerTemplates.createdAt))
      .limit(100);

    return NextResponse.json({ templates });
  } catch (error) {
    console.error("Get banner templates error:", error);
    return NextResponse.json({ templates: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    
    const [template] = await db
      .insert(bannerTemplates)
      .values(body)
      .returning();

    return NextResponse.json({ template }, { status: 201 });
  } catch (error) {
    console.error("Create banner template error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
