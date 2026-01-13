import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const roleCounts = await db
      .select({
        role: users.role,
        count: sql<number>`count(*)::int`
      })
      .from(users)
      .groupBy(users.role);

    const roleMap = new Map(roleCounts.map(r => [r.role, r.count]));

    const roles = [
      { id: "1", name: "admin", permissions: ["*"], userCount: roleMap.get("admin") || 0 },
      { id: "2", name: "dealer_user", permissions: ["inventory:own", "leads:own"], userCount: roleMap.get("dealer_user") || 0 },
      { id: "3", name: "consumer", permissions: ["saved:own", "boards:own"], userCount: roleMap.get("consumer") || 0 },
    ];

    return NextResponse.json({ roles });
  } catch (error) {
    console.error("Get RBAC roles error:", error);
    return NextResponse.json({ roles: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    return NextResponse.json({ role: { id: Date.now().toString(), ...body } }, { status: 201 });
  } catch (error) {
    console.error("Create RBAC role error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
