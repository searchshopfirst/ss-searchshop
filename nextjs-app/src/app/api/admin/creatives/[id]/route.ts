import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { creatives, adMetricsDaily } from "@/lib/db/schema";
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

    const [creative] = await db
      .select()
      .from(creatives)
      .where(eq(creatives.id, id))
      .limit(1);

    if (!creative) {
      return NextResponse.json({ error: "Creative not found" }, { status: 404 });
    }

    return NextResponse.json({ creative });
  } catch (error) {
    console.error("Get creative error:", error);
    return NextResponse.json({ error: "Failed to get creative" }, { status: 500 });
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

    const [creative] = await db
      .update(creatives)
      .set({ ...body, updatedAt: new Date() })
      .where(eq(creatives.id, id))
      .returning();

    return NextResponse.json({ creative });
  } catch (error) {
    console.error("Update creative error:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  console.log('[DELETE /api/admin/creatives] Starting delete request');
  
  const session = await auth();
  console.log('[DELETE /api/admin/creatives] Session:', session ? 'found' : 'null', 'Role:', (session?.user as any)?.role);
  
  if (!session?.user || (session.user as any).role !== "admin") {
    console.log('[DELETE /api/admin/creatives] Unauthorized - no valid admin session');
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;
    console.log('[DELETE /api/admin/creatives] Deleting creative with id:', id);
    
    // Clear FK references in any tables that exist - use try/catch for each table since some may not exist
    try {
      await db.execute(sql`UPDATE ad_metrics_daily SET creative_id = NULL WHERE creative_id = ${id}`);
      console.log('[DELETE /api/admin/creatives] Cleared ad_metrics_daily refs');
    } catch (e) {
      console.log('[DELETE /api/admin/creatives] ad_metrics_daily cleanup skipped:', (e as Error).message);
    }
    
    // Try to delete the creative
    const result = await db.delete(creatives).where(eq(creatives.id, id)).returning();
    console.log('[DELETE /api/admin/creatives] Delete result:', result);
    
    if (result.length === 0) {
      return NextResponse.json({ error: "Creative not found" }, { status: 404 });
    }
    
    return NextResponse.json({ success: true, id, deleted: result.length });
  } catch (error: any) {
    console.error("[DELETE /api/admin/creatives] Error:", error);
    
    // Check if it's a foreign key violation
    if (error?.code === '23503') {
      return NextResponse.json({ 
        error: "Cannot delete creative: it has associated tracking data. Try creating a new creative instead." 
      }, { status: 409 });
    }
    
    return NextResponse.json({ error: "Failed to delete: " + (error?.message || 'Unknown error') }, { status: 500 });
  }
}
