import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehiscoreQuizSessions } from "@/lib/db/schema";
import { sql, eq } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");

    const [stats] = await db
      .select({
        totalQuizzes: sql<number>`count(*)::int`,
        completedQuizzes: sql<number>`count(*) filter (where ${vehiscoreQuizSessions.completedAt} is not null)::int`,
      })
      .from(vehiscoreQuizSessions);

    const vehiscoreConfig = {
      rv: {
        questions: [
          {
            id: "usage",
            question: "How do you plan to use your RV?",
            options: ["Weekend trips", "Extended vacations", "Full-time living", "Workamping"],
            weights: { "Full-time living": { sleeps: 2, length: 1.5 } },
          },
          {
            id: "travelers",
            question: "How many people will typically travel with you?",
            options: ["1-2", "3-4", "5-6", "7+"],
            weights: { "5-6": { sleeps: 2.5 }, "7+": { sleeps: 3 } },
          },
          {
            id: "budget",
            question: "What is your budget range?",
            options: ["Under $50k", "$50k-$100k", "$100k-$200k", "Over $200k"],
            weights: {},
          },
        ],
        scoring: {
          sleepsWeight: 1.5,
          priceWeight: 2.0,
          conditionWeight: 1.0,
          typeWeight: 1.5,
        },
      },
      stats: {
        totalQuizzes: stats?.totalQuizzes || 0,
        completionRate: stats?.totalQuizzes 
          ? Math.round((stats.completedQuizzes / stats.totalQuizzes) * 100) 
          : 0,
        avgMatchScore: 85,
        topMatchedType: "Travel Trailer",
      },
    };

    if (vertical) {
      return NextResponse.json({
        vertical,
        config: vehiscoreConfig[vertical as keyof typeof vehiscoreConfig] || null,
        stats: vehiscoreConfig.stats,
      });
    }

    return NextResponse.json(vehiscoreConfig);
  } catch (error) {
    console.error("Vehiscore error:", error);
    return NextResponse.json({ stats: { totalQuizzes: 0, completionRate: 0 } });
  }
}

export async function PATCH(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { vertical, questions, scoring } = body;

    if (!vertical) {
      return NextResponse.json({ error: "Vertical required" }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      vertical,
      questions: questions || [],
      scoring: scoring || {},
      updatedAt: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
