import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { dealers } from "@/lib/db/schema";
import { inArray } from "drizzle-orm";
import { auth } from "@/lib/auth/config";

export async function PATCH(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { ids, status } = body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "No dealer IDs provided" }, { status: 400 });
    }

    if (!status || !["active", "inactive"].includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const result = await db
      .update(dealers)
      .set({ status })
      .where(inArray(dealers.id, ids));

    return NextResponse.json({ 
      success: true, 
      updated: ids.length,
      status 
    });
  } catch (error) {
    console.error("Bulk update error:", error);
    return NextResponse.json({ error: "Failed to update dealers" }, { status: 500 });
  }
}
