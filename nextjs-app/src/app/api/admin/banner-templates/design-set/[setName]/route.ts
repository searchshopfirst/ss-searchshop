import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { bannerTemplates } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ setName: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { setName } = await params;

    const templates = await db.select().from(bannerTemplates).where(eq(bannerTemplates.designSet, setName));

    return NextResponse.json({
      designSet: {
        name: setName,
        templates,
        colors: []
      }
    });
  } catch (error) {
    console.error("Design set error:", error);
    return NextResponse.json({ designSet: { name: (await params).setName, templates: [] } });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ setName: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { setName } = await params;
    await db.delete(bannerTemplates).where(eq(bannerTemplates.designSet, setName));
    return NextResponse.json({ success: true, setName });
  } catch (error) {
    console.error("Delete design set error:", error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
