import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";

import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

const SECRET = new TextEncoder().encode(
  process.env.NEXTAUTH_SECRET || "searchshop-nextjs-secret-key-2024"
);

async function getCustomSession(request?: Request) {
  let token: string | null = null;
  
  if (request) {
    const authHeader = request.headers.get('Authorization');
    if (authHeader?.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    }
  }
  
  if (!token) {
    const cookieStore = await cookies();
    token = cookieStore.get("app-session")?.value || null;
  }
  
  if (!token) return null;
  
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return {
      user: {
        id: payload.id as string,
        email: payload.email as string,
        name: payload.name as string,
        role: payload.role as string,
        dealerId: payload.dealerId as string | null,
      }
    };
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  // Try custom session first (with Authorization header), then fall back to NextAuth
  let session = await getCustomSession(request);
  
  if (!session) {
    session = await auth();
  }
  
  if (!session?.user) {
    return NextResponse.json({ user: null });
  }

  // Get the role from the session (set by JWT callback)
  const sessionRole = (session.user as any).role;

  try {
    const user = await db
      .select({
        id: users.id,
        email: users.email,
        username: users.username,
        role: users.role,
        firstName: users.firstName,
        lastName: users.lastName,
        profileImageUrl: users.profileImageUrl,
        zipcode: users.zipcode,
        preferredSearchDistance: users.preferredSearchDistance,
      })
      .from(users)
      .where(eq(users.id, session.user.id))
      .limit(1);

    if (user.length === 0) {
      // User not found in DB but has valid session - use session data
      return NextResponse.json({
        user: {
          id: session.user.id,
          email: session.user.email,
          name: session.user.name,
          role: sessionRole || "consumer",
          image: session.user.image
        }
      });
    }

    return NextResponse.json({
      user: {
        ...user[0],
        name: user[0].firstName && user[0].lastName 
          ? `${user[0].firstName} ${user[0].lastName}` 
          : user[0].username,
        image: user[0].profileImageUrl
      }
    });
  } catch (error) {
    console.error("Auth me error:", error);
    // On DB error, still return session data with proper role from JWT
    return NextResponse.json({
      user: {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        role: sessionRole || "consumer",
        image: session.user.image
      }
    });
  }
}
