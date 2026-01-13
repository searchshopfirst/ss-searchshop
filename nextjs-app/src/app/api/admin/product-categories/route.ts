import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { productCategories } from "@/lib/db/schema";
import { auth } from "@/lib/auth";
import { desc, eq } from "drizzle-orm";

export async function GET() {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const categories = await db
      .select()
      .from(productCategories)
      .orderBy(productCategories.displayOrder, desc(productCategories.createdAt));

    return NextResponse.json({ categories });
  } catch (error) {
    console.error("Get product categories error:", error);
    return NextResponse.json({ categories: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { name, description, icon, displayOrder, isActive, verticals } = body;

    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const [category] = await db
      .insert(productCategories)
      .values({
        name,
        slug,
        description,
        icon,
        verticals: verticals || null,
        displayOrder: displayOrder || 0,
        isActive: isActive !== false,
      })
      .returning();

    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    console.error("Create product category error:", error);
    return NextResponse.json({ error: "Failed to create category" }, { status: 500 });
  }
}
