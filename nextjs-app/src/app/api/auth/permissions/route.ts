import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { users, roles, rolePermissions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  
  if (!session?.user) {
    return NextResponse.json({ permissions: [] });
  }

  try {
    const user = await db
      .select({
        role: users.role,
        roleId: users.roleId,
      })
      .from(users)
      .where(eq(users.id, session.user.id))
      .limit(1);

    if (user.length === 0) {
      return NextResponse.json({ role: "consumer", permissions: [] });
    }

    const role = user[0].role || "consumer";

    const permissionsByRole: Record<string, string[]> = {
      admin: ["*"],
      dealer_user: ["view_dashboard", "manage_inventory", "view_leads", "respond_inquiries"],
      consumer: ["save_vehicles", "create_boards", "submit_inquiries"]
    };

    return NextResponse.json({
      role,
      permissions: permissionsByRole[role] || permissionsByRole.consumer
    });
  } catch (error) {
    console.error("Permissions fetch error:", error);
    const role = session.user.role || "consumer";
    const permissionsByRole: Record<string, string[]> = {
      admin: ["*"],
      dealer_user: ["view_dashboard", "manage_inventory", "view_leads", "respond_inquiries"],
      consumer: ["save_vehicles", "create_boards", "submit_inquiries"]
    };
    return NextResponse.json({
      role,
      permissions: permissionsByRole[role] || permissionsByRole.consumer
    });
  }
}
