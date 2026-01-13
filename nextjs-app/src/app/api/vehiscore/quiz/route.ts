import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical") || "rv";

    const questions = [
      { id: 1, question: "How often do you plan to travel?", options: ["Occasionally", "Monthly", "Weekly", "Full-time"] },
      { id: 2, question: "How many people typically travel with you?", options: ["1-2", "3-4", "5-6", "7+"] },
      { id: 3, question: "What's your budget range?", options: ["Under $50K", "$50K-$100K", "$100K-$200K", "Over $200K"] },
      { id: 4, question: "Do you prefer new or used?", options: ["New only", "Prefer new", "Either", "Prefer used"] },
    ];

    return NextResponse.json({ vertical, questions });
  } catch (error) {
    console.error("Get quiz error:", error);
    return NextResponse.json({ questions: [] });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { vertical, answers } = body;

    const matches = await db
      .select({
        id: vehicles.id,
        make: vehicles.make,
        model: vehicles.model,
      })
      .from(vehicles)
      .where(eq(vehicles.vertical, vertical || "rv"))
      .limit(5);

    const recommendations = matches.map((v, i) => ({
      id: v.id,
      make: v.make,
      model: v.model,
      matchScore: 95 - i * 5
    }));

    return NextResponse.json({
      vertical,
      matchCount: matches.length,
      recommendations
    });
  } catch (error) {
    console.error("Process quiz error:", error);
    return NextResponse.json({ matchCount: 0, recommendations: [] });
  }
}
