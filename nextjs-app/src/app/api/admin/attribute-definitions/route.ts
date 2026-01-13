import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/config";

import { db } from "@/lib/db";
import { attributeDefinitions } from "@/lib/db/schema";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const vertical = searchParams.get("vertical");

    const attributes = await db.select().from(attributeDefinitions);

    return NextResponse.json({ attributes });
  } catch (error) {
    console.error("Get attribute definitions error:", error);
    return NextResponse.json({ attributes: [] });
  }
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || (session.user as any).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    
    const [definition] = await db
      .insert(attributeDefinitions)
      .values(body)
      .returning();

    return NextResponse.json({ definition }, { status: 201 });
  } catch (error) {
    console.error("Create attribute definition error:", error);
    return NextResponse.json({ error: "Failed to create" }, { status: 500 });
  }
}
