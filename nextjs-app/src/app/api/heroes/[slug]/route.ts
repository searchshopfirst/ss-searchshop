import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { heroSections } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    
    const [hero] = await db
      .select()
      .from(heroSections)
      .where(and(
        eq(heroSections.pageSlug, slug),
        eq(heroSections.enabled, true)
      ))
      .limit(1);
    
    if (!hero) {
      return NextResponse.json({ hero: null });
    }
    
    return NextResponse.json({ hero });
  } catch (error) {
    console.error("Error fetching hero section:", error);
    return NextResponse.json({ hero: null });
  }
}
