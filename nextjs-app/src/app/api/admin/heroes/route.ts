import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";
import { db } from "@/lib/db";
import { heroSections, insertHeroSectionSchema, updateHeroSectionSchema } from "@/lib/db/schema";
import { eq, asc } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const heroes = await db
      .select()
      .from(heroSections)
      .orderBy(asc(heroSections.displayOrder));
    
    return NextResponse.json({ heroes });
  } catch (error) {
    console.error("Error fetching hero sections:", error);
    return NextResponse.json({ error: "Failed to fetch hero sections" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const validated = insertHeroSectionSchema.parse(body);
    
    const [hero] = await db
      .insert(heroSections)
      .values(validated)
      .returning();
    
    return NextResponse.json({ hero });
  } catch (error: any) {
    console.error("Error creating hero section:", error);
    if (error.code === "23505") {
      return NextResponse.json({ error: "A hero section with this page slug already exists" }, { status: 400 });
    }
    return NextResponse.json({ error: "Failed to create hero section" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { id, ...updates } = body;
    
    if (!id) {
      return NextResponse.json({ error: "Hero section ID is required" }, { status: 400 });
    }
    
    const validated = updateHeroSectionSchema.parse(updates);
    
    const [hero] = await db
      .update(heroSections)
      .set({ ...validated, updatedAt: new Date() })
      .where(eq(heroSections.id, id))
      .returning();
    
    if (!hero) {
      return NextResponse.json({ error: "Hero section not found" }, { status: 404 });
    }
    
    return NextResponse.json({ hero });
  } catch (error) {
    console.error("Error updating hero section:", error);
    return NextResponse.json({ error: "Failed to update hero section" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    
    if (!id) {
      return NextResponse.json({ error: "Hero section ID is required" }, { status: 400 });
    }
    
    const [deleted] = await db
      .delete(heroSections)
      .where(eq(heroSections.id, id))
      .returning();
    
    if (!deleted) {
      return NextResponse.json({ error: "Hero section not found" }, { status: 404 });
    }
    
    return NextResponse.json({ success: true, deleted });
  } catch (error) {
    console.error("Error deleting hero section:", error);
    return NextResponse.json({ error: "Failed to delete hero section" }, { status: 500 });
  }
}
