import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { siteSettings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const settings = await db.select().from(siteSettings);
    const settingsObj: Record<string, any> = {};
    settings.forEach(s => { settingsObj[s.key] = s.value; });

    return NextResponse.json({
      settings: {
        siteName: settingsObj.siteName || "Vehicle Marketplace",
        contactEmail: settingsObj.contactEmail || "support@example.com",
        phoneNumber: settingsObj.phoneNumber || "(555) 123-4567",
        maintenanceMode: settingsObj.maintenanceMode === "true",
        featuredDealerLimit: parseInt(settingsObj.featuredDealerLimit) || 10,
        resultsPerPage: parseInt(settingsObj.resultsPerPage) || 24
      }
    });
  } catch (error) {
    console.error("Site settings error:", error);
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

    for (const [key, value] of Object.entries(body)) {
      await db.insert(siteSettings).values({ key, value: String(value) }).onConflictDoUpdate({ target: siteSettings.key, set: { value: String(value) } });
    }

    return NextResponse.json({ settings: body });
  } catch (error) {
    console.error("Update site settings error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
