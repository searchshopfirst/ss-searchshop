import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { seoSettings } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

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

    const [setting] = await db
      .select()
      .from(seoSettings)
      .where(eq(seoSettings.id, id))
      .limit(1);

    if (!setting) {
      return NextResponse.json({ error: "Setting not found" }, { status: 404 });
    }

    return NextResponse.json({
      setting: {
        id: setting.id,
        key: setting.settingKey,
        value: setting.settingValue,
        type: setting.settingType,
      }
    });
  } catch (error) {
    console.error("Get setting error:", error);
    return NextResponse.json({ error: "Failed to get" }, { status: 500 });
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

    const [setting] = await db
      .update(seoSettings)
      .set({
        settingValue: body.value,
        updatedAt: new Date(),
      })
      .where(eq(seoSettings.id, id))
      .returning();

    return NextResponse.json({ setting });
  } catch (error) {
    console.error("Update setting error:", error);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await params;

    await db
      .delete(seoSettings)
      .where(eq(seoSettings.id, id));

    return NextResponse.json({ success: true, id });
  } catch (error) {
    console.error("Delete setting error:", error);
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 });
  }
}
