import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehiscoreAdminSettings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth/config";

const DEFAULT_CONFIG = {
  criteria: [
    {
      id: "budget",
      label: "Budget",
      weight: 30,
      isHardFilter: true,
      tolerance: 0.30,
      enabled: true,
      description: "Price range matching with tolerance for slightly over/under budget",
    },
    {
      id: "type",
      label: "Vehicle Type",
      weight: 25,
      isHardFilter: true,
      tolerance: 0,
      enabled: true,
      description: "Must match one of the selected vehicle types",
    },
    {
      id: "condition",
      label: "Condition",
      weight: 15,
      isHardFilter: false,
      tolerance: 0,
      enabled: true,
      description: "New vs Used preference matching",
    },
    {
      id: "year",
      label: "Year Range",
      weight: 10,
      isHardFilter: false,
      tolerance: 2,
      enabled: true,
      description: "Model year preference with tolerance for nearby years",
    },
    {
      id: "features",
      label: "Features",
      weight: 20,
      isHardFilter: false,
      tolerance: 0,
      enabled: true,
      description: "Matching must-have and nice-to-have features",
    },
  ],
  featureSynonyms: {
    "king-bed": ["king bed", "king size bed", "king master"],
    "queen-bed": ["queen bed", "queen size bed", "queen master"],
    "bunk-beds": ["bunk bed", "bunk", "bunks", "bunkhouse"],
    "outdoor-kitchen": ["outdoor kitchen", "outside kitchen", "exterior kitchen"],
    "washer-dryer": ["washer", "dryer", "w/d", "laundry"],
    "solar-panels": ["solar", "solar panel", "solar power", "solar package"],
    "generator": ["generator", "gen", "onan", "onboard generator"],
  },
  minimumMatchScore: 40,
  maxResults: 20,
};

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const setting = await db.query.vehiscoreAdminSettings.findFirst({
      where: eq(vehiscoreAdminSettings.key, "scoring_config"),
    });

    if (setting) {
      try {
        return NextResponse.json(JSON.parse(setting.value));
      } catch {
        return NextResponse.json(DEFAULT_CONFIG);
      }
    }

    return NextResponse.json(DEFAULT_CONFIG);
  } catch (error) {
    console.error("Scoring config fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch scoring config" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const config = await request.json();

    const existing = await db.query.vehiscoreAdminSettings.findFirst({
      where: eq(vehiscoreAdminSettings.key, "scoring_config"),
    });

    if (existing) {
      await db
        .update(vehiscoreAdminSettings)
        .set({
          value: JSON.stringify(config),
          updatedAt: new Date(),
        })
        .where(eq(vehiscoreAdminSettings.key, "scoring_config"));
    } else {
      await db.insert(vehiscoreAdminSettings).values({
        key: "scoring_config",
        value: JSON.stringify(config),
        description: "VehiScore matching algorithm configuration",
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Scoring config update error:", error);
    return NextResponse.json({ error: "Failed to update scoring config" }, { status: 500 });
  }
}
