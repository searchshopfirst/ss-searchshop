import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { bannerTemplates } from "@/lib/db/schema";
import { sql, desc } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const designSets = [
      { name: "default", templates: 5, colors: ["#1a73e8", "#ffffff", "#333333"] },
      { name: "rv", templates: 3, colors: ["#2e7d32", "#ffffff", "#1b5e20"] },
      { name: "boat", templates: 3, colors: ["#0277bd", "#ffffff", "#01579b"] },
    ];

    return NextResponse.json({ designSets });
  } catch (error) {
    console.error("Get design sets error:", error);
    return NextResponse.json({ designSets: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    return NextResponse.json({ designSet: { ...body, createdAt: new Date().toISOString() } }, { status: 201 });
  } catch (error) {
    console.error("Create design set error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
