import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { seoSettings } from "@/lib/db/schema";
import { desc, eq, ilike } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const settings = await db
      .select()
      .from(seoSettings)
      .where(ilike(seoSettings.settingKey, "script_%"))
      .orderBy(desc(seoSettings.createdAt));

    const scripts = settings.map(s => ({
      id: s.id,
      name: s.settingKey.replace("script_", ""),
      location: "head",
      isActive: s.settingValue !== "disabled",
      code: s.settingValue,
    }));

    return NextResponse.json({ scripts });
  } catch (error) {
    console.error("SEO scripts error:", error);
    return NextResponse.json({ scripts: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    const [script] = await db
      .insert(seoSettings)
      .values({
        settingKey: `script_${body.name?.toLowerCase().replace(/\s+/g, "_")}`,
        settingValue: body.code,
        settingType: "text",
        description: `${body.name} script - ${body.location || "head"}`,
      })
      .returning();

    return NextResponse.json({ 
      script: {
        id: script.id,
        name: body.name,
        location: body.location,
        isActive: true,
        code: body.code,
      }
    }, { status: 201 });
  } catch (error) {
    console.error("Create script error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
