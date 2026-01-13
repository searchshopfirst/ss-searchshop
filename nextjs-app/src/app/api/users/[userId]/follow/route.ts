import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { userFollowers } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { userId } = await params;

    await db
      .insert(userFollowers)
      .values({
        followerId: session.user.id,
        followingId: userId
      })
      .onConflictDoNothing();

    return NextResponse.json({
      success: true,
      following: userId,
      followedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Follow user error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { userId } = await params;

    await db
      .delete(userFollowers)
      .where(and(
        eq(userFollowers.followerId, session.user.id),
        eq(userFollowers.followingId, userId)
      ));

    return NextResponse.json({ success: true, unfollowed: userId });
  } catch (error) {
    console.error("Unfollow user error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
