import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { siteSettings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const settings = await db.select().from(siteSettings).where(eq(siteSettings.key, "similarity_settings"));
    const parsed = settings[0]?.value ? JSON.parse(settings[0].value) : null;

    return NextResponse.json({
      settings: parsed || {
        priceWeight: 0.3,
        yearWeight: 0.2,
        makeWeight: 0.2,
        typeWeight: 0.15,
        locationWeight: 0.15,
        maxResults: 10
      }
    });
  } catch (error) {
    console.error("Similarity settings error:", error);
    return NextResponse.json({ settings: {} });
  }
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    await db.insert(siteSettings).values({ key: "similarity_settings", value: JSON.stringify(body) }).onConflictDoUpdate({ target: siteSettings.key, set: { value: JSON.stringify(body) } });
    return NextResponse.json({ settings: body });
  } catch (error) {
    console.error("Update similarity settings error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
