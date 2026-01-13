import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { seoMetaTags } from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");

    const tags = await db
      .select()
      .from(seoMetaTags)
      .orderBy(desc(seoMetaTags.createdAt))
      .limit(100);

    return NextResponse.json({ 
      templates: tags.map(t => ({
        id: t.id,
        pageType: t.pageType,
        vertical: t.vertical,
        title: t.title,
        description: t.description,
        enabled: true,
      }))
    });
  } catch (error) {
    console.error("Meta templates error:", error);
    return NextResponse.json({ templates: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { name, pageType, vertical, titleTemplate, descriptionTemplate } = body;

    if (!name || !pageType || !titleTemplate) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const [template] = await db
      .insert(seoMetaTags)
      .values({
        pageType,
        vertical: vertical || null,
        title: titleTemplate,
        description: descriptionTemplate || "",
      })
      .returning();

    return NextResponse.json({ template }, { status: 201 });
  } catch (error) {
    console.error("Create template error:", error);
    return NextResponse.json({ error: "Failed to create template" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const session = await auth();
  
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ error: "ID required" }, { status: 400 });
    }

    const [template] = await db
      .update(seoMetaTags)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(seoMetaTags.id, id))
      .returning();

    return NextResponse.json({ template });
  } catch (error) {
    console.error("Update template error:", error);
    return NextResponse.json({ error: "Failed to update template" }, { status: 500 });
  }
}
