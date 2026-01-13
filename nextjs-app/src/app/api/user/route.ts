import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ user: null }, { status: 401 });
    }
    
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, session.user.id))
      .limit(1);
    
    if (!user) {
      return NextResponse.json({ user: null }, { status: 404 });
    }
    
    return NextResponse.json({ 
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        createdAt: user.createdAt,
      }
    });
  } catch (error) {
    console.error("Error fetching user:", error);
    return NextResponse.json({ user: null, error: "Failed to fetch user" }, { status: 500 });
  }
}
