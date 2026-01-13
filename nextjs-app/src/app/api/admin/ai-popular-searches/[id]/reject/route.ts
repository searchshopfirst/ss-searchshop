import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { aiPopularSearchSuggestions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    
    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const user = session.user as any;
    if (user.role !== "admin") {
      return NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      );
    }

    const { id } = await params;

    const [suggestion] = await db
      .select()
      .from(aiPopularSearchSuggestions)
      .where(eq(aiPopularSearchSuggestions.id, id))
      .limit(1);

    if (!suggestion) {
      return NextResponse.json(
        { error: "Suggestion not found" },
        { status: 404 }
      );
    }

    if (suggestion.status !== "pending") {
      return NextResponse.json(
        { error: `Suggestion already ${suggestion.status}` },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { reason } = body;

    await db
      .update(aiPopularSearchSuggestions)
      .set({
        status: "rejected",
        rejectedAt: new Date(),
      })
      .where(eq(aiPopularSearchSuggestions.id, id));

    return NextResponse.json({
      success: true,
      suggestion: { ...suggestion, status: "rejected" },
      reason: reason || null,
    });
  } catch (error) {
    console.error("Reject AI suggestion error:", error);
    return NextResponse.json(
      { error: "Failed to reject suggestion" },
      { status: 500 }
    );
  }
}
