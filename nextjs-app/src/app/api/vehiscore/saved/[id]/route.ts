import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { vehiscoreSavedVehiscores } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(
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

    return NextResponse.json({ savedVehiscore: saved[0] });
  } catch (error) {
    console.error("Get saved vehiscore error:", error);
    return NextResponse.json(
      { error: "Failed to fetch saved vehiscore" },
      { status: 500 }
    );
  }
}

export async function DELETE(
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

    const result = await db
      .delete(vehiscoreSavedVehiscores)
      .where(
        and(
          eq(vehiscoreSavedVehiscores.id, id),
          eq(vehiscoreSavedVehiscores.userId, userId)
        )
      )
      .returning({ id: vehiscoreSavedVehiscores.id });

    if (result.length === 0) {
      return NextResponse.json(
        { error: "Saved vehiscore not found or already deleted" },
        { status: 404 }
      );
    }

    return NextResponse.json({ message: "Saved vehiscore deleted successfully" });
  } catch (error) {
    console.error("Delete saved vehiscore error:", error);
    return NextResponse.json(
      { error: "Failed to delete saved vehiscore" },
      { status: 500 }
    );
  }
}
