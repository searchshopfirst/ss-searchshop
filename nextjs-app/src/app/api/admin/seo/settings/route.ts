import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { seoSettings } from "@/lib/db/schema";
import { desc } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const settings = await db
      .select()
      .from(seoSettings)
      .orderBy(desc(seoSettings.createdAt));

    return NextResponse.json({ 
      settings: settings.map(s => ({
        id: s.id,
        key: s.settingKey,
        value: s.settingValue,
        type: s.settingType,
      }))
    });
  } catch (error) {
    console.error("SEO settings error:", error);
    return NextResponse.json({ settings: [] });
  }
}
