import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

function normalizeMake(value: string) {
  const mappings: Record<string, string> = {
    "thor motor coach": "Thor",
    "winnebago industries": "Winnebago",
    "forest river inc": "Forest River",
  };
  return mappings[value.toLowerCase()] || value;
}

function normalizeType(value: string) {
  const mappings: Record<string, string> = {
    "class a motorhome": "Class A",
    "travel trailer": "Travel Trailer",
    "fifth wheel": "Fifth Wheel",
  };
  return mappings[value.toLowerCase()] || value;
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { field, value } = body;

    if (field && value) {
      let result;
      switch (field) {
        case "make":
          result = normalizeMake(value);
          break;
        case "type":
          result = normalizeType(value);
          break;
        default:
          return NextResponse.json({ error: "Unknown field" }, { status: 400 });
      }
      return NextResponse.json({ result });
    }

    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  } catch (error) {
    console.error("Normalization error:", error);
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
    const type = searchParams.get("type") || "stats";

    const [count] = await db.select({ count: sql<number>`count(*)::int` }).from(vehicles);

    if (type === "stats") {
      return NextResponse.json({
        stats: {
          totalNormalized: count?.count || 0,
          pendingReview: 0,
          lastUpdated: new Date().toISOString(),
        },
      });
    }

    if (type === "mappings") {
      return NextResponse.json({
        makeMappings: {
          "thor motor coach": "Thor",
          "winnebago industries": "Winnebago",
        },
        typeMappings: {
          "class a motorhome": "Class A",
          "travel trailer": "Travel Trailer",
        },
      });
    }

    return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  } catch (error) {
    console.error("Get normalization error:", error);
    return NextResponse.json({ stats: {} });
  }
}
