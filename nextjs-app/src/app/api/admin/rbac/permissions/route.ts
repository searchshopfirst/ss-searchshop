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
    const permissions = [
      { id: "vehicles:read", name: "Read Vehicles", category: "Vehicles" },
      { id: "vehicles:write", name: "Write Vehicles", category: "Vehicles" },
      { id: "vehicles:delete", name: "Delete Vehicles", category: "Vehicles" },
      { id: "dealers:read", name: "Read Dealers", category: "Dealers" },
      { id: "dealers:write", name: "Write Dealers", category: "Dealers" },
      { id: "leads:read", name: "Read Leads", category: "Leads" },
      { id: "leads:own", name: "Own Leads", category: "Leads" },
      { id: "inventory:own", name: "Own Inventory", category: "Inventory" },
      { id: "saved:own", name: "Own Saved Vehicles", category: "User" },
      { id: "boards:own", name: "Own Boards", category: "User" },
      { id: "admin:*", name: "Full Admin Access", category: "Admin" },
    ];

    return NextResponse.json({ permissions });
  } catch (error) {
    console.error("Get permissions error:", error);
    return NextResponse.json({ permissions: [] });
  }
}
