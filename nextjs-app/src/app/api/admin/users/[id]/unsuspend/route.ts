import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const result = await db
      .update(users)
      .set({ 
        role: "consumer"
      })
      .where(eq(users.id, id))
      .returning({ id: users.id });

    if (result.length === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      userId: id,
      status: "active",
      unsuspendedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Unsuspend user error:", error);
    return NextResponse.json({ error: "Failed to unsuspend user" }, { status: 500 });
  }
}
