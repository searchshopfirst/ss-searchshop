import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { viewingHistory } from "@/lib/db/schema";

export async function POST(request: Request) {
  try {
    let body: any = {};
    try {
      const text = await request.text();
      if (text) {
        body = JSON.parse(text);
      }
    } catch {
      return NextResponse.json({ success: false, error: "Invalid JSON" }, { status: 400 });
    }
    
    const { vehicleId, vertical } = body;
    
    if (!vehicleId) {
      return NextResponse.json({ success: false, error: "vehicleId required" }, { status: 400 });
    }
    
    const session = await auth();
    
    if (session?.user?.id) {
      await db.insert(viewingHistory).values({
        userId: session.user.id,
        vehicleId,
        vertical: vertical || 'rv',
        viewedAt: new Date(),
      }).onConflictDoNothing();
    }
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error tracking view:", error);
    return NextResponse.json({ success: false, error: "Failed to track view" }, { status: 500 });
  }
}
