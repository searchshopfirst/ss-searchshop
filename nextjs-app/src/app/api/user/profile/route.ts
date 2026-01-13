import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, session.user.id))
      .limit(1);

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      profile: {
        id: user.id,
        email: user.email,
        name: user.displayName || user.firstName || user.username,
        slug: user.profileSlug || user.email?.split("@")[0] || "user",
        bio: user.bio || "",
        avatarUrl: user.profileImageUrl,
        isPublic: user.isPublicProfile || false,
        preferences: {
          emailNotifications: true,
          priceAlerts: true,
          savedSearchAlerts: true
        }
      }
    });
  } catch (error) {
    console.error("Profile fetch error:", error);
    return NextResponse.json({ error: "Failed to fetch profile" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    
    const updated = await db
      .update(users)
      .set({
        displayName: body.name,
        bio: body.bio,
        isPublicProfile: body.isPublic,
      })
      .where(eq(users.id, session.user.id))
      .returning();

    return NextResponse.json({
      profile: updated[0]
    });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
