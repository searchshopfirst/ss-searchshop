import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const creditTier = searchParams.get("creditTier") || "good";

    const rates: Record<string, any> = {
      excellent: { minRate: 4.9, maxRate: 5.9, terms: [60, 84, 120, 180] },
      good: { minRate: 5.9, maxRate: 7.9, terms: [60, 84, 120, 180] },
      fair: { minRate: 7.9, maxRate: 11.9, terms: [60, 84, 120] },
      poor: { minRate: 11.9, maxRate: 18.9, terms: [60, 84] },
    };

    return NextResponse.json({
      creditTier,
      rates: rates[creditTier] || rates.good,
      lastUpdated: new Date().toISOString()
    });
  } catch (error) {
    console.error("Financing rates error:", error);
    return NextResponse.json({ creditTier: "good", rates: { minRate: 5.9, maxRate: 7.9, terms: [60, 84, 120, 180] } });
  }
}
