import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { vehiscoreSavedVehiscores } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const userId = (session.user as { id?: string; email: string }).id ?? session.user.email;
    if (!userId) {
      return NextResponse.json(
        { error: "User identification failed" },
        { status: 401 }
      );
    }
    
    const { id } = await params;

    const saved = await db
      .select()
      .from(vehiscoreSavedVehiscores)
      .where(
        and(
          eq(vehiscoreSavedVehiscores.id, id),
          eq(vehiscoreSavedVehiscores.userId, userId)
        )
      )
      .limit(1);

    if (saved.length === 0) {
      return NextResponse.json(
        { error: "Saved vehiscore not found" },
        { status: 404 }
      );
    }

    const savedVehiscore = saved[0];
    let answers: Record<string, unknown>;
    try {
      answers = JSON.parse(savedVehiscore.answers);
    } catch {
      return NextResponse.json(
        { error: "Invalid saved answers format" },
        { status: 400 }
      );
    }

    const baseUrl = request.nextUrl.origin;
    
    const submitResponse = await fetch(`${baseUrl}/api/vehiscore/submit-quiz`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Cookie": request.headers.get("cookie") || "",
      },
      body: JSON.stringify({
        shopType: savedVehiscore.shopType,
        answers,
      }),
    });

    if (!submitResponse.ok) {
      const errorText = await submitResponse.text().catch(() => "Unknown error");
      console.error("Re-run quiz failed:", submitResponse.status, errorText);
      return NextResponse.json(
        { error: `Failed to re-run search: ${submitResponse.status}` },
        { status: 500 }
      );
    }

    const quizResult = await submitResponse.json();
    const newMatchCount = quizResult.matchCount || quizResult.matches?.length || 0;
    const newSessionId = quizResult.sessionId || null;

    // Update match count and session ID with new results
    // Note: We intentionally keep the original answers/criteria - the purpose of a saved search
    // is to preserve user preferences and re-run against current inventory
    await db
      .update(vehiscoreSavedVehiscores)
      .set({
        matchCount: newMatchCount,
        matchSessionId: newSessionId,
        updatedAt: sql`NOW()`,
      })
      .where(eq(vehiscoreSavedVehiscores.id, id));

    return NextResponse.json({
      message: "Search re-run successfully",
      matchCount: newMatchCount,
      sessionId: newSessionId,
    });
  } catch (error) {
    console.error("Re-run saved vehiscore error:", error);
    return NextResponse.json(
      { error: "Failed to re-run search" },
      { status: 500 }
    );
  }
}
