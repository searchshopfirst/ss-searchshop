import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    const roleNames = ["admin", "dealer_user", "consumer"];
    const roleName = roleNames[parseInt(id) - 1] || "consumer";

    const [count] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.role, roleName as any));

    return NextResponse.json({
      role: { id, name: roleName, permissions: roleName === "admin" ? ["*"] : [], userCount: count?.count || 0 }
    });
  } catch (error) {
    console.error("Get RBAC role error:", error);
    return NextResponse.json({ error: "Failed to get" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    return NextResponse.json({ role: { id, ...body } });
  } catch (error) {
    console.error("Update RBAC role error:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete RBAC role error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
