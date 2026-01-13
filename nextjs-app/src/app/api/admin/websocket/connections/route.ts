import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { vehicles } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    return NextResponse.json({
      connections: {
        active: 0,
        peak: 0,
        avgDuration: 0
      }
    });
  } catch (error) {
    console.error("Get websocket connections error:", error);
    return NextResponse.json({ connections: {} });
  }
}
