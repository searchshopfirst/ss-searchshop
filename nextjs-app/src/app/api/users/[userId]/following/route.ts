import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { userFollowers, users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params;

    const follows = await db
      .select({
        id: users.id,
        displayName: users.displayName,
        profileSlug: users.profileSlug
      })
      .from(userFollowers)
      .innerJoin(users, eq(userFollowers.followingId, users.id))
      .where(eq(userFollowers.followerId, userId));

    return NextResponse.json({ 
      userId, 
      following: follows, 
      count: follows.length 
    });
  } catch (error) {
    console.error("Get following error:", error);
    return NextResponse.json({ userId: (await params).userId, following: [], count: 0 });
  }
}
