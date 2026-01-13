import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { customScripts } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET() {
  try {
    const scripts = await db.select().from(customScripts).where(eq(customScripts.isActive, true));

    return NextResponse.json({ scripts });
  } catch (error) {
    console.error("Active scripts error:", error);
    return NextResponse.json({ scripts: [] });
  }
}
