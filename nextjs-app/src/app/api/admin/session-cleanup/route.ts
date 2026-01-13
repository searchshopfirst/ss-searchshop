import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function POST() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    return NextResponse.json({
      success: true,
      cleanedUp: 0,
      cleanedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Session cleanup error:", error);
    return NextResponse.json({ success: true, cleanedUp: 0 });
  }
}
