import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { fieldVisibilitySyncMetadata } from "@/lib/db/schema";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const syncMeta = await db.query.fieldVisibilitySyncMetadata.findFirst();
    return NextResponse.json({ lastSyncedAt: syncMeta?.lastSyncedAt || null });
  } catch (error) {
    console.error("Get last sync error:", error);
    return NextResponse.json({ lastSyncedAt: null });
  }
}
