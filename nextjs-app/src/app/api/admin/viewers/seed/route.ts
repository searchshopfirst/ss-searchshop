import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { seedTestViewers } from "@/lib/websocket/viewer-tracker";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { count = 50 } = body;

  seedTestViewers(count);

  return NextResponse.json({
    success: true,
    seeded: count,
    message: `Seeded ${count} mock viewers for testing`,
  });
}
