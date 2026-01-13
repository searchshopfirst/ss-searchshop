import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { vehiscoreSavedVehiscores } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { randomUUID } from "crypto";

export async function GET(request: NextRequest) {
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

    const saved = await db
      .select()
      .from(vehiscoreSavedVehiscores)
      .where(eq(vehiscoreSavedVehiscores.userId, userId))
      .orderBy(desc(vehiscoreSavedVehiscores.createdAt));

    return NextResponse.json({ savedVehiscores: saved });
  } catch (error) {
    console.error("Get saved vehiscores error:", error);
    return NextResponse.json(
      { error: "Failed to fetch saved vehiscores" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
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
    const { name, shopType, answers, matchCount, matchSessionId, notificationFrequency } = await request.json();

    if (!name || !shopType || !answers) {
      return NextResponse.json(
        { error: "Name, shop type, and answers are required" },
        { status: 400 }
      );
    }

    const result = await db
      .insert(vehiscoreSavedVehiscores)
      .values({
        id: randomUUID(),
        userId,
        name,
        shopType,
        answers: typeof answers === "string" ? answers : JSON.stringify(answers),
        matchCount: matchCount || 0,
        matchSessionId: matchSessionId || null,
        notificationFrequency: notificationFrequency || "none",
      })
      .returning({ id: vehiscoreSavedVehiscores.id });

    return NextResponse.json({ 
      message: "Vehiscore saved successfully", 
      id: result[0].id 
    });
  } catch (error) {
    console.error("Save vehiscore error:", error);
    return NextResponse.json(
      { error: "Failed to save vehiscore" },
      { status: 500 }
    );
  }
}
