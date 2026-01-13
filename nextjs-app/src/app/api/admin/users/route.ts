import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { sql, ilike, or, desc, eq, inArray } from "drizzle-orm";

export async function GET(request: NextRequest) {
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

    const searchParams = request.nextUrl.searchParams;
    const q = searchParams.get("q");
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 100);
    const offset = parseInt(searchParams.get("offset") || "0");

    const conditions: ReturnType<typeof ilike>[] = [];

    if (q) {
      const searchTerm = `%${q}%`;
      conditions.push(
        or(
          ilike(users.email, searchTerm),
          ilike(users.username, searchTerm)
        )!
      );
    }

    // Get total count
    const countResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(conditions.length > 0 ? conditions[0] : undefined);

    const total = countResult[0]?.count || 0;

    // Get users
    const results = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(conditions.length > 0 ? conditions[0] : undefined)
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(offset);

    return NextResponse.json({
      users: results,
      count: results.length,
      total,
      page: Math.floor(offset / limit) + 1,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("Admin users fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch users" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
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

    const body = await request.json();
    const { userIds } = body;

    if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
      return NextResponse.json(
        { error: "userIds array is required" },
        { status: 400 }
      );
    }

    // Validate userIds are proper UUID strings
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    const validUserIds = userIds.filter((id: any): id is string => 
      typeof id === "string" && uuidRegex.test(id)
    );

    if (validUserIds.length === 0) {
      return NextResponse.json(
        { error: "No valid user IDs provided" },
        { status: 400 }
      );
    }

    // Prevent admin from deleting themselves
    const currentUserId = user.id;
    if (validUserIds.includes(currentUserId)) {
      return NextResponse.json(
        { error: "You cannot delete your own account" },
        { status: 400 }
      );
    }

    // Fetch users to verify they exist and check for admins
    const usersToDelete = await db
      .select({ id: users.id, role: users.role, email: users.email })
      .from(users)
      .where(inArray(users.id, validUserIds));

    if (usersToDelete.length === 0) {
      return NextResponse.json(
        { error: "No matching users found" },
        { status: 404 }
      );
    }

    // Prevent deleting admin users
    const adminUsers = usersToDelete.filter(u => u.role === "admin");
    if (adminUsers.length > 0) {
      return NextResponse.json(
        { error: `Cannot delete admin users: ${adminUsers.map(a => a.email).join(", ")}` },
        { status: 400 }
      );
    }

    // Get IDs of users that actually exist and can be deleted
    const idsToDelete = usersToDelete.map(u => u.id);

    // Perform deletion
    const deleted = await db
      .delete(users)
      .where(inArray(users.id, idsToDelete))
      .returning({ id: users.id });

    return NextResponse.json({
      message: `Successfully deleted ${deleted.length} user(s)`,
      deletedCount: deleted.length,
      deletedIds: deleted.map(d => d.id),
    });
  } catch (error) {
    console.error("Admin users delete error:", error);
    return NextResponse.json(
      { error: "Failed to delete users" },
      { status: 500 }
    );
  }
}
